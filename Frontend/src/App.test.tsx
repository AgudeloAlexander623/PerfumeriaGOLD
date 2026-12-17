import { fireEvent, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import App from './App'

vi.mock('./features/catalog', () => ({
  fetchBrands: vi.fn().mockResolvedValue([]),
  fetchCategories: vi.fn().mockResolvedValue([]),
  fetchProducts: vi.fn().mockResolvedValue({
    data: [],
    pagination: { page: 1, pageSize: 15, total: 0, totalPages: 1 },
  }),
}))

describe('App', () => {
  it('renderiza la home conectada al estado del catálogo', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(
      new Response(JSON.stringify({ error: { message: 'No hay sesión activa.' } }), {
        status: 401,
        headers: { 'Content-Type': 'application/json' },
      }),
    ))
    render(<App />)
    expect(screen.getByRole('heading', { name: /Explora, elige y compra tu/i })).toBeInTheDocument()
    expect(screen.getAllByText('PERFUMERÍA GOLD').length).toBeGreaterThan(0)
    expect(await screen.findByText('No encontramos fragancias con esos filtros.')).toBeInTheDocument()
  })

  it('navega desde crear cuenta y carrito hasta sus pantallas reales', async () => {
    localStorage.clear()
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(
      new Response(JSON.stringify({ error: { message: 'No hay sesión activa.' } }), {
        status: 401,
        headers: { 'Content-Type': 'application/json' },
      }),
    ))
    render(<App />)

    fireEvent.click(screen.getByRole('link', { name: 'CREAR CUENTA' }))
    expect(await screen.findByRole('heading', { name: 'Crear cuenta' })).toBeInTheDocument()

    fireEvent.click(screen.getByRole('link', { name: 'Carrito de compras (0 artículos)' }))
    expect(await screen.findByRole('heading', { name: 'Carrito' })).toBeInTheDocument()
  })

  afterEach(() => {
    vi.unstubAllGlobals()
  })
})
