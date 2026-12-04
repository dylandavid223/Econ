/**
 * Authentication endpoints.
 */

import { api } from './client'
import type { AuthResponse, LoginInput, MeResponse, RegisterInput } from './types'

export function register(input: RegisterInput): Promise<AuthResponse> {
  return api.post<AuthResponse>('/auth/register', input)
}

export function login(input: LoginInput): Promise<AuthResponse> {
  return api.post<AuthResponse>('/auth/login', input)
}

export function me(): Promise<MeResponse> {
  return api.get<MeResponse>('/auth/me')
}
