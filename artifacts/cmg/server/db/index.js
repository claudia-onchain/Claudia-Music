import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { config } from '../config.js'

const here = path.dirname(fileURLToPath(import.meta.url))

// One interface over node-postgres (Replit PostgreSQL via DATABASE_URL) and PGlite
// (embedded Postgres, used for local development when no DATABASE_URL is set).
let driver

async function connect() {
  if (config.databaseUrl) {
    const { default: pg } = await import('pg')
    const pool = new pg.Pool({
      connectionString: config.databaseUrl,
      ssl: config.isProd ? { rejectUnauthorized: false } : false,
      max: 10,
    })
    return {
      name: 'postgres',
      query: (text, params) => pool.query(text, params),
      exec: (text) => pool.query(text),
      close: () => pool.end(),
      async tx(fn) {
        const client = await pool.connect()
        try {
          await client.query('BEGIN')
          const out = await fn({ query: (t, p) => client.query(t, p) })
          await client.query('COMMIT')
          return out
        } catch (err) {
          await client.query('ROLLBACK')
          throw err
        } finally {
          client.release()
        }
      },
    }
  }
  if (config.isProd) throw new Error('DATABASE_URL is required in production')
  const { PGlite } = await import('@electric-sql/pglite')
  fs.mkdirSync(config.dataDir, { recursive: true })
  const db = new PGlite(path.join(config.dataDir, 'pglite'))
  await db.waitReady
  return {
    name: 'pglite',
    query: (text, params) => db.query(text, params),
    exec: (text) => db.exec(text),
    tx: (fn) => db.transaction(async (t) => fn({ query: (q, p) => t.query(q, p) })),
    close: () => db.close(),
  }
}

export async function initDb() {
  driver = await connect()
  await driver.exec(fs.readFileSync(path.join(here, 'schema.sql'), 'utf8'))
  return driver.name
}

export async function query(text, params = []) {
  return (await driver.query(text, params)).rows
}

export async function one(text, params = []) {
  return (await driver.query(text, params)).rows[0] ?? null
}

export function tx(fn) {
  return driver.tx(async (t) => fn({
    query: async (q, p = []) => (await t.query(q, p)).rows,
    one: async (q, p = []) => (await t.query(q, p)).rows[0] ?? null,
  }))
}

export async function audit(userId, action, detail = {}, ip = null) {
  await query('INSERT INTO audit_log (user_id, action, detail, ip) VALUES ($1, $2, $3, $4)', [userId, action, detail, ip])
}

export async function closeDb() {
  await driver?.close?.()
}
