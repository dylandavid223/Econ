import test from 'node:test'
import assert from 'node:assert/strict'

import { classifyDbError, DB_REASONS, dbHint } from '../src/config/db.js'

test('a missing configuration is reported as db_not_configured', () => {
  const err = Object.assign(new Error('Database is not configured.'), {
    code: 'DB_ENV_MISSING',
  })
  assert.equal(classifyDbError(err), DB_REASONS.NOT_CONFIGURED)
})

test('missing tables are reported as db_schema_missing', () => {
  const err = Object.assign(new Error("Table 'users' doesn't exist"), {
    code: 'ER_NO_SUCH_TABLE',
  })
  assert.equal(classifyDbError(err), DB_REASONS.SCHEMA_MISSING)
})

test('rejected credentials are reported as db_access_denied', () => {
  const err = Object.assign(new Error('Access denied for user'), {
    code: 'ER_ACCESS_DENIED_ERROR',
  })
  assert.equal(classifyDbError(err), DB_REASONS.ACCESS_DENIED)
})

test('an unreachable host is reported as db_unreachable', () => {
  const err = Object.assign(new Error('connect ECONNREFUSED'), {
    code: 'ECONNREFUSED',
  })
  assert.equal(classifyDbError(err), DB_REASONS.UNREACHABLE)
})

test('a certificate problem is reported as db_tls_error', () => {
  const err = new Error('unable to verify the first certificate')
  assert.equal(classifyDbError(err), DB_REASONS.TLS_ERROR)
})

test('a TLS handshake failure is reported as db_tls_error', () => {
  const err = Object.assign(new Error('Server does not support secure connection'), {
    code: 'HANDSHAKE_NO_SSL_SUPPORT',
  })
  assert.equal(classifyDbError(err), DB_REASONS.TLS_ERROR)
})

test('anything else falls back to db_error', () => {
  assert.equal(classifyDbError(new Error('boom')), DB_REASONS.UNKNOWN)
  assert.equal(classifyDbError(undefined), DB_REASONS.UNKNOWN)
})

test('every reason has a hint', () => {
  for (const reason of Object.values(DB_REASONS)) {
    assert.equal(typeof dbHint(reason), 'string')
    assert.ok(dbHint(reason).length > 10)
  }
})
