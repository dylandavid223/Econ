#!/usr/bin/env node
/**
 * End-to-end smoke test for the API.
 *
 *   node scripts/smoke.js                      # boots the app locally
 *   node scripts/smoke.js https://your.app     # tests a deployed URL
 *   node scripts/smoke.js --register           # also creates a test account
 *
 * Exits 0 when every check passes, 1 otherwise. Useful right after a deploy
 * to confirm the environment variables actually reached the serverless
 * function.
 */

import process from 'node:process'

const args = process.argv.slice(2)
const shouldRegister = args.includes('--register')
const baseUrl = (args.find((a) => a.startsWith('http')) || '').replace(/\/$/, '')

let server = null
let base = baseUrl

if (!baseUrl) {
  const { default: app } = await import('../src/app.js')
  server = app.listen(0)
  await new Promise((resolve) => server.once('listening', resolve))
  base = 'http://127.0.0.1:' + server.address().port
}

const green = (s) => '\u001b[32m' + s + '\u001b[0m'
const red = (s) => '\u001b[31m' + s + '\u001b[0m'
const yellow = (s) => '\u001b[33m' + s + '\u001b[0m'

let failures = 0

async function check(name, fn) {
  try {
    const detail = await fn()
    console.log('  ' + green('PASS') + '  ' + name + (detail ? '  ' + detail : ''))
  } catch (err) {
    failures++
    console.log('  ' + red('FAIL') + '  ' + name + '  ' + err.message)
  }
}

function expectStatus(res, expected) {
  if (res.status !== expected) {
    throw new Error(
      'expected HTTP ' + expected + ', got ' + res.status + ' ' + JSON.stringify(res.body).slice(0, 200)
    )
  }
  return res
}

async function call(method, path, body, headers = {}) {
  const res = await fetch(base + path, {
    method,
    headers: {
      ...(body ? { 'Content-Type': 'application/json' } : {}),
      ...headers,
    },
    body: body ? JSON.stringify(body) : undefined,
  })
  let parsed = null
  const text = await res.text()
  try {
    parsed = JSON.parse(text)
  } catch {
    parsed = text
  }
  return { status: res.status, body: parsed, headers: res.headers }
}

console.log('')
console.log('StadiEcon smoke test - ' + base)
console.log('---------------------------------')

let health = null

await check('GET /api/health responds', async () => {
  const res = await call('GET', '/api/health')
  health = res
  if (res.status === 200 && res.body?.ok) return 'database connected'
  if (res.status === 503) {
    throw new Error(
      'database not ready: ' +
        (res.body?.reason || 'unknown') +
        ' - ' +
        (res.body?.message || '')
    )
  }
  throw new Error('unexpected status ' + res.status)
})

await check('GET /api returns the API index', async () => {
  const res = expectStatus(await call('GET', '/api'), 200)
  if (res.body?.name !== 'StadiEcon API') throw new Error('unexpected payload')
  return 'endpoints listed'
})

await check('POST /api/auth/register rejects an empty body', async () => {
  const res = expectStatus(await call('POST', '/api/auth/register', {}), 400)
  if (res.body?.message !== 'All fields are required') {
    throw new Error('unexpected message: ' + res.body?.message)
  }
  return 'validation works'
})

await check('POST /api/auth/register rejects an invalid email', async () => {
  const res = expectStatus(
    await call('POST', '/api/auth/register', {
      name: 'Smoke Test',
      email: 'not-an-email',
      password: 'Str0ngPass',
      role: 'athlete',
    }),
    400
  )
  return res.body?.message
})

await check('POST /api/auth/login rejects an empty body', async () => {
  const res = expectStatus(await call('POST', '/api/auth/login', {}), 400)
  return res.body?.message
})

await check('GET /api/auth/me requires a token', async () => {
  const res = expectStatus(await call('GET', '/api/auth/me'), 401)
  return res.body?.message
})

await check('GET /api/auth/me rejects a bad token', async () => {
  const res = await call('GET', '/api/auth/me', null, {
    Authorization: 'Bearer not-a-real-token',
  })
  if (res.status === 401) return res.body?.message
  if (res.status === 500 && res.body?.reason === 'jwt_not_configured') {
    throw new Error('JWT_SECRET is not set on the server - set it and redeploy')
  }
  throw new Error('expected HTTP 401, got ' + res.status)
})

await check('unknown routes return 404 JSON', async () => {
  const res = expectStatus(await call('GET', '/api/definitely-not-a-route'), 404)
  return res.body?.message
})

await check('CORS preflight is answered', async () => {
  const res = await fetch(base + '/api/auth/login', {
    method: 'OPTIONS',
    headers: {
      Origin: 'http://localhost:5173',
      'Access-Control-Request-Method': 'POST',
      'Access-Control-Request-Headers': 'content-type',
    },
  })
  expectStatus({ status: res.status, body: null }, 204)
  return '204'
})

if (shouldRegister) {
  await check('POST /api/auth/register creates an account', async () => {
    const email = 'smoke.' + Date.now() + '@example.com'
    const res = await call('POST', '/api/auth/register', {
      name: 'Smoke Test',
      email,
      password: 'Str0ngPass1',
      role: 'athlete',
    })
    expectStatus(res, 201)
    if (!res.body?.token) throw new Error('no token returned')
    const me = await call('GET', '/api/auth/me', null, {
      Authorization: 'Bearer ' + res.body.token,
    })
    expectStatus(me, 200)
    return 'token works, /me returns ' + me.body?.user?.email
  })
}

console.log('')
if (failures === 0) {
  console.log(green('All checks passed.'))
  console.log('')
} else {
  console.log(red(failures + ' check(s) failed.'))
  if (health?.body?.reason) {
    console.log('')
    console.log('Database reason: ' + yellow(health.body.reason))
    console.log(health.body.hint || '')
  }
  console.log('')
}

if (server) server.close()
process.exit(failures === 0 ? 0 : 1)
