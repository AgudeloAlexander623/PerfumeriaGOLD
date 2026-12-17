import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { AuthProvider } from './AuthProvider'
import { useAuth } from './useAuth'
import { clearAccessToken, getAccessToken } from '../services/sessionToken'

const authApi = vi.hoisted(() => ({
  fetchCurrentUser: vi.fn(),
  loginUser: vi.fn(),
  logoutUser: vi.fn(),
  registerUser: vi.fn(),
  refreshAccessToken: vi.fn(),
}))

vi.mock('../features/auth/authApi', () => ({
  fetchCurrentUser: authApi.fetchCurrentUser,
  loginUser: authApi.loginUser,
  logoutUser: authApi.logoutUser,
  registerUser: authApi.registerUser,
}))

vi.mock('../services/http', () => ({
  getHttpErrorMessage: (error: unknown) =>
    typeof error === 'object' && error !== null && 'message' in error
      ? String(error.message)
      : 'Request failed',
  refreshAccessToken: authApi.refreshAccessToken,
}))

function AuthControls() {
  const { user, status, register, logout } = useAuth()
  return (
    <>
      <p>{status}</p>
      {user && <p>{user.name}</p>}
      <button
        type="button"
        onClick={() => void register({
          name: 'Test Customer',
          email: 'customer@example.com',
          password: 'a-secure-password',
        })}
      >
        Register
      </button>
      <button type="button" onClick={() => void logout()}>Logout</button>
    </>
  )
}

describe('AuthProvider', () => {
  beforeEach(() => {
    clearAccessToken()
    localStorage.clear()
    vi.clearAllMocks()
    authApi.refreshAccessToken.mockRejectedValue({ status: 401 })
    authApi.registerUser.mockResolvedValue({ id: 'customer-1' })
    authApi.loginUser.mockResolvedValue({
      accessToken: 'memory-only-token',
      tokenType: 'Bearer',
      expiresIn: 900,
      user: {
        id: 'customer-1',
        name: 'Test Customer',
        email: 'customer@example.com',
        role: 'customer',
      },
    })
    authApi.logoutUser.mockResolvedValue(undefined)
  })

  it('logs in after registration and clears the in-memory session on logout', async () => {
    render(
      <AuthProvider>
        <AuthControls />
      </AuthProvider>,
    )

    expect(await screen.findByText('anonymous')).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: 'Register' }))
    expect(await screen.findByText('Test Customer')).toBeInTheDocument()
    expect(authApi.registerUser).toHaveBeenCalledOnce()
    expect(authApi.loginUser).toHaveBeenCalledWith({
      email: 'customer@example.com',
      password: 'a-secure-password',
    })
    expect(getAccessToken()).toBe('memory-only-token')
    expect(localStorage.getItem('accessToken')).toBeNull()

    fireEvent.click(screen.getByRole('button', { name: 'Logout' }))
    await waitFor(() => expect(screen.getByText('anonymous')).toBeInTheDocument())
    expect(getAccessToken()).toBeNull()
  })
})
