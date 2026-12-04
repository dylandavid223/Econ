/**
 * Session storage.
 *
 * Wraps localStorage so a browser with storage disabled (private mode,
 * blocked cookies) degrades instead of throwing.
 */

import type { User } from '../api/types'

const TOKEN_KEY = 'stadiecon-token'
const USER_KEY = 'stadiecon-user'

function read(key: string): string | null {
  try {
    return window.localStorage.getItem(key)
  } catch {
    return null
  }
}

function write(key: string, value: string): void {
  try {
    window.localStorage.setItem(key, value)
  } catch {
    /* storage unavailable - the session simply does not persist */
  }
}

function remove(key: string): void {
  try {
    window.localStorage.removeItem(key)
  } catch {
    /* ignore */
  }
}

export function getToken(): string | null {
  return read(TOKEN_KEY)
}

export function getStoredUser(): User | null {
  const raw = read(USER_KEY)
  if (!raw) return null
  try {
    return JSON.parse(raw) as User
  } catch {
    return null
  }
}

export function setSession(token: string, user: User): void {
  write(TOKEN_KEY, token)
  write(USER_KEY, JSON.stringify(user))
}

export function clearSession(): void {
  remove(TOKEN_KEY)
  remove(USER_KEY)
}

export { TOKEN_KEY, USER_KEY }
