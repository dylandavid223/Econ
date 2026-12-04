import { beforeEach, describe, expect, it, vi } from 'vitest'
import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'

import { AuthProvider, useAuth } from './AuthContext'
import {
  login as loginRequest,
  me as meRequest,
  register as registerRequest,
} from '../api/auth'
import { setSession } from '../auth/session'
import type { User } from '../api/types'

vi.mock('../api/auth', () => ({
  login: vi.fn(),
  me: vi.fn(),
  register: vi.fn(),
}))

const loginMock = vi.mocked(loginRequest)
const meMock = vi.mocked(meRequest)
const registerMock = vi.mocked(registerRequest)

const athlete: User = {
  id: '1',
  name: 'Achieng Odera',
  email: 'a@example.com',
  role: 'athlete',
}

function Probe() {
  const { user, loading, login, register, logout } = useAuth()

  return (
    <div>
      <span data-testid="status">
        {loading ? 'loading' : user ? user.name : 'anonymous'}
      </span>
      <button
        type="button"
        onClick={() => login({ email: 'a@example.com', password: 'secret1' })}
      >
        sign in
      </button>
      <button
        type="button"
        onClick={() =>
          register({
            name: 'Achieng',
            email: 'a@example.com',
            password: 'secret1',
            role: 'athlete',
          })
        }
      >
        sign up
      </button>
      <button type="button" onClick={logout}>
        sign out
      </button>
    </div>
  )
}

function renderProbe() {
  return render(
    <AuthProvider>
      <Probe />
    </AuthProvider>
  )
}

describe('AuthProvider', () => {
  beforeEach(() => {
    vi.clearAllMocks()
  })

  it('does not call the server when there is no stored session', async () => {
    renderProbe()

    await waitFor(() =>
      expect(screen.getByTestId('status')).toHaveTextContent('anonymous')
    )
    expect(meMock).not.toHaveBeenCalled()
  })

  it('revalidates a stored session against the server', async () => {
    setSession('token-123', athlete)
    meMock.mockResolvedValue({ user: athlete })

    renderProbe()

    await waitFor(() =>
      expect(screen.getByTestId('status')).toHaveTextContent('Achieng Odera')
    )
    expect(meMock).toHaveBeenCalledTimes(1)
  })

  it('drops the session when revalidation fails', async () => {
    setSession('token-123', athlete)
    meMock.mockRejectedValue(new Error('Invalid or expired token'))

    renderProbe()

    await waitFor(() =>
      expect(screen.getByTestId('status')).toHaveTextContent('anonymous')
    )
    expect(window.localStorage.getItem('stadiecon-token')).toBeNull()
  })

  it('stores the session after a successful login', async () => {
    loginMock.mockResolvedValue({ token: 'fresh-token', user: athlete })

    renderProbe()
    await userEvent.click(screen.getByText('sign in'))

    await waitFor(() =>
      expect(screen.getByTestId('status')).toHaveTextContent('Achieng Odera')
    )
    expect(window.localStorage.getItem('stadiecon-token')).toBe('fresh-token')
  })

  it('stores the session after a successful registration', async () => {
    registerMock.mockResolvedValue({ token: 'new-token', user: athlete })

    renderProbe()
    await userEvent.click(screen.getByText('sign up'))

    await waitFor(() =>
      expect(screen.getByTestId('status')).toHaveTextContent('Achieng Odera')
    )
    expect(window.localStorage.getItem('stadiecon-token')).toBe('new-token')
  })

  it('clears the session on logout', async () => {
    setSession('token-123', athlete)
    meMock.mockResolvedValue({ user: athlete })

    renderProbe()
    await waitFor(() =>
      expect(screen.getByTestId('status')).toHaveTextContent('Achieng Odera')
    )

    await userEvent.click(screen.getByText('sign out'))

    expect(screen.getByTestId('status')).toHaveTextContent('anonymous')
    expect(window.localStorage.getItem('stadiecon-token')).toBeNull()
  })
})
