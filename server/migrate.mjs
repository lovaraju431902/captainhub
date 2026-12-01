import 'dotenv/config'
import { DatabaseSync } from 'node:sqlite'
import { createHash, randomUUID } from 'node:crypto'
import { mkdirSync, readdirSync, readFileSync } from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const schemaDir = fileURLToPath(new URL('../prisma/', import.meta.url))
const migrationsDir = path.join(schemaDir, 'migrations')
const url = process.env.DATABASE_URL || 'file:./studio.db'
if (!url.startsWith('file:')) throw new Error('DATABASE_URL must point to a SQLite file.')
const destination = url.startsWith('file://') ? fileURLToPath(url) : decodeURIComponent(url.slice(5).split('?')[0])
if (!destination || destination === ':memory:') throw new Error('Use a persistent SQLite file for DATABASE_URL.')
const databaseFile = path.resolve(schemaDir, destination)
mkdirSync(path.dirname(databaseFile), { recursive: true })

const database = new DatabaseSync(databaseFile)
try {
  database.exec(`
    PRAGMA busy_timeout = 5000;
    CREATE TABLE IF NOT EXISTS "_prisma_migrations" (
      "id" TEXT PRIMARY KEY NOT NULL,
      "checksum" TEXT NOT NULL,
      "finished_at" DATETIME,
      "migration_name" TEXT NOT NULL,
      "logs" TEXT,
      "rolled_back_at" DATETIME,
      "started_at" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
      "applied_steps_count" INTEGER UNSIGNED NOT NULL DEFAULT 0
    );
  `)
  const migrations = readdirSync(migrationsDir, { withFileTypes: true }).filter(entry => entry.isDirectory()).map(entry => entry.name).sort()
  const find = database.prepare('SELECT checksum, finished_at FROM "_prisma_migrations" WHERE migration_name = ? AND rolled_back_at IS NULL')
  const record = database.prepare('INSERT INTO "_prisma_migrations" (id, checksum, finished_at, migration_name, applied_steps_count) VALUES (?, ?, CURRENT_TIMESTAMP, ?, 1)')
  // Prisma's SQLite migrations may recreate tables. Verify foreign keys before committing each migration.
  database.exec('PRAGMA foreign_keys = OFF')
  for (const name of migrations) {
    const sql = readFileSync(path.join(migrationsDir, name, 'migration.sql'), 'utf8')
    const checksum = text => createHash('sha256').update(text).digest('hex')
    const current = checksum(sql)
    const alternate = [checksum(sql.replace(/\r\n/g, '\n')), checksum(sql.replace(/\r?\n/g, '\r\n'))]
    database.exec('BEGIN IMMEDIATE')
    try {
      const existing = find.get(name)
      if (existing && (!existing.finished_at || ![current, ...alternate].includes(existing.checksum))) {
        throw new Error('Resolve the incomplete or modified migration ' + name + ' before continuing.')
      }
      if (!existing) {
        database.exec(sql)
        if (database.prepare('PRAGMA foreign_key_check').get()) throw new Error('Foreign key check failed for ' + name)
        record.run(randomUUID(), current, name)
        console.log('Applied ' + name)
      }
      database.exec('COMMIT')
    } catch (error) {
      database.exec('ROLLBACK')
      throw error
    }
  }
} finally {
  database.close()
}

