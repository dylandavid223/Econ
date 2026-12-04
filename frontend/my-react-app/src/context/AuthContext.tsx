import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from 'react'
import type { ReactNode } from 'react'

import {
  login as loginRequest,
  me as meRequest,
  register as registerRequest,
} from '../api/auth'
import { UNAUTHORIZED_EVENT } from '../api/client'
import { clearSession, getStoredUser, getToken, setSession } from '../auth/session'
import type { LoginInput, RegisterInput, User } from '../api/types'

export interface AuthContextValue {
  user: User | null
  loading: boolean
  register: (input: RegisterInput) => Promise<User>
  login: (input: LoginInput) => Promise<User>
  logout: () => void
}

const AuthContext = createContext<AuthContextValue | null>(null)

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(() => getStoredUser())
  const [loading, setLoading] = useState<boolean>(() => Boolean(getToken()))

  // Re-validate the stored session against the server on boot. The server
  // stays the source of truth; localStorage is only a cache.
  useEffect(() => {
    // No stored token means no session to validate; loading already starts
    // as false in that case.
    if (!getToken()) {
      return undefined
    }

    let cancelled = false
    meRequest()
      .then(({ user: current }) => {
        if (cancelled) return
        setUser(current)
        setSession(getToken() ?? '', current)
      })
      .catch(() => {
        if (cancelled) return
        clearSession()
        setUser(null)
      })
      .finally(() => {
        if (!cancelled) setLoading(false)
      })

    return () => {
      cancelled = true
    }
  }, [])

  // The client fires this when the server rejects the stored token.
  useEffect(() => {
    function handleUnauthorized(): void {
      clearSession()
      setUser(null)
    }
    window.addEventListener(UNAUTHORIZED_EVENT, handleUnauthorized)
    return () => window.removeEventListener(UNAUTHORIZED_EVENT, handleUnauthorized)
  }, [])

  const register = useCallback(async (input: RegisterInput): Promise<User> => {
    const data = await registerRequest(input)
    setSession(data.token, data.user)
    setUser(data.user)
    return data.user
  }, [])

  const login = useCallback(async (input: LoginInput): Promise<User> => {
    const data = await loginRequest(input)
    setSession(data.token, data.user)
    setUser(data.user)
    return data.user
  }, [])

  const logout = useCallback((): void => {
    clearSession()
    setUser(null)
  }, [])

  const value = useMemo<AuthContextValue>(
    () => ({ user, loading, register, login, logout }),
    [user, loading, register, login, logout]
  )

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}

export function useAuth(): AuthContextValue {
  const context = useContext(AuthContext)
  if (!context) {
    throw new Error('useAuth must be used inside <AuthProvider>')
  }
  return context
}

export default AuthContext
