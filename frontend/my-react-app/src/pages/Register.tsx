import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'

import { useAuth } from '../context/AuthContext'
import { ApiError } from '../api/errors'
import type { RegisterInput } from '../api/types'

export default function Register() {
  const navigate = useNavigate()
  const { register } = useAuth()

  const [form, setForm] = useState<RegisterInput>({
    name: '',
    email: '',
    password: '',
    role: 'athlete',
  })
  const [error, setError] = useState<string>('')
  const [submitting, setSubmitting] = useState<boolean>(false)

  const handleChange = (event: React.ChangeEvent<HTMLInputElement>): void =>
    setForm({ ...form, [event.target.name]: event.target.value })

  const handleSubmit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    setError('')

    if (!form.name || !form.email || !form.password) {
      setError('Please fill in all fields.')
      return
    }
    if (form.password.length < 8) {
      setError('Password must be at least 8 characters.')
      return
    }

    setSubmitting(true)
    try {
      await register(form)
      navigate('/dashboard', { replace: true })
    } catch (err) {
      setError(
        err instanceof ApiError
          ? err.message
          : 'Registration failed. Please try again.'
      )
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <div className="auth-page">
      <h2>Join StadiEcon</h2>
      <p className="auth-sub">Create your account in under a minute.</p>

      <form onSubmit={handleSubmit}>
        {error ? (
          <p className="error-msg" role="alert">
            {error}
          </p>
        ) : null}

        <label>I'm joining as</label>
        <div className="role-picker">
          <button
            type="button"
            className={`role-option ${form.role === 'athlete' ? 'active' : ''}`}
            onClick={() => setForm({ ...form, role: 'athlete' })}
          >
            <strong>Athlete</strong>
            <span>Showcase your talent</span>
          </button>
          <button
            type="button"
            className={`role-option ${form.role === 'brand' ? 'active' : ''}`}
            onClick={() => setForm({ ...form, role: 'brand' })}
          >
            <strong>Brand / Sponsor</strong>
            <span>Discover talent</span>
          </button>
        </div>

        <label htmlFor="name">Full name</label>
        <input
          id="name"
          type="text"
          name="name"
          value={form.name}
          onChange={handleChange}
          placeholder={
            form.role === 'brand' ? 'Company or contact name' : 'Your full name'
          }
          autoComplete="name"
          required
        />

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
          placeholder="At least 8 characters"
          autoComplete="new-password"
          minLength={8}
          required
        />

        <button type="submit" className="btn-primary" disabled={submitting}>
          {submitting ? 'Creating account...' : 'Create account'}
        </button>
      </form>

      <p className="switch">
        Already have an account? <Link to="/login">Login</Link>
      </p>
    </div>
  )
}
