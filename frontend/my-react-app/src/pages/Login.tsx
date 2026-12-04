import { useState } from 'react'
import { Link, useLocation, useNavigate } from 'react-router-dom'

import { useAuth } from '../context/AuthContext'
import { ApiError } from '../api/errors'
import type { LoginInput } from '../api/types'

export default function Login() {
  const navigate = useNavigate()
  const location = useLocation()
  const { login } = useAuth()

  const [form, setForm] = useState<LoginInput>({ email: '', password: '' })
  const [error, setError] = useState<string>('')
  const [submitting, setSubmitting] = useState<boolean>(false)

  // Where the user was heading before they were asked to sign in.
  const from = location.state?.from ?? '/dashboard'

  const handleChange = (event: React.ChangeEvent<HTMLInputElement>): void =>
    setForm({ ...form, [event.target.name]: event.target.value })

  const handleSubmit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    setError('')

    if (!form.email || !form.password) {
      setError('Please fill in all fields.')
      return
    }

    setSubmitting(true)
    try {
      await login(form)
      navigate(from, { replace: true })
    } catch (err) {
      setError(
        err instanceof ApiError ? err.message : 'Login failed. Please try again.'
      )
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <div className="auth-page">
      <h2>Welcome back</h2>
      <p className="auth-sub">Sign in to manage your profile and deals.</p>

      <form onSubmit={handleSubmit}>
        {error ? (
          <p className="error-msg" role="alert">
            {error}
          </p>
        ) : null}

        <label htmlFor="email">Email</label>
        <input
          id="email"
          type="email"
          name="email"
          value={form.email}
          onChange={handleChange}
          placeholder="you@example.com"
          autoComplete="email"
          required
        />

        <label htmlFor="password">Password</label>
        <input
          id="password"
          type="password"
          name="password"
          value={form.password}
          onChange={handleChange}
          placeholder="Your password"
          autoComplete="current-password"
          required
        />

        <button type="submit" className="btn-primary" disabled={submitting}>
          {submitting ? 'Signing in...' : 'Login'}
        </button>
      </form>

      <p className="switch">
        No account? <Link to="/register">Join StadiEcon</Link>
      </p>
    </div>
  )
}
