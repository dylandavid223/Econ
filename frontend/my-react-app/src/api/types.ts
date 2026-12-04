/**
 * Shared response shapes.
 *
 * The contract with the API lives here, in one place.
 */

export type Role = 'athlete' | 'brand'

export interface User {
  id: string
  name: string
  email: string
  role: Role
  created_at?: string
}

export interface AuthResponse {
  token: string
  user: User
}

export interface MeResponse {
  user: User
}

export interface RegisterInput {
  name: string
  email: string
  password: string
  role: Role
}

export interface LoginInput {
  email: string
  password: string
}

export interface Athlete {
  id: string
  name: string
  initials: string
  discipline: string
  location: string
  pb: string
  lastRace: string
  verified: boolean
}

export interface Device {
  id: string
  name: string
  category: string
  image: string
  description: string
  specs: string[]
  tracks: string[]
  price: string
}

/** The shape the API uses for every failure. */
export interface ApiErrorPayload {
  message?: string
  reason?: string | null
  hint?: string | null
}
