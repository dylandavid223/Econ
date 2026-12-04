/**
 * The HTTP client every API call goes through.
 *
 * Responsibilities:
 *   - one base URL for the whole app
 *   - attach the session token
 *   - abort a request that takes too long
 *   - turn every failure into an ApiError (never a raw fetch error)
 *   - clear an invalid session when the server rejects the token
 */

import { clearSession, getToken } from '../auth/session'
import { ApiError, messageForStatus } from './errors'
import type { ApiErrorPayload } from './types'

const BASE_URL = String(
  import.meta.env.VITE_API_BASE_URL || import.meta.env.VITE_BACKEND_URL || '/api'
).replace(/\/+$/, '')

const DEFAULT_TIMEOUT_MS = 15_000

/** Fired when the server rejects the stored token. */
export const UNAUTHORIZED_EVENT = 'stadiecon:unauthorized'

export interface FetchOptions {
  method?: string
  body?: unknown
  headers?: Record<string, string>
  timeout?: number
  withAuth?: boolean
  signal?: AbortSignal
}

async function readBody(response: Response): Promise<unknown> {
  const text = await response.text()
  if (!text) return null
  try {
    return JSON.parse(text) as unknown
  } catch {
    return text
  }
}

/**
 * Perform an API request.
 *
 * @param path path below the base URL, e.g. '/auth/login'
 * @throws {ApiError} for every failure - network, timeout or HTTP status
 */
export async function apiFetch<T = unknown>(
  path: string,
  options: FetchOptions = {}
): Promise<T> {
  const {
    method = 'GET',
    body,
    headers = {},
    timeout = DEFAULT_TIMEOUT_MS,
    withAuth = true,
    signal,
  } = options

  const controller = new AbortController()
  let timedOut = false

  const timer = setTimeout(() => {
    timedOut = true
    controller.abort()
  }, timeout)

  if (signal) {
    if (signal.aborted) controller.abort()
    else signal.addEventListener('abort', () => controller.abort(), { once: true })
  }

  const requestHeaders: Record<string, string> = {
    Accept: 'application/json',
    ...headers,
  }
  if (body !== undefined) requestHeaders['Content-Type'] = 'application/json'

  const token = withAuth ? getToken() : null
  if (token) requestHeaders.Authorization = `Bearer ${token}`

  let response: Response
  try {
    response = await fetch(BASE_URL + path, {
      method,
      headers: requestHeaders,
      body: body === undefined ? undefined : JSON.stringify(body),
      signal: controller.signal,
    })
  } catch (cause) {
    if (timedOut) {
      throw new ApiError('The server took too long to respond. Please try again.', {
        status: 0,
        reason: 'timeout',
        cause,
      })
    }
    throw new ApiError('Could not reach the server. Check your connection and try again.', {
      status: 0,
      reason: 'network',
      cause,
    })
  } finally {
    clearTimeout(timer)
  }

  const payload = await readBody(response)

  if (!response.ok) {
    const details = (payload ?? {}) as ApiErrorPayload
    const message = details.message || messageForStatus(response.status)

    // A 401 on a request that carried a token means the token is no longer
    // valid: drop it and let the app react.
    if (response.status === 401 && token) {
      clearSession()
      window.dispatchEvent(new CustomEvent(UNAUTHORIZED_EVENT))
    }

    throw new ApiError(message, {
      status: response.status,
      reason: details.reason ?? null,
      hint: details.hint ?? null,
    })
  }

  return payload as T
}

export const api = {
  get: <T = unknown>(path: string, options?: FetchOptions): Promise<T> =>
    apiFetch<T>(path, { ...options, method: 'GET' }),
  post: <T = unknown>(
    path: string,
    body?: unknown,
    options?: FetchOptions
  ): Promise<T> => apiFetch<T>(path, { ...options, method: 'POST', body }),
}

export { BASE_URL }
