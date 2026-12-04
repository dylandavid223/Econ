/**
 * Authentication controller: register, login, me.
 *
 * Every database call is funnelled through sendDbError(), which turns a
 * driver error into an actionable reason code (db_not_configured,
 * db_unreachable, db_tls_error, ...) instead of a bare 500.
 */

import bcrypt from 'bcryptjs'
import jwt from 'jsonwebtoken'
import crypto from 'node:crypto'

import { query, classifyDbError, dbHint, DB_REASONS } from '../config/db.js'
import { getJwtConfig } from '../config/env.js'

export const ROLES = ['athlete', 'brand']

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/

/* ---------- Helpers ---------- */

function signToken(user) {
  const { secret, expiresIn } = getJwtConfig()
  return jwt.sign({ id: user.id, email: user.email, role: user.role }, secret, {
    expiresIn,
  })
}

function publicUser(user) {
  return {
    id: user.id,
    name: user.name,
    email: user.email,
    role: user.role,
    created_at: user.created_at,
  }
}

/**
 * Turn a driver error into a useful HTTP response.
 * Configuration and connectivity problems are 503 (the service is down but
 * the request was valid); anything else is a 500.
 */
function sendDbError(res, err, label) {
  if (err?.code === 'ER_DUP_ENTRY') {
    return res.status(409).json({ message: 'Email already registered' })
  }

  const reason = classifyDbError(err)
  const status = reason === DB_REASONS.UNKNOWN ? 500 : 503
  console.error('[' + label + '] database error:', err)

  return res.status(status).json({
    message: label + ' failed',
    reason,
    hint: dbHint(reason),
    ...(process.env.NODE_ENV !== 'production' && { detail: err.message }),
  })
}

/* ---------- Input validation (exported for tests) ---------- */

export function validateRegisterInput(body) {
  const name = String(body?.name ?? '').trim()
  const email = String(body?.email ?? '').trim().toLowerCase()
  const password = String(body?.password ?? '')
  const role = String(body?.role ?? '').trim()

  if (!name || !email || !password || !role) {
    return { ok: false, status: 400, message: 'All fields are required' }
  }
  if (name.length < 2) {
    return { ok: false, status: 400, message: 'Name must be at least 2 characters' }
  }
  if (!EMAIL_RE.test(email)) {
    return { ok: false, status: 400, message: 'Enter a valid email address' }
  }
  if (password.length < 8) {
    return { ok: false, status: 400, message: 'Password must be at least 8 characters' }
  }
  if (!ROLES.includes(role)) {
    return { ok: false, status: 400, message: 'Invalid role' }
  }

  return { ok: true, value: { name, email, password, role } }
}

export function validateLoginInput(body) {
  const email = String(body?.email ?? '').trim().toLowerCase()
  const password = String(body?.password ?? '')

  if (!email || !password) {
    return { ok: false, status: 400, message: 'Email and password are required' }
  }
  return { ok: true, value: { email, password } }
}

/* ---------- POST /api/auth/register ---------- */
export async function register(req, res) {
  const parsed = validateRegisterInput(req.body)
  if (!parsed.ok) {
    return res.status(parsed.status).json({ message: parsed.message })
  }

  const { name, email, password, role } = parsed.value

  const { secret } = getJwtConfig()
  if (!secret) {
    console.error('JWT_SECRET is not set - refusing to issue tokens')
    return res.status(500).json({
      message: 'Server configuration error',
      reason: 'jwt_not_configured',
      hint: 'Set JWT_SECRET (32+ characters) in your environment variables.',
    })
  }

  try {
    const existing = await query('SELECT id FROM users WHERE email = ?', [email])
    if (existing.length > 0) {
      return res.status(409).json({ message: 'Email already registered' })
    }

    const passwordHash = await bcrypt.hash(password, 10)
    const userId = crypto.randomUUID()

    await query(
      'INSERT INTO users (id, name, email, password_hash, role) VALUES (?, ?, ?, ?, ?)',
      [userId, name, email, passwordHash, role]
    )

    // Insert the matching profile row (1:1)
    const profileTable = role === 'athlete' ? 'athlete_profiles' : 'brand_profiles'
    await query('INSERT INTO ' + profileTable + ' (id, user_id) VALUES (?, ?)', [
      crypto.randomUUID(),
      userId,
    ])

    const rows = await query(
      'SELECT id, name, email, role, created_at FROM users WHERE id = ?',
      [userId]
    )
    const user = rows[0]
    if (!user) throw new Error('User row could not be read back after insert')

    return res.status(201).json({
      token: signToken(user),
      user: publicUser(user),
    })
  } catch (err) {
    return sendDbError(res, err, 'Registration')
  }
}

/* ---------- POST /api/auth/login ---------- */
export async function login(req, res) {
  const parsed = validateLoginInput(req.body)
  if (!parsed.ok) {
    return res.status(parsed.status).json({ message: parsed.message })
  }

  const { email, password } = parsed.value

  const { secret } = getJwtConfig()
  if (!secret) {
    console.error('JWT_SECRET is not set - refusing to sign in')
    return res.status(500).json({
      message: 'Server configuration error',
      reason: 'jwt_not_configured',
      hint: 'Set JWT_SECRET (32+ characters) in your environment variables.',
    })
  }

  try {
    const rows = await query(
      'SELECT id, name, email, role, password_hash, created_at FROM users WHERE email = ?',
      [email]
    )
    const user = rows[0]

    if (!user) {
      return res.status(401).json({ message: 'Invalid credentials' })
    }

    const match = await bcrypt.compare(password, user.password_hash)
    if (!match) {
      return res.status(401).json({ message: 'Invalid credentials' })
    }

    return res.json({
      token: signToken(user),
      user: publicUser(user),
    })
  } catch (err) {
    return sendDbError(res, err, 'Login')
  }
}

/* ---------- GET /api/auth/me ---------- */
export async function me(req, res) {
  try {
    const rows = await query(
      'SELECT id, name, email, role, created_at FROM users WHERE id = ?',
      [req.user.id]
    )
    const user = rows[0]
    if (!user) {
      return res.status(404).json({ message: 'User not found' })
    }
    return res.json({ user })
  } catch (err) {
    return sendDbError(res, err, 'Profile')
  }
}
