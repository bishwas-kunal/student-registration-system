import { readFile } from 'node:fs/promises'
import { pathToFileURL } from 'node:url'
import { db } from '../config/db.js'

export async function migrate(connection) {
  const sql = await readFile(new URL('../migrations/001-admissions.sql', import.meta.url), 'utf8')
  for (const statement of sql.split(';').map(s => s.trim()).filter(Boolean)) {
    await connection.query(statement)
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  try { await migrate(db); console.log('Admissions migration complete.') }
  finally { await db.end() }
}
