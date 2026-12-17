import { apiRequest } from '../../services/http'
import type { AuthUser, LoginInput, RegisterInput } from '../../types/customer'

interface LoginResponse {
  accessToken: string
  tokenType: 'Bearer'
  expiresIn: number
  user: AuthUser
}

/** Centraliza el contrato de autenticación con cookies de refresh HttpOnly. */
export function registerUser(input: RegisterInput): Promise<AuthUser> {
  return apiRequest('/api/v1/auth/register', {
    method: 'POST',
    auth: 'none',
    body: JSON.stringify(input),
  })
}

/** Inicia sesión y devuelve el JWT de acceso sin persistirlo en el navegador. */
export function loginUser(input: LoginInput): Promise<LoginResponse> {
  return apiRequest('/api/v1/auth/login', {
    method: 'POST',
    auth: 'none',
    body: JSON.stringify(input),
  })
}

/** Revoca la sesión actual mediante la cookie protegida por el backend. */
export function logoutUser(): Promise<void> {
  return apiRequest('/api/v1/auth/logout', {
    method: 'POST',
    auth: 'none',
  })
}

/** Recupera el perfil del claim validado por el gateway. */
export function fetchCurrentUser(): Promise<AuthUser> {
  return apiRequest('/api/v1/users/me', { auth: 'required' })
}
