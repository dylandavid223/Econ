import type { ReactNode } from 'react'

import { ApiError } from '../api/errors'

/**
 * Shared loading / error / empty states.
 *
 * Every page that loads something renders through these, so the app looks
 * and behaves the same everywhere.
 */

export function LoadingState({ label = 'Loading...' }: { label?: string }) {
  return (
    <div className="container" style={{ padding: '80px 24px', textAlign: 'center' }}>
      <p role="status" aria-live="polite">
        {label}
      </p>
    </div>
  )
}

export function ErrorState({
  error,
  onRetry,
}: {
  error: Error | null
  onRetry?: () => void
}) {
  const message = error?.message || 'Something went wrong. Please try again.'
  const hint = error instanceof ApiError ? error.hint : null

  return (
    <div className="empty-state" role="alert">
      <h3>We could not load this</h3>
      <p>{message}</p>
      {hint ? <p style={{ opacity: 0.75 }}>{hint}</p> : null}
      {onRetry ? (
        <button type="button" className="btn-primary" onClick={onRetry}>
          Try again
        </button>
      ) : null}
    </div>
  )
}

export function EmptyState({
  title,
  description,
  action,
}: {
  title?: string
  description?: string
  action?: ReactNode
}) {
  return (
    <div className="empty-state">
      {title ? <h3>{title}</h3> : null}
      {description ? <p>{description}</p> : null}
      {action}
    </div>
  )
}
