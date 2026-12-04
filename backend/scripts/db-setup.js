#!/usr/bin/env node
/**
 * Create the database schema and (optionally) load demo data.
 *
 *   npm run db:setup    # schema only
 *   npm run db:seed     # schema + demo rows
 *   node scripts/db-setup.js --seed
 *
 * Uses the same configuration as the API (DATABASE_URL or DB_*), so whatever
 * works for one works for the other.
 */

import fs from 'node:fs/promises'
import path from 'node:path'
import dotenv from 'dotenv'
dotenv.config()

import mysql from 'mysql2/promise'
import { getDbConfig, resolveSsl, BACKEND_ROOT } from '../src/config/env.js'

const args = new Set(process.argv.slice(2))
const wantSchema = args.has('--schema') || args.has('--seed')
const wantSeed = args.has('--seed')

if (!wantSchema && !wantSeed) {
  console.log('Usage: node scripts/db-setup.js [--schema] [--seed]')
  process.exit(0)
}

const { config, missing } = getDbConfig()
if (missing.length > 0 || !config) {
  console.error('Database is not configured. Missing: ' + missing.join(', '))
  console.error('Copy .env.example to .env and fill in your TiDB Cloud credentials.')
  process.exit(1)
}

/** Split a .sql file into individual statements, dropping comment lines. */
function splitStatements(sql) {
  return sql
    .split('\n')
    .filter((line) => !line.trim().startsWith('--'))
    .join('\n')
    .split(';')
    .map((s) => s.trim())
    .filter(Boolean)
}

async function runFile(connection, file, label) {
  const full = path.join(BACKEND_ROOT, 'db', file)
  const sql = await fs.readFile(full, 'utf8')
  const statements = splitStatements(sql)
  console.log(label + ': running ' + statements.length + ' statements from ' + file)
  for (const statement of statements) {
    await connection.query(statement)
  }
  console.log(label + ': done')
}

const connection = await mysql.createConnection({
  ...config,
  multipleStatements: false,
  connectTimeout: 15000,
  ...resolveSsl(),
})

try {
  if (wantSchema) await runFile(connection, 'schema.sql', 'schema')
  if (wantSeed) await runFile(connection, 'seed.sql', 'seed')
  console.log('')
  console.log('Database is ready.')
} catch (err) {
  console.error('Setup failed: ' + err.code + ' ' + err.message)
  process.exitCode = 1
} finally {
  await connection.end()
}
