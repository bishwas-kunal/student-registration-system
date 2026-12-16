import { admissions } from './admissions.js';
import express from 'express';
import { fileURLToPath } from 'node:url';
import helmet from 'helmet';
import cookieParser from 'cookie-parser';
import { rateLimit } from 'express-rate-limit';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import { db } from './config/db.js';

const app = express();
app.use(helmet());
app.use(express.json({ limit: '32kb' }));
app.use(cookieParser());
const secure = process.env.NODE_ENV === 'production';
if (secure && process.env.RAILWAY_ENVIRONMENT_ID) app.set('trust proxy', 1);
if (secure && (!process.env.APP_ORIGIN || !process.env.APP_ORIGIN.startsWith('https://'))) throw new Error('APP_ORIGIN must be an HTTPS origin in production');
const cookie = { httpOnly: true, sameSite: 'strict', secure, path: '/', maxAge: 8 * 60 * 60 * 1000 };
const auth = (role) => (req, res, next) => {
  try { req.user = jwt.verify(req.cookies.session, process.env.JWT_SECRET); if (role && req.user.role !== role) return res.status(403).json({ error: 'Access denied' }); next(); }
  catch { res.status(401).json({ error: 'Please sign in' }); }
};
// Same-origin requests are required for every state-changing browser request.
app.use('/api', (req, res, next) => {
  res.set('Cache-Control','no-store');
  if (['GET', 'HEAD', 'OPTIONS'].includes(req.method)) return next();
  const origin = req.get('origin');
  const expected = process.env.APP_ORIGIN || 'http://localhost:5173';
  if (!origin || origin !== expected) return res.status(403).json({ error: 'Invalid request origin' });
  next();
});
const wrap = fn => (req, res, next) => Promise.resolve(fn(req, res, next)).catch(next);
app.get('/api/health', wrap(async (req, res) => { await db.query('SELECT 1'); res.json({ status: 'ok' }); }));
app.get('/api/courses', wrap(async (req, res) => { const [rows] = await db.query('SELECT id, course_name, department FROM courses ORDER BY course_name'); res.json(rows); }));
app.use(['/api/auth/login','/api/auth/signup'], rateLimit({ windowMs: 15 * 60 * 1000, limit: 30, standardHeaders: true, legacyHeaders: false }));
app.post('/api/auth/signup', wrap(async (req, res) => {
 const { name, email, password } = req.body; if (typeof name !== 'string' || !name.trim() || name.length > 100 || typeof email !== 'string' || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || email.length > 150 || typeof password !== 'string' || password.length < 8 || Buffer.byteLength(password, 'utf8') > 72) return res.status(400).json({ error: 'Enter a valid name, email and password of 8–72 characters' });
 const hash = await bcrypt.hash(password, 12); try { await db.execute('INSERT INTO users (name,email,password_hash,role) VALUES (?,?,?,?)', [name.trim(), email.trim().toLowerCase(), hash, 'student']); } catch (e) { if (e.code === 'ER_DUP_ENTRY') return res.status(409).json({ error: 'Email already registered' }); throw e; } res.status(201).json({ message: 'Account created' });
}));
app.post('/api/auth/login', wrap(async (req, res) => {
 const { email, password, role } = req.body; if (typeof email !== 'string' || typeof password !== 'string' || !['student','admin'].includes(role)) return res.status(400).json({ error: 'Invalid sign-in details' });
 const [rows] = await db.execute('SELECT id,name,email,password_hash,role FROM users WHERE email=? AND role=?', [email.trim().toLowerCase(),role]); const u=rows[0]; if (!u || !(await bcrypt.compare(password,u.password_hash))) return res.status(401).json({ error: 'Invalid email or password' });
 res.cookie('session',jwt.sign({ id:u.id, role:u.role },process.env.JWT_SECRET,{ expiresIn:'8h' }),cookie); res.json({ id:u.id,name:u.name,email:u.email,role:u.role });
}));
app.post('/api/auth/logout', (req,res) => { res.clearCookie('session',{...cookie,maxAge:undefined}); res.json({message:'Signed out'}); });
app.get('/api/auth/me', auth(), wrap(async(req,res)=>{ const [rows]=await db.execute('SELECT id,name,email,role,created_at FROM users WHERE id=?',[req.user.id]); if (!rows.length) return res.status(401).json({error:'Account not found'}); res.json(rows[0]); }));
app.get('/api/registration', auth('student'), wrap(async(req,res)=>{const [rows]=await db.execute('SELECT r.*,c.course_name,c.department FROM registrations r JOIN courses c ON c.id=r.course_id WHERE r.user_id=?',[req.user.id]); res.json(rows[0] || null);}));
admissions(app, auth);
app.get('/api/admin/registrations',auth('admin'),wrap(async(req,res)=>{const [rows]=await db.query('SELECT r.*,u.name,u.email,c.course_name,c.department FROM registrations r JOIN users u ON u.id=r.user_id JOIN courses c ON c.id=r.course_id ORDER BY r.created_at DESC');res.json(rows);}));

app.use((err,req,res,next)=>{if (err.httpStatus) return res.status(err.httpStatus).json({error:err.message}); if(err.code==='ER_NO_REFERENCED_ROW_2') return res.status(400).json({error:'Invalid course'}); console.error('Request failed:',err.code || err.message);res.status(500).json({error:'Server error'});});
if (secure) app.use(express.static(fileURLToPath(new URL('../frontend/dist/', import.meta.url))));
if (!process.env.JWT_SECRET || !process.env.DB_NAME) throw new Error('Required environment configuration is missing');
const port = Number(process.env.PORT || 5000);
try { await db.query('SELECT 1'); app.listen(port,()=>console.log(`Server running on port ${port}`)); } catch(e) { console.error('Database connection failed:',e.code || e.message); process.exitCode=1; await db.end(); }


