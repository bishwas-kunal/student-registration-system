import { migrate } from '../scripts/migrate.js';
import { spawn } from 'node:child_process';
import { randomBytes } from 'node:crypto';
import assert from 'node:assert/strict';
import mysql from 'mysql2/promise';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import 'dotenv/config';

const suffix = randomBytes(5).toString('hex');
const database = `eduregister_test_${suffix}`;
const password = randomBytes(20).toString('hex');
const secret = randomBytes(32).toString('hex');
const connection = await mysql.createConnection({host:process.env.DB_HOST,port:Number(process.env.DB_PORT||3306),user:process.env.DB_USER,password:process.env.DB_PASSWORD});
let backend, frontend;
const results=[];
const test=async(name,fn)=>{try {await fn(); results.push({name,status:'PASS'}); console.log('PASS',name);}catch(e){results.push({name,status:'FAIL',message:e.message}); console.log('FAIL',name,e.message);}};
const stop=p=>{if(p && p.exitCode===null)p.kill();};
try {
 await connection.query(`CREATE DATABASE \`${database}\``);
 const source = mysql.escapeId(process.env.DB_NAME);
 const [schemas] = await connection.query('SHOW DATABASES');
 console.log('Test schemas', schemas.flatMap(Object.values).filter(name => name.startsWith('eduregister_test_')).join(', '));
 await connection.changeUser({database});
 for (const table of ['users','courses','registrations']) {
   const [rows] = await connection.query('SHOW CREATE TABLE '+source+'.'+mysql.escapeId(table));
   await connection.query(rows[0]['Create Table']);
 }
 await migrate(connection);
 await migrate(connection);
 await connection.execute('INSERT INTO courses (course_name,department) VALUES (?,?),(?,?)',['Pilot Course A','Test Arts','Pilot Course B','Test Science']);
 const [keys] = await connection.execute('SELECT COLUMN_NAME, REFERENCED_TABLE_NAME FROM information_schema.KEY_COLUMN_USAGE WHERE TABLE_SCHEMA=? AND TABLE_NAME=? AND REFERENCED_TABLE_NAME IS NOT NULL',[process.env.DB_NAME,'registrations']);
 assert.deepEqual(keys.map(k=>k.COLUMN_NAME+'='+k.REFERENCED_TABLE_NAME).sort(),['course_id=courses','user_id=users']);
 console.log('PASS source registration foreign keys');
 const env={...process.env,DB_NAME:database,PORT:'15080',TEST_API_TARGET:'http://localhost:15080',JWT_SECRET:secret,APP_ORIGIN:'http://localhost:15173',NODE_ENV:'development',ADMIN_NAME:'Test Admin',ADMIN_EMAIL:`admin-${suffix}@example.test`,ADMIN_PASSWORD:password};
 const seed=spawn(process.execPath,['scripts/seed-admin.js'],{cwd:process.cwd(),env,stdio:'inherit'});
 assert.equal(await new Promise(r=>seed.on('exit',r)),0,'admin seed failed');
 backend=spawn(process.execPath,['server.js'],{cwd:process.cwd(),env,stdio:'inherit'});
 frontend=spawn(process.execPath,['../frontend/node_modules/vite/bin/vite.js','--host','localhost','--port','15173','--bypass-lock'],{cwd:'../frontend',env,stdio:'inherit'});
 const base='http://localhost:15173';
 for(let i=0;i<60;i++){try {if((await fetch(base+'/api/health')).ok) break;}catch{} await new Promise(r=>setTimeout(r,250));}
 assert.equal(backend.exitCode,null); assert.equal(frontend.exitCode,null);
 const call=async(path,{method='GET',body,cookie,origin='http://localhost:15173'}={})=>{const headers={};if(body)headers['content-type']='application/json';if(origin)headers.origin=origin;if(cookie)headers.cookie=cookie;const response=await fetch(base+'/api'+path,{method,headers,body:body?JSON.stringify(body):undefined});let data;try{data=await response.json();}catch{}return {response,data,cookie:response.headers.get('set-cookie')?.split(';')[0]};};
 let courseId, student1, student2, admin, registration1, registration2;
 const email1=`student1-${suffix}@example.test`,email2=`student2-${suffix}@example.test`;
 const details={phone:'1234567890',dob:'2000-01-01',gender:'Other',address:'Test address',qualification:'Test qualification'};
 await test('Vite proxy health and courses',async()=>{let h=await call('/health');assert.equal(h.response.status,200);let c=await call('/courses');assert.ok(c.data.length>0);courseId=c.data[0].id;});
 await test('Landing page served',async()=>assert.equal((await fetch(base)).status,200));
 await test('Signup, database hash and duplicate email',async()=>{let a=await call('/auth/signup',{method:'POST',body:{name:'Test Student One',email:email1,password,role:'admin'}});assert.equal(a.response.status,201);let [r]=await connection.execute('SELECT role,password_hash FROM users WHERE email=?',[email1]);assert.equal(r[0].role,'student');assert.ok(await bcrypt.compare(password,r[0].password_hash));assert.notEqual(r[0].password_hash,password);assert.equal((await call('/auth/signup',{method:'POST',body:{name:'Test',email:email1,password}})).response.status,409);});
 await test('Login, cookie flags and session persistence',async()=>{let r=await call('/auth/login',{method:'POST',body:{email:email1,password,role:'student'}});assert.equal(r.response.status,200);student1=r.cookie;let header=r.response.headers.get('set-cookie');assert.match(header,/HttpOnly/i);assert.match(header,/SameSite=Strict/i);assert.match(header,/Max-Age=28800/i);assert.equal((await call('/auth/me',{cookie:student1})).data.email,email1);});
 await test('Student registration persistence and duplicate rejection',async()=>{let r=await call('/registration',{method:'POST',cookie:student1,body:{...details,course_id:courseId}});assert.equal(r.response.status,201);registration1=r.data.id;let [rows]=await connection.execute('SELECT status FROM registrations WHERE id=?',[registration1]);assert.equal(rows[0].status,'pending');assert.equal((await call('/registration',{method:'POST',cookie:student1,body:{...details,course_id:courseId}})).response.status,409);assert.equal((await call('/registration',{cookie:student1})).data.id,registration1);});
 await test('Legacy decision survives repeated migration without manufactured history',async()=>{
   await connection.execute('UPDATE registrations SET status=?,remarks=? WHERE id=?',['rejected','Legacy synthetic remark',registration1]);
   await migrate(connection);
   const old=(await call('/registration',{cookie:student1})).data;
   assert.equal(old.id,registration1);
   assert.equal(old.status,'rejected');
   assert.equal(old.remarks,'Legacy synthetic remark');
   assert.deepEqual((await call('/registration/history',{cookie:student1})).data,[]);
 });
 await test('Second student and registration',async()=>{assert.equal((await call('/auth/signup',{method:'POST',body:{name:'Test Student Two',email:email2,password}})).response.status,201);student2=(await call('/auth/login',{method:'POST',body:{email:email2,password,role:'student'}})).cookie;let r=await call('/registration',{method:'POST',cookie:student2,body:{...details,course_id:courseId}});assert.equal(r.response.status,201);registration2=r.data.id;assert.notEqual((await call('/registration',{cookie:student2})).data.id,registration1);});
 await test('Admin seed and role separation',async()=>{assert.equal((await call('/auth/login',{method:'POST',body:{email:email1,password,role:'admin'}})).response.status,401);assert.equal((await call('/auth/login',{method:'POST',body:{email:env.ADMIN_EMAIL,password:'incorrect',role:'admin'}})).response.status,401);assert.equal((await call('/admin/registrations',{cookie:student1})).response.status,403);let r=await call('/auth/login',{method:'POST',body:{email:env.ADMIN_EMAIL,password,role:'admin'}});assert.equal(r.response.status,200);admin=r.cookie;});
 await test('Admin listing, approval and rejection',async()=>{let list=await call('/admin/registrations',{cookie:admin});assert.ok(list.data.some(r=>r.id===registration1));assert.ok(list.data.some(r=>r.id===registration2));assert.equal((await call(`/admin/registrations/${registration1}`,{method:'PATCH',cookie:admin,body:{status:'approved',remarks:'Approved for test'}})).response.status,200);assert.equal((await call(`/admin/registrations/${registration2}`,{method:'PATCH',cookie:admin,body:{status:'rejected',remarks:'Test rejection'}})).response.status,200);let one=await call('/registration',{cookie:student1}),two=await call('/registration',{cookie:student2});assert.equal(one.data.status,'approved');assert.equal(two.data.status,'rejected');assert.equal(two.data.remarks,'Test rejection');});
 await test('Security: origin, injection, invalid token and student authorization',async()=>{assert.equal((await call('/auth/logout',{method:'POST',origin:'http://evil.test',cookie:student1})).response.status,403);assert.equal((await call('/auth/logout',{method:'POST',origin:null,cookie:student1})).response.status,403);assert.equal((await call('/auth/login',{method:'POST',body:{email:"' OR 1=1 --",password,role:'admin'}})).response.status,401);assert.equal((await call('/auth/me',{cookie:'session=invalid'})).response.status,401);assert.equal((await call('/auth/me',{cookie:`session=${jwt.sign({id:1,role:'admin'},'wrong-secret')}`})).response.status,401);assert.equal((await call(`/admin/registrations/${registration1}`,{method:'PATCH',cookie:student1,body:{status:'approved',remarks:''}})).response.status,403);});
 await test('Invalid date and expired token',async()=>{assert.equal((await call('/registration',{method:'POST',cookie:student1,body:{...details,dob:'2099-02-30',course_id:courseId}})).response.status,400);assert.equal((await call('/auth/me',{cookie:`session=${jwt.sign({id:1,role:'student'},secret,{expiresIn:-1})}`})).response.status,401);});
 await test('Logout clears cookie',async()=>{let r=await call('/auth/logout',{method:'POST',cookie:student1});assert.equal(r.response.status,200);assert.match(r.response.headers.get('set-cookie'),/Expires=Thu, 01 Jan 1970/i);assert.equal((await call('/auth/me')).response.status,401);});
 await test('Foreign key enforcement',async()=>{
   const [[user]]=await connection.execute('SELECT id FROM users WHERE email=?',[env.ADMIN_EMAIL]);
   const insert='INSERT INTO registrations (user_id,course_id,phone,dob,gender,address,qualification) VALUES (?,?,?,?,?,?,?)';
   for(const [uid,cid] of [[user.id,2147483647],[2147483647,courseId]]){
     await assert.rejects(connection.execute(insert,[uid,cid,...Object.values(details)]),{code:'ER_NO_REFERENCED_ROW_2'});
   }
 });
 await test('Browser workflows',async()=>{const {browserChecks}=await import('./browser.mjs');await browserChecks({base,env,password,connection,suffix});});
 await test('Cycle boundaries, draft ownership, atomic retry and private history',async()=>{
   const email='draft-'+suffix+'@example.test';
   await call('/auth/signup',{method:'POST',body:{name:'Draft Student',email,password}});
   const cookie=(await call('/auth/login',{method:'POST',body:{email,password,role:'student'}})).cookie;
   const config={name:'Pilot cycle',opens:'2020-01-01',closes:'2020-01-02',timezone:'Asia/Kolkata'};
   const configure=body=>call('/admin/cycle',{method:'PUT',cookie:admin,body});
   assert.equal((await call('/admin/cycle',{method:'PUT',cookie,body:config})).response.status,403);
   assert.equal((await configure({...config,timezone:'invalid'})).response.status,400);
   assert.equal((await configure(config)).data.status,'Closed');
   const submit=()=>call('/registration',{cookie,method:'POST',body:{course_id:courseId,...details}});
   assert.equal((await submit()).response.status,422);
   assert.equal((await configure({...config,opens:'2098-01-01',closes:'2098-01-02'})).data.status,'Upcoming');
   assert.equal((await submit()).response.status,422);
   const draft=await call('/draft',{cookie,method:'PUT',body:{phone:'123',user_id:registration1}});
   assert.equal(draft.data.phone,'123');
   assert.equal((await call('/draft',{cookie:student1})).data,null);
   assert.equal((await call('/draft',{cookie:admin})).response.status,403);
   assert.equal((await call('/admin/registrations',{cookie:admin})).data.some(r=>r.email===email),false);
   const today=new Intl.DateTimeFormat('sv-SE',{timeZone:config.timezone}).format(new Date());
   assert.equal((await configure({...config,opens:today,closes:today})).data.status,'Open');
   assert.deepEqual((await Promise.all([submit(),submit()])).map(r=>r.response.status).sort(),[201,409]);
   assert.equal((await call('/draft',{cookie})).data,null);
   assert.equal((await call('/draft',{cookie,method:'PUT',body:{phone:'42'}})).response.status,409);
   const history=(await call('/registration/history',{cookie:student1})).data;
   assert.equal(history.length,1);
   assert.deepEqual(Object.keys(history[0]).sort(),['decided_at','remarks','status']);
   assert.equal((await call('/registration/history',{cookie})).data.length,0);
   assert.equal((await call('/admin/history',{cookie})).response.status,403);
   assert.ok((await call('/admin/history',{cookie:admin})).data.every(h=>h.admin_id && h.admin_name));
 });
 await test('Authentication rate limit',async()=>{let last;for(let i=0;i<35;i++)last=await call('/auth/login',{method:'POST',body:{email:'none@example.test',password:'wrong',role:'student'}});assert.equal(last.response.status,429);});
 console.log('TEST_DATABASE',database);
} catch(e) {console.log('SETUP_ERROR',e.code || e.message);process.exitCode=1;} finally {stop(frontend);stop(backend);await connection.end();}
if(results.some(r=>r.status==='FAIL'))process.exitCode=1;




