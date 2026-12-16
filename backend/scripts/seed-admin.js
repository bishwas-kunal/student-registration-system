import bcrypt from 'bcryptjs';
import { db } from '../config/db.js';
const { ADMIN_NAME, ADMIN_EMAIL, ADMIN_PASSWORD } = process.env;
if (!ADMIN_NAME || !ADMIN_EMAIL || !ADMIN_PASSWORD || ADMIN_PASSWORD.length < 12 || Buffer.byteLength(ADMIN_PASSWORD, 'utf8') > 72) { console.error('Set ADMIN_NAME, ADMIN_EMAIL and ADMIN_PASSWORD (12–72 characters) in your environment.'); process.exit(1); }
try { const [existing] = await db.execute('SELECT id FROM users WHERE email=?',[ADMIN_EMAIL.trim().toLowerCase()]); if (existing.length) console.log('Account already exists; no changes made.'); else { const hash=await bcrypt.hash(ADMIN_PASSWORD,12); await db.execute('INSERT INTO users (name,email,password_hash,role) VALUES (?,?,?,?)',[ADMIN_NAME.trim(),ADMIN_EMAIL.trim().toLowerCase(),hash,'admin']); console.log('Admin account created.'); } } finally { await db.end(); }

