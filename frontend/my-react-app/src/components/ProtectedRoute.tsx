import { Navigate, useLocation } from 'react-router-dom'
import type { ReactNode } from 'react'

import { useAuth } from '../context/AuthContext'
import type { Role } from '../api/types'

/**
 * Gate for routes that need a session.
 *
 * While the session is being validated we show a loading state instead of
 * bouncing the user to /login and back again.
 */
export default function ProtectedRoute({
  children,
  role,
}: {
  children: ReactNode
  role?: Role
}) {
  const { user, loading } = useAuth()
  const location = useLocation()

  if (loading) {
    return (
      <div className="container" style={{ padding: '80px 24px', textAlign: 'center' }}>
        <p role="status" aria-live="polite">
          Checking your session...
        </p>
      </div>
    )
  }

  if (!user) {
    // Remember where the user wanted to go so login can send them back.
    return <Navigate to="/login" replace state={{ from: location.pathname }} />
  }

  if (role && user.role !== role) {
    return <Navigate to="/dashboard" replace />
  }

  return children
}
