/**
 * Central, validated environment configuration.
 *
 * Everything the API needs from process.env is parsed exactly once, in one
 * place, with actionable error messages. Nothing else in the codebase should
 * read process.env directly.
 *
 * Database credentials may be supplied EITHER way:
 *
 *   1. A single connection URL (recommended - matches TiDB Cloud's "Connect"
 *      dialog and most hosting providers):
 *
 *        DATABASE_URL=mysql://user:password@host:4000/stadiecon?sslaccept=strict
 *
 *   2. The split form (legacy, still supported):
 *
 *        DB_HOST, DB_PORT, DB_USER, DB_PASSWORD, DB_NAME
 */

import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import dotenv from 'dotenv'

// Load .env as early as possible. ESM imports are hoisted and evaluated before
// the importing module's body, so app.js calling dotenv.config() would happen
// too late for any module-level env reads. Doing it here makes the order safe.
dotenv.config()

const HERE = path.dirname(fileURLToPath(import.meta.url))

/** Absolute path to the backend package root (backend/). */
export const BACKEND_ROOT = path.resolve(HERE, '..', '..')

/** Parse the usual truthy/falsy spellings used by hosting providers. */
export function parseBool(value, fallback = false) {
  if (value === undefined || value === null || value === '') return fallback
  return ['1', 'true', 'yes', 'on'].includes(String(value).trim().toLowerCase())
}

/**
 * Parse a MySQL/TiDB connection URL.
 * Percent-encoded characters are decoded, so a password containing '@' or ':'
 * must be encoded as %40 / %3A in the URL.
 */
export function parseDatabaseUrl(raw) {
  const url = new URL(String(raw).trim())
  if (!/^mysql(2)?:$/.test(url.protocol)) {
    throw new Error('Unsupported protocol "' + url.protocol + '". Expected mysql:// or mysql2://')
  }
  if (!url.hostname) throw new Error('Connection URL is missing a host')

  const database = decodeURIComponent(url.pathname.replace(/^\/+/, ''))
  if (!database) throw new Error('Connection URL is missing a database name')

  return {
    host: url.hostname,
    port: url.port ? Number(url.port) : 4000,
    user: decodeURIComponent(url.username),
    password: decodeURIComponent(url.password),
    database,
    sslAcceptStrict:
      (url.searchParams.get('sslaccept') || '').toLowerCase() === 'strict',
  }
}

/**
 * Resolve the CA certificate used to verify the database server's TLS
 * certificate. TiDB Cloud Serverless presents a certificate signed by TiDB's
 * own CA, so the CA bundle must be supplied explicitly.
 *
 * Sources, in priority order:
 *   DB_SSL_CA        inline PEM (or base64-encoded PEM)
 *   DB_SSL_CA_B64    base64-encoded PEM
 *   DB_SSL_CA_FILE   path to a PEM file (relative paths resolve from backend/)
 */
export function resolveCa(env = process.env) {
  const inline = (env.DB_SSL_CA || '').trim()
  if (inline) {
    if (inline.includes('BEGIN CERTIFICATE')) return inline
    const decoded = Buffer.from(inline, 'base64').toString('utf8')
    return decoded.includes('BEGIN CERTIFICATE') ? decoded : null
  }

  const b64 = (env.DB_SSL_CA_B64 || '').trim()
  if (b64) {
    const decoded = Buffer.from(b64, 'base64').toString('utf8')
    if (decoded.includes('BEGIN CERTIFICATE')) return decoded
  }

  const file = (env.DB_SSL_CA_FILE || '').trim()
  if (file) {
    const resolved = path.isAbsolute(file) ? file : path.resolve(BACKEND_ROOT, file)
    if (fs.existsSync(resolved)) return fs.readFileSync(resolved, 'utf8')
  }

  return null
}

/**
 * Build the TLS options for the MySQL connection.
 * Returns { ssl: undefined } when TLS is explicitly disabled (local MySQL
 * only - TiDB Cloud Serverless always requires TLS).
 */
export function resolveSsl(env = process.env) {
  if (!parseBool(env.DB_SSL, true)) return { ssl: undefined }

  const rejectUnauthorized = parseBool(env.DB_SSL_REJECT_UNAUTHORIZED, true)
  const ca = resolveCa(env)

  return {
    ssl: {
      minVersion: 'TLSv1.2',
      rejectUnauthorized,
      ...(ca ? { ca } : {}),
    },
  }
}

/**
 * Resolve the database connection settings.
 * Returns { config, missing, source }. The "missing" list contains variable
 * NAMES only - never values.
 */
export function getDbConfig(env = process.env) {
  const missing = []
  const rawUrl = (env.DATABASE_URL || '').trim()

  if (rawUrl) {
    try {
      const parsed = parseDatabaseUrl(rawUrl)
      return {
        config: {
          host: parsed.host,
          port: parsed.port,
          user: parsed.user,
          password: parsed.password,
          database: parsed.database,
        },
        missing: [],
        source: 'DATABASE_URL',
      }
    } catch (err) {
      return {
        config: null,
        missing: ['DATABASE_URL (' + err.message + ')'],
        source: 'DATABASE_URL',
      }
    }
  }

  const host = (env.DB_HOST || '').trim()
  const user = (env.DB_USER || '').trim()
  const password = env.DB_PASSWORD ?? ''
  const database = (env.DB_NAME || '').trim()

  if (!host) missing.push('DB_HOST')
  if (!user) missing.push('DB_USER')
  if (!password) missing.push('DB_PASSWORD')
  if (!database) missing.push('DB_NAME')

  if (missing.length > 0) {
    return { config: null, missing, source: 'DB_*' }
  }

  return {
    config: {
      host,
      port: Number(env.DB_PORT || 4000),
      user,
      password,
      database,
    },
    missing: [],
    source: 'DB_*',
  }
}

/** Resolve the JWT signing settings. */
export function getJwtConfig(env = process.env) {
  const secret = (env.JWT_SECRET || '').trim()
  const missing = []

  if (!secret) missing.push('JWT_SECRET')
  else if (secret.length < 32) {
    missing.push('JWT_SECRET (must be at least 32 characters)')
  }

  return {
    secret: secret || null,
    expiresIn: env.JWT_EXPIRES_IN || '7d',
    missing,
  }
}

/** CORS origin: a comma-separated allow-list, or '*' when unset. */
export function getCorsOrigins(env = process.env) {
  const raw = (env.CLIENT_ORIGIN || '').trim()
  if (!raw || raw === '*') return '*'
  return raw
    .split(',')
    .map((s) => s.trim().replace(/\/+$/, ''))
    .filter(Boolean)
}
