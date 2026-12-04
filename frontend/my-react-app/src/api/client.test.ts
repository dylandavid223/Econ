import { beforeEach, describe, expect, it, vi } from 'vitest'

import { apiFetch } from './client'
import { ApiError } from './errors'
import { setSession } from '../auth/session'

function jsonResponse(
  body: unknown,
  { status = 200 }: { status?: number } = {}
): Response {
  return {
    ok: status >= 200 && status < 300,
    status,
    text: async () => JSON.stringify(body),
  } as unknown as Response
}

const fetchMock = vi.fn()

describe('apiFetch', () => {
  beforeEach(() => {
    fetchMock.mockReset()
    vi.stubGlobal('fetch', fetchMock)
  })

  it('sends the session token when one is stored', async () => {
    setSession('token-123', {
      id: '1',
      name: 'Achieng',
      email: 'a@b.co',
      role: 'athlete',
    })
    fetchMock.mockResolvedValue(jsonResponse({ ok: true }))

    await apiFetch('/auth/me')

    const [, options] = fetchMock.mock.calls[0] as [string, RequestInit]
    expect((options.headers as Record<string, string>).Authorization).toBe(
      'Bearer token-123'
    )
  })

  it('omits the token when withAuth is false', async () => {
    setSession('token-123', {
      id: '1',
      name: 'A',
      email: 'a@b.co',
      role: 'athlete',
    })
    fetchMock.mockResolvedValue(jsonResponse({}))

    await apiFetch('/auth/login', { method: 'POST', body: {}, withAuth: false })

    const [, options] = fetchMock.mock.calls[0] as [string, RequestInit]
    expect(
      (options.headers as Record<string, string>).Authorization
    ).toBeUndefined()
  })

  it('returns the parsed body on success', async () => {
    fetchMock.mockResolvedValue(
      jsonResponse({ token: 'abc', user: { id: '1' } })
    )

    const result = await apiFetch('/auth/login', { method: 'POST', body: {} })

    expect(result).toEqual({ token: 'abc', user: { id: '1' } })
  })

  it('turns an error response into an ApiError with the server message', async () => {
    fetchMock.mockResolvedValue(
      jsonResponse(
        {
          message: 'Registration failed',
          reason: 'db_not_configured',
          hint: 'Set DATABASE_URL in Vercel.',
        },
        { status: 503 }
      )
    )

    const error = await apiFetch('/auth/register', {
      method: 'POST',
      body: {},
    }).catch((err: unknown) => err)

    expect(error).toBeInstanceOf(ApiError)
    const apiError = error as ApiError
    expect(apiError.status).toBe(503)
    expect(apiError.message).toBe('Registration failed')
    expect(apiError.reason).toBe('db_not_configured')
    expect(apiError.hint).toBe('Set DATABASE_URL in Vercel.')
    expect(apiError.isServiceError).toBe(true)
  })

  it('falls back to a status message when the server sends no body', async () => {
    fetchMock.mockResolvedValue({
      ok: false,
      status: 404,
      text: async () => '',
    } as unknown as Response)

    const error = await apiFetch('/nope').catch((err: unknown) => err)

    expect(error).toBeInstanceOf(ApiError)
    expect((error as ApiError).message).toMatch(/does not exist/i)
  })

  it('reports a network failure as a network error', async () => {
    fetchMock.mockRejectedValue(new TypeError('Failed to fetch'))

    const error = await apiFetch('/auth/me').catch((err: unknown) => err)

    expect(error).toBeInstanceOf(ApiError)
    expect((error as ApiError).isNetworkError).toBe(true)
    expect((error as ApiError).status).toBe(0)
  })

  it('clears the session and announces it when the server rejects the token', async () => {
    setSession('stale-token', {
      id: '1',
      name: 'A',
      email: 'a@b.co',
      role: 'athlete',
    })
    fetchMock.mockResolvedValue(
      jsonResponse({ message: 'Not authenticated' }, { status: 401 })
    )

    const events: string[] = []
    const listener = (): void => {
      events.push('unauthorized')
    }
    window.addEventListener('stadiecon:unauthorized', listener)

    await apiFetch('/auth/me').catch(() => undefined)

    window.removeEventListener('stadiecon:unauthorized', listener)

    expect(window.localStorage.getItem('stadiecon-token')).toBeNull()
    expect(events).toEqual(['unauthorized'])
  })

  it('does not clear the session when a login attempt is rejected', async () => {
    setSession('existing-token', {
      id: '1',
      name: 'A',
      email: 'a@b.co',
      role: 'athlete',
    })
    fetchMock.mockResolvedValue(
      jsonResponse({ message: 'Invalid credentials' }, { status: 401 })
    )

    await apiFetch('/auth/login', {
      method: 'POST',
      body: {},
      withAuth: false,
    }).catch(() => undefined)

    expect(window.localStorage.getItem('stadiecon-token')).toBe('existing-token')
  })
})
