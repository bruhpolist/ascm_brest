import pg from 'pg'
import { config } from './config.js'

const { Pool } = pg

export const db = new Pool({
  connectionString: config.databaseUrl,
  connectionTimeoutMillis: 5000,
})

export async function checkDatabaseConnection() {
  const result = await db.query<{ now: Date }>('select now()')
  console.log('Связь с БД установлена')
  return result.rows[0]
}
