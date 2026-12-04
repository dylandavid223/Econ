#!/usr/bin/env node
/**
 * Pre-flight check: is this environment ready to serve requests?
 *
 *   npm run env:check
 *
 * Prints the state of every required variable (names only - never values)
 * and tries a real connection to the database.
 * Exit code 0 = ready, 1 = not ready.
 */

import dotenv from 'dotenv'
dotenv.config()

import { getDbConfig, getJwtConfig, resolveCa } from '../src/config/env.js'
import { testConnection, dbHint } from '../src/config/db.js'

const green = (s) => '\u001b[32m' + s + '\u001b[0m'
const red = (s) => '\u001b[31m' + s + '\u001b[0m'
const yellow = (s) => '\u001b[33m' + s + '\u001b[0m'
const dim = (s) => '\u001b[2m' + s + '\u001b[0m'

function report(label, value, ok = true) {
  const mark = ok ? green('OK') : red('MISSING')
  console.log('  ' + mark + '  ' + label.padEnd(22) + dim(value))
}

console.log('')
console.log('StadiEcon - environment check')
console.log('------------------------------')

const { missing, source } = getDbConfig()
const jwt = getJwtConfig()

console.log('')
console.log('Database (' + source + ')')
if (source === 'DATABASE_URL') {
  report('DATABASE_URL', missing.length ? 'invalid: ' + missing[0] : 'set', missing.length === 0)
} else {
  report('DB_HOST', process.env.DB_HOST ? 'set' : 'not set', !!process.env.DB_HOST)
  report('DB_PORT', process.env.DB_PORT || '4000 (default)')
  report('DB_USER', process.env.DB_USER ? 'set' : 'not set', !!process.env.DB_USER)
  report('DB_PASSWORD', process.env.DB_PASSWORD ? 'set' : 'not set', !!process.env.DB_PASSWORD)
  report('DB_NAME', process.env.DB_NAME ? 'set' : 'not set', !!process.env.DB_NAME)
}
report('DB_SSL', process.env.DB_SSL ?? 'true (default)')
const ca = resolveCa()
report(
  'DB_SSL_CA / _B64 / _FILE',
  ca ? 'CA certificate loaded' : 'not set (public CA only)',
  true
)

console.log('')
console.log('Auth')
report('JWT_SECRET', jwt.secret ? 'set (' + jwt.secret.length + ' chars)' : 'not set', !!jwt.secret)
report('JWT_EXPIRES_IN', process.env.JWT_EXPIRES_IN || '7d (default)')

console.log('')
console.log('App')
report('NODE_ENV', process.env.NODE_ENV || 'development (default)')
report('CLIENT_ORIGIN', process.env.CLIENT_ORIGIN || 'any origin')
report('PORT', process.env.PORT || '5000 (default)')

console.log('')
console.log('Connection test')
let ok = missing.length === 0 && jwt.missing.length === 0
if (missing.length > 0) {
  console.log('  ' + red('SKIPPED') + '  missing: ' + missing.join(', '))
} else {
  const result = await testConnection()
  if (result.ok) {
    console.log('  ' + green('OK') + '  database reachable')
  } else {
    ok = false
    console.log('  ' + red('FAILED') + '  [' + result.reason + '] ' + result.error)
    console.log('  ' + yellow('->') + ' ' + dbHint(result.reason))
  }
}

console.log('')
if (ok) {
  console.log(green('Ready.') + ' Start the API with: npm run dev')
} else {
  console.log(red('Not ready.') + ' Copy .env.example to .env and fill in the values above.')
}
console.log('')

process.exit(ok ? 0 : 1)
