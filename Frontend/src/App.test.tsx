import { render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import App from './App'

vi.mock('./features/catalog', () => ({
  fetchBrands: vi.fn().mockResolvedValue([]),
  fetchCategories: vi.fn().mockResolvedValue([]),
  fetchProducts: vi.fn().mockResolvedValue({
    data: [],
    pagination: { page: 1, pageSize: 9, total: 0, totalPages: 1 },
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

  afterEach(() => {
    vi.unstubAllGlobals()
  })
})
