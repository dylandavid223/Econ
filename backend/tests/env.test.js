import test from 'node:test'
import assert from 'node:assert/strict'

import {
  parseBool,
  parseDatabaseUrl,
  getDbConfig,
  getJwtConfig,
  resolveSsl,
  resolveCa,
} from '../src/config/env.js'

test('parseBool understands the spellings hosting providers use', () => {
  assert.equal(parseBool('true'), true)
  assert.equal(parseBool('1'), true)
  assert.equal(parseBool('ON'), true)
  assert.equal(parseBool('false'), false)
  assert.equal(parseBool('no'), false)
  assert.equal(parseBool(undefined, true), true)
  assert.equal(parseBool('', true), true)
})

test('parseDatabaseUrl decodes credentials and defaults the port to 4000', () => {
  const parsed = parseDatabaseUrl(
    'mysql://athlete:pa%40ss%3Aword@db.example.com/stadiecon?sslaccept=strict'
  )
  assert.equal(parsed.host, 'db.example.com')
  assert.equal(parsed.port, 4000)
  assert.equal(parsed.user, 'athlete')
  assert.equal(parsed.password, 'pa@ss:word')
  assert.equal(parsed.database, 'stadiecon')
  assert.equal(parsed.sslAcceptStrict, true)
})

test('parseDatabaseUrl keeps an explicit port', () => {
  assert.equal(parseDatabaseUrl('mysql://u:p@h:3307/d').port, 3307)
})

test('parseDatabaseUrl rejects a URL without a database', () => {
  assert.throws(() => parseDatabaseUrl('mysql://u:p@h'), /database/i)
})

test('getDbConfig prefers DATABASE_URL over the split variables', () => {
  const { config, missing, source } = getDbConfig({
    DATABASE_URL: 'mysql://u:p@h:4000/stadiecon',
    DB_HOST: 'ignored.example.com',
  })
  assert.equal(source, 'DATABASE_URL')
  assert.deepEqual(missing, [])
  assert.equal(config.host, 'h')
  assert.equal(config.database, 'stadiecon')
})

test('getDbConfig reports every missing variable without leaking values', () => {
  const { config, missing } = getDbConfig({})
  assert.equal(config, null)
  assert.deepEqual(missing, ['DB_HOST', 'DB_USER', 'DB_PASSWORD', 'DB_NAME'])
})

test('getDbConfig accepts the split form', () => {
  const { config, missing } = getDbConfig({
    DB_HOST: 'db.example.com',
    DB_USER: 'athlete',
    DB_PASSWORD: 'secret',
    DB_NAME: 'stadiecon',
    DB_PORT: '4000',
  })
  assert.deepEqual(missing, [])
  assert.equal(config.port, 4000)
  assert.equal(config.user, 'athlete')
})

test('getDbConfig flags an unusable DATABASE_URL', () => {
  const { config, missing } = getDbConfig({ DATABASE_URL: 'not-a-url' })
  assert.equal(config, null)
  assert.equal(missing.length, 1)
  assert.match(missing[0], /^DATABASE_URL/)
})

test('getJwtConfig demands a secret of at least 32 characters', () => {
  assert.deepEqual(getJwtConfig({}).missing, ['JWT_SECRET'])
  assert.deepEqual(getJwtConfig({ JWT_SECRET: 'short' }).missing, [
    'JWT_SECRET (must be at least 32 characters)',
  ])
  assert.deepEqual(getJwtConfig({ JWT_SECRET: 'x'.repeat(32) }).missing, [])
})

test('TLS is on by default and can be turned off explicitly', () => {
  assert.equal(resolveSsl({}).ssl.rejectUnauthorized, true)
  assert.equal(resolveSsl({}).ssl.minVersion, 'TLSv1.2')
  assert.equal(resolveSsl({ DB_SSL: 'false' }).ssl, undefined)
  assert.equal(
    resolveSsl({ DB_SSL: 'false', DB_SSL_REJECT_UNAUTHORIZED: 'true' }).ssl,
    undefined
  )
})

test('a base64 CA bundle is decoded and used for TLS', () => {
  const pem = '-----BEGIN CERTIFICATE-----\nMIIB\n-----END CERTIFICATE-----\n'
  const b64 = Buffer.from(pem, 'utf8').toString('base64')
  assert.equal(resolveCa({ DB_SSL_CA_B64: b64 }), pem)
  assert.equal(resolveSsl({ DB_SSL_CA_B64: b64 }).ssl.ca, pem)
})

test('an inline PEM is used as-is', () => {
  const pem = '-----BEGIN CERTIFICATE-----\nMIIB\n-----END CERTIFICATE-----\n'
  assert.equal(resolveCa({ DB_SSL_CA: pem }), pem.trim())
})
