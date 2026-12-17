import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { AdminLoginPage } from './AdminLoginPage'

const auth = vi.hoisted(() => ({
  login: vi.fn(),
  logout: vi.fn(),
  state: {
    status: 'anonymous',
    user: null as { id: string; name: string; email: string; role: string } | null,
  },
}))

vi.mock('../store', () => ({
  useAuth: () => ({
    login: auth.login,
    logout: auth.logout,
    status: auth.state.status,
    user: auth.state.user,
    error: null,
    retrySession: vi.fn(),
  }),
}))

function renderAdminLogin() {
  return render(
    <MemoryRouter initialEntries={['/admin/login']}>
      <Routes>
        <Route path="/admin/login" element={<AdminLoginPage />} />
        <Route path="/admin/productos" element={<p>Panel administrativo</p>} />
      </Routes>
    </MemoryRouter>,
  )
}

function fillCredentials() {
  fireEvent.change(screen.getByLabelText('Correo electrónico'), {
    target: { value: 'admin@perfumesgold.test' },
  })
  fireEvent.change(screen.getByLabelText('Contraseña'), {
    target: { value: 'Frase administrativa larga 2026' },
  })
  fireEvent.click(screen.getByRole('button', { name: 'Iniciar sesión' }))
}

describe('AdminLoginPage', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    auth.state.status = 'anonymous'
    auth.state.user = null
    auth.logout.mockResolvedValue(undefined)
  })

  it('rechaza una cuenta sin rol admin, cierra la sesión y muestra el error', async () => {
    auth.login.mockResolvedValue({
      id: 'customer-1',
      name: 'Cliente',
      email: 'customer@example.com',
      role: 'customer',
    })

    renderAdminLogin()
    fillCredentials()

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Esta cuenta no tiene permisos de administrador.',
    )
    await waitFor(() => expect(auth.logout).toHaveBeenCalledOnce())
    expect(screen.queryByText('Panel administrativo')).not.toBeInTheDocument()
  })

  it('ingresa al panel cuando la cuenta tiene rol admin', async () => {
    auth.login.mockResolvedValue({
      id: 'admin-1',
      name: 'Administrador',
      email: 'admin@perfumesgold.test',
      role: 'admin',
    })

    renderAdminLogin()
    fillCredentials()

    expect(await screen.findByText('Panel administrativo')).toBeInTheDocument()
    expect(auth.logout).not.toHaveBeenCalled()
  })
})
