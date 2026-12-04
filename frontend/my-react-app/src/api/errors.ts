/**
 * A single error type for every failed API call.
 *
 * The backend answers failures with { message, reason, hint }. This class
 * carries those through so the UI can show something useful instead of
 * "Something went wrong".
 */
export class ApiError extends Error {
  readonly status: number
  readonly reason: string | null
  readonly hint: string | null

  constructor(
    message: string,
    options: {
      status?: number
      reason?: string | null
      hint?: string | null
      cause?: unknown
    } = {}
  ) {
    super(message, 'cause' in options ? { cause: options.cause } : undefined)
    this.name = 'ApiError'
    this.status = options.status ?? 0
    this.reason = options.reason ?? null
    this.hint = options.hint ?? null
  }

  /** The request never reached the server (offline, DNS, timeout). */
  get isNetworkError(): boolean {
    return this.status === 0
  }

  /** The session is missing or expired. */
  get isAuthError(): boolean {
    return this.status === 401 || this.status === 403
  }

  /** The server said it is temporarily unable to serve the request. */
  get isServiceError(): boolean {
    return this.status === 502 || this.status === 503 || this.status === 504
  }
}

/** Message shown when the server sent no usable body. */
export function messageForStatus(status: number): string {
  switch (status) {
    case 0:
      return 'Could not reach the server. Check your connection and try again.'
    case 400:
      return 'That request was not valid.'
    case 401:
      return 'Please sign in to continue.'
    case 403:
      return 'You do not have access to that.'
    case 404:
      return 'That resource does not exist.'
    case 409:
      return 'That already exists.'
    case 429:
      return 'Too many attempts. Please wait a moment and try again.'
    case 502:
    case 503:
    case 504:
      return 'The service is temporarily unavailable. Please try again shortly.'
    default:
      return 'Something went wrong. Please try again.'
  }
}
