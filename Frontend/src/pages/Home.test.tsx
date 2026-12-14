import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import { MemoryRouter } from 'react-router-dom'
import { fetchProducts } from '../features/catalog'
import { Home } from './Home'

vi.mock('../store', () => ({
  useAuth: () => ({ user: null, status: 'anonymous', logout: vi.fn() }),
  useCart: () => ({ itemCount: 0 }),
}))

vi.mock('../features/catalog', () => ({
  fetchBrands: vi.fn().mockResolvedValue([]),
  fetchCategories: vi.fn().mockResolvedValue([]),
  fetchProducts: vi.fn().mockResolvedValue({
    data: [],
    pagination: { page: 1, pageSize: 9, total: 0, totalPages: 1 },
  }),
}))

describe('Home', () => {
  it('renderiza secciones principales y resuelve el catálogo vacío', async () => {
    render(<MemoryRouter><Home /></MemoryRouter>)
    expect(screen.getByText('Comprar en cuatro pasos')).toBeInTheDocument()
    expect(screen.getByText('Fragancias para elegir')).toBeInTheDocument()
    expect(screen.getByText('Próximamente')).toBeInTheDocument()
    expect(await screen.findByText('No encontramos fragancias con esos filtros.')).toBeInTheDocument()
  })

  it('conecta la búsqueda de navegación con el filtro consultado al Gateway', async () => {
    const { container } = render(<MemoryRouter><Home /></MemoryRouter>)
    fireEvent.click(screen.getByRole('button', { name: 'Buscar fragancias' }))
    fireEvent.change(screen.getByRole('searchbox'), { target: { value: 'alba' } })
    const form = container.querySelector('form')

    if (form) {
      fireEvent.submit(form)
    }

    await waitFor(() => {
      expect(fetchProducts).toHaveBeenLastCalledWith(
        expect.objectContaining({ q: 'alba', page: 1 }),
        expect.any(AbortSignal),
      )
    })
  })
})
