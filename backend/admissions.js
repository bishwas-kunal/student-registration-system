import { db } from './config/db.js'

function reject(status, message) {
  throw Object.assign(new Error(message), { httpStatus: status })
}

async function transaction(work) {
  const connection = await db.getConnection()
  try {
    await connection.beginTransaction()
    const result = await work(connection)
    await connection.commit()
    return result
  } catch (err) {
    await connection.rollback()
    throw err
  } finally { connection.release() }
}

function validDate(value) {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value) || value < '1000-01-01') return false
  const date = new Date(value + 'T00:00:00Z')
  return Number.isFinite(+date) && date.toISOString().slice(0,10) === value
}

async function currentCycle(connection, lock = false) {
  const [[row]] = await connection.query(
    "SELECT name, DATE_FORMAT(opens,'%Y-%m-%d') AS opens, DATE_FORMAT(closes,'%Y-%m-%d') AS closes, timezone FROM admission_cycle WHERE id=1" + (lock ? ' FOR SHARE' : '')
  )
  if (!row?.name) return { status: 'Open', name: null }
  const today = new Intl.DateTimeFormat('sv-SE', { timeZone: row.timezone }).format(new Date())
  return { ...row, status: today < row.opens ? 'Upcoming' : today > row.closes ? 'Closed' : 'Open' }
}

const limits = { course_id: 12, phone: 15, dob: 10, gender: 20, address: 2000, qualification: 100 }
function fields(body, final) {
  const clean = {}
  for (const [name, max] of Object.entries(limits)) {
    const value = body?.[name] ?? ''
    if ((typeof value !== 'string' && !(name === 'course_id' && typeof value === 'number')) || String(value).length > max)
      reject(400, 'Please check the ' + name + ' field.')
    clean[name] = String(value).trim()
  }
  if (final && (!/^[1-9]\d*$/.test(clean.course_id) || !/^[+\d ()-]{7,15}$/.test(clean.phone) ||
    !validDate(clean.dob) || clean.dob > new Date().toISOString().slice(0,10) ||
    !['Male','Female','Other','Prefer not to say'].includes(clean.gender) || !clean.address || !clean.qualification))
    reject(400, 'Please check your registration details.')
  return clean
}

async function lockStudent(connection, userId) {
  await connection.execute('SELECT id FROM users WHERE id=? FOR UPDATE', [userId])
  const [[record]] = await connection.execute('SELECT id FROM registrations WHERE user_id=?', [userId])
  if (record) reject(409, 'You already submitted an application.')
}

export function admissions(app, auth) {
  app.get('/api/cycle', async (req,res) => res.json(await currentCycle(db)))
  app.put('/api/admin/cycle', auth('admin'), async (req,res) => {
    const { name, opens, closes, timezone } = req.body
    if (typeof name !== 'string' || !name.trim() || name.length > 100 || !validDate(opens) || !validDate(closes) || closes < opens)
      reject(400, 'Enter a cycle name and valid dates in order.')
    if (typeof timezone !== 'string' || !timezone || timezone.length > 100) reject(400, 'Enter an IANA timezone.')
    try { new Intl.DateTimeFormat('en', { timeZone: timezone }) } catch { reject(400, 'Unknown timezone.') }
    await db.execute('UPDATE admission_cycle SET name=?, opens=?, closes=?, timezone=? WHERE id=1', [name.trim(), opens, closes, timezone])
    res.json(await currentCycle(db))
  })
  app.get('/api/draft', auth('student'), async (req,res) => {
    const [[row]] = await db.execute('SELECT fields FROM application_drafts WHERE user_id=?', [req.user.id])
    res.json(row?.fields ?? null)
  })
  app.put('/api/draft', auth('student'), async (req,res) => {
    const draft = fields(req.body, false)
    await transaction(async connection => {
      await lockStudent(connection, req.user.id)
      await connection.execute('INSERT INTO application_drafts (user_id,fields) VALUES (?,?) ON DUPLICATE KEY UPDATE fields=?', [req.user.id,JSON.stringify(draft),JSON.stringify(draft)])
    })
    res.json(draft)
  })
  app.post('/api/registration', auth('student'), async (req,res) => {
    const values = fields(req.body, true)
    const id = await transaction(async connection => {
      await lockStudent(connection, req.user.id)
      const cycle = await currentCycle(connection, true)
      if (cycle.status !== 'Open') reject(422, 'Applications are ' + cycle.status.toLowerCase() + ' for this cycle.')
      const [row] = await connection.execute('INSERT INTO registrations (user_id,course_id,phone,dob,gender,address,qualification) VALUES (?,?,?,?,?,?,?)',
        [req.user.id, values.course_id, values.phone, values.dob, values.gender, values.address, values.qualification])
      await connection.execute('DELETE FROM application_drafts WHERE user_id=?', [req.user.id])
      return row.insertId
    })
    res.status(201).json({id})
  })
  app.get('/api/registration/history', auth('student'), async (req,res) => {
    const [rows] = await db.execute('SELECT h.status,h.remarks,h.decided_at FROM decision_history h JOIN registrations r ON r.id=h.registration_id WHERE r.user_id=? ORDER BY h.id DESC', [req.user.id])
    res.json(rows)
  })
  app.get('/api/admin/history', auth('admin'), async (req,res) => {
    const [rows] = await db.query('SELECT h.registration_id,h.status,h.remarks,h.decided_at,u.name AS admin_name,h.admin_id FROM decision_history h JOIN users u ON u.id=h.admin_id ORDER BY h.id DESC')
    res.json(rows)
  })
  app.patch('/api/admin/registrations/:id', auth('admin'), async (req,res) => {
    const { status, remarks } = req.body
    if (!['approved','rejected'].includes(status) || typeof remarks !== 'string' || remarks.length > 255 || (status === 'rejected' && !remarks.trim()) || !/^\d+$/.test(req.params.id))
      reject(400, 'Choose a valid status and provide rejection remarks.')
    await transaction(async connection => {
      const [[previous]] = await connection.execute('SELECT status,remarks FROM registrations WHERE id=? FOR UPDATE', [req.params.id])
      if (!previous) reject(404, 'Application not found.')
      if (previous.status === status && (previous.remarks ?? '') === remarks.trim()) return
      await connection.execute('UPDATE registrations SET status=?,remarks=? WHERE id=?', [status,remarks.trim(),req.params.id])
      await connection.execute('INSERT INTO decision_history (registration_id,admin_id,status,remarks) VALUES (?,?,?,?)', [req.params.id, req.user.id,status,remarks.trim()])
    })
    res.json({message:'Application updated'})
  })
}
