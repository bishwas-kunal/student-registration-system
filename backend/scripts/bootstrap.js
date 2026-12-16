import { readFile } from 'node:fs/promises'
import { db } from '../config/db.js'
import { migrate } from './migrate.js'

// Restore definitions only. On a fresh installation, initialize the public catalogue once.
const courses = [
  ['B.Tech CSE', 'Computer Science'],
  ['B.Tech IT', 'Information Technology'],
  ['BCA', 'Computer Applications'],
  ['BBA', 'Management'],
  ['B.Sc Computer Science', 'Science'],
]
const connection = await db.getConnection()
try {
  const base = await readFile(new URL('../migrations/000-base.sql', import.meta.url), 'utf8')
  for (const statement of base.split(';').map(sql => sql.trim()).filter(Boolean)) {
    await connection.query(statement)
  }
  await migrate(connection)
  await connection.query('CREATE TABLE IF NOT EXISTS deployment_migrations (name VARCHAR(100) PRIMARY KEY) ENGINE=InnoDB')
  await connection.beginTransaction()
  const [marker] = await connection.execute('INSERT IGNORE INTO deployment_migrations(name) VALUES (?)', ['initial-catalogue'])
  if (marker.affectedRows) {
    const [[row]] = await connection.query('SELECT COUNT(*) AS count FROM courses')
    if (!row.count) {
      for (const course of courses) await connection.execute('INSERT INTO courses(course_name,department) VALUES (?,?)', course)
    }
  }
  await connection.commit()
  console.log('Admissions schema ready.')
} catch (error) {
  await connection.rollback()
  console.error('Database initialization failed:', error.code || error.name)
  process.exitCode = 1
} finally {
  connection.release()
  await db.end()
}
