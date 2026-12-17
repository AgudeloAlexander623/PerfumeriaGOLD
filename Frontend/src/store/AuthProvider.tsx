import {
  useCallback,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react'
import { fetchCurrentUser, loginUser, logoutUser, registerUser } from '../features/auth/authApi'
import { getHttpErrorMessage, refreshAccessToken, type HttpError } from '../services/http'
import { clearAccessToken, setAccessToken } from '../services/sessionToken'
import type { AuthUser, LoginInput, RegisterInput } from '../types/customer'
import { AuthContext, type AuthStatus } from './AuthContext'

/** Administra el usuario React y mantiene los tokens fuera del almacenamiento persistente. */
export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<AuthUser | null>(null)
  const [status, setStatus] = useState<AuthStatus>('loading')
  const [error, setError] = useState<string | null>(null)

  const retrySession = useCallback(async () => {
    setStatus('loading')
    setError(null)

    try {
      await refreshAccessToken()
      const currentUser = await fetchCurrentUser()
      setUser(currentUser)
      setStatus('authenticated')
    } catch (sessionError) {
      clearAccessToken()
      setUser(null)
      if (isUnauthorized(sessionError)) {
        setStatus('anonymous')
        return
      }
      setStatus('error')
      setError(getHttpErrorMessage(sessionError))
    }
  }, [])

  useEffect(() => {
    let active = true
    void refreshAccessToken()
      .then(fetchCurrentUser)
      .then((currentUser) => {
        if (!active) return
        setUser(currentUser)
        setStatus('authenticated')
      })
      .catch((sessionError: unknown) => {
        if (!active) return
        clearAccessToken()
        setUser(null)
        if (isUnauthorized(sessionError)) {
          setStatus('anonymous')
          return
        }
        setStatus('error')
        setError(getHttpErrorMessage(sessionError))
      })
    const expireSession = () => {
      clearAccessToken()
      setUser(null)
      setStatus('anonymous')
      setError('La sesión expiró. Inicia sesión nuevamente para continuar.')
    }
    window.addEventListener('session-expired', expireSession)
    return () => {
      active = false
      window.removeEventListener('session-expired', expireSession)
    }
  }, [])

  const login = useCallback(async (input: LoginInput) => {
    const result = await loginUser(input)
    setAccessToken(result.accessToken)
    setUser(result.user)
    setStatus('authenticated')
    setError(null)
    return result.user
  }, [])

  const register = useCallback(async (input: RegisterInput) => {
    await registerUser(input)
    try {
      await login({ email: input.email, password: input.password })
    } catch (loginError) {
      throw new Error(
        `La cuenta se creó, pero no se pudo iniciar sesión. ${getHttpErrorMessage(loginError)}`,
        { cause: loginError },
      )
    }
  }, [login])

  const logout = useCallback(async () => {
    try {
      await logoutUser()
    } finally {
      clearAccessToken()
      setUser(null)
      setStatus('anonymous')
    }
  }, [])

  const value = useMemo(
    () => ({ user, status, error, login, register, logout, retrySession }),
    [user, status, error, login, register, logout, retrySession],
  )

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}

function isUnauthorized(error: unknown): error is HttpError {
  return typeof error === 'object' && error !== null && 'status' in error &&
    typeof error.status === 'number' && error.status === 401
}
