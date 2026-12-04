import { beforeEach, describe, expect, it, vi } from 'vitest'
import { render, screen } from '@testing-library/react'
import { MemoryRouter, Route, Routes } from 'react-router-dom'

import ProtectedRoute from './ProtectedRoute'
import { useAuth } from '../context/AuthContext'

vi.mock('../context/AuthContext', () => ({
  useAuth: vi.fn(),
}))

const useAuthMock = vi.mocked(useAuth)

function renderProtected() {
  return render(
    <MemoryRouter initialEntries={['/dashboard']}>
      <Routes>
        <Route
          path="/dashboard"
          element={
            <ProtectedRoute>
              <p>Dashboard content</p>
            </ProtectedRoute>
          }
        />
        <Route path="/login" element={<p>Login page</p>} />
        <Route path="/" element={<p>Home page</p>} />
      </Routes>
    </MemoryRouter>
  )
}

describe('ProtectedRoute', () => {
  beforeEach(() => {
    vi.clearAllMocks()
  })

  it('shows a loading state while the session is verified', () => {
    useAuthMock.mockReturnValue({ user: null, loading: true } as never)

    renderProtected()

    expect(screen.getByRole('status')).toHaveTextContent(/checking your session/i)
  })

  it('sends a signed out visitor to the login page', () => {
    useAuthMock.mockReturnValue({ user: null, loading: false } as never)

    renderProtected()

    expect(screen.getByText('Login page')).toBeInTheDocument()
  })

  it('renders the page for a signed in user', () => {
    useAuthMock.mockReturnValue({
      user: { id: '1', name: 'Achieng', email: 'a@example.com', role: 'athlete' },
      loading: false,
    } as never)

    renderProtected()

    expect(screen.getByText('Dashboard content')).toBeInTheDocument()
  })

  it('redirects a user with the wrong role', () => {
    useAuthMock.mockReturnValue({
      user: { id: '1', name: 'RunFast', email: 'b@example.com', role: 'brand' },
      loading: false,
    } as never)

    render(
      <MemoryRouter initialEntries={['/dashboard']}>
        <Routes>
          <Route
            path="/dashboard"
            element={
              <ProtectedRoute role="athlete">
                <p>Athlete dashboard</p>
              </ProtectedRoute>
            }
          />
          <Route path="/dashboard" element={<p>Other dashboard</p>} />
        </Routes>
      </MemoryRouter>
    )

    expect(screen.queryByText('Athlete dashboard')).not.toBeInTheDocument()
  })
})
