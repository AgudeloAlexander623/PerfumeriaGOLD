import { render, screen } from '@testing-library/react'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import { ProtectedRoute } from './ProtectedRoute'

const authState = vi.hoisted(() => ({
  user: null as { id: string; name: string; email: string; role: 'customer' | 'admin' } | null,
  status: 'anonymous' as 'anonymous' | 'authenticated' | 'loading' | 'error',
  error: null as string | null,
  retrySession: vi.fn(),
}))

vi.mock('../store', () => ({
  useAuth: () => authState,
}))

function renderProtectedRoute() {
  return render(
    <MemoryRouter initialEntries={['/orders']}>
      <Routes>
        <Route element={<ProtectedRoute />}>
          <Route path="/orders" element={<p>Private order history</p>} />
        </Route>
        <Route path="/login" element={<p>Sign-in page</p>} />
      </Routes>
    </MemoryRouter>,
  )
}

describe('ProtectedRoute', () => {
  beforeEach(() => {
    authState.user = null
    authState.status = 'anonymous'
    authState.error = null
  })

  it('redirects an anonymous visitor to sign in', () => {
    renderProtectedRoute()
    expect(screen.getByText('Sign-in page')).toBeInTheDocument()
  })

  it('prevents an administrator from entering customer-only routes', () => {
    authState.status = 'authenticated'
    authState.user = {
      id: 'admin-1',
      name: 'Admin',
      email: 'admin@example.com',
      role: 'admin',
    }

    renderProtectedRoute()
    expect(screen.getByRole('alert')).toHaveTextContent(
      'disponible únicamente para cuentas de cliente',
    )
  })
})
