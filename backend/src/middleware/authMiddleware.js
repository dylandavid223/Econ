/**
 * Authentication middleware.
 *
 * requireAuth verifies the "Authorization: Bearer <token>" header, attaches
 * the decoded payload to req.user, and calls next().
 */

import jwt from 'jsonwebtoken'
import { getJwtConfig } from '../config/env.js'

export function requireAuth(req, res, next) {
  const header = req.headers.authorization || ''
  const token = header.startsWith('Bearer ') ? header.slice(7).trim() : null

  if (!token) {
    return res.status(401).json({ message: 'Not authenticated' })
  }

  const { secret } = getJwtConfig()
  if (!secret) {
    console.error('JWT_SECRET is not set - cannot verify tokens')
    return res.status(500).json({
      message: 'Server configuration error',
      reason: 'jwt_not_configured',
      hint: 'Set JWT_SECRET (32+ characters) in your environment variables.',
    })
  }

  try {
    const payload = jwt.verify(token, secret)
    req.user = {
      id: payload.id,
      email: payload.email,
      role: payload.role,
    }
    next()
  } catch {
    return res.status(401).json({ message: 'Invalid or expired token' })
  }
}

/**
 * Restricts a route to one or more roles.
 *   router.get('/admin', requireAuth, requireRole('brand'), handler)
 */
export function requireRole(...roles) {
  return (req, res, next) => {
    if (!req.user) {
      return res.status(401).json({ message: 'Not authenticated' })
    }
    if (!roles.includes(req.user.role)) {
      return res.status(403).json({ message: 'Forbidden' })
    }
    next()
  }
}
