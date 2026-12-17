import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import { MemoryRouter } from 'react-router-dom'
import { fetchProducts } from '../features/catalog'
import type { ProductSummary } from '../types/catalog'
import { Home } from './Home'

vi.mock('../store', () => ({
  useAuth: () => ({ user: null, status: 'anonymous', logout: vi.fn() }),
  useCart: () => ({ itemCount: 0 }),
  useFavorites: () => ({ isFavorite: () => false, toggleFavorite: vi.fn(), count: 0 }),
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

  it('avanza a la siguiente página sin volver a la página 1', async () => {
    const product: ProductSummary = {
      id: 'product-1',
      name: 'Alba Dorada',
      slug: 'alba-dorada',
      description: 'Fragancia fresca.',
      gender: 'unisex',
      imageUrl: null,
      brand: { id: 'brand-1', name: 'Casa Nebula', slug: 'casa-nebula' },
      category: { id: 'category-1', name: 'Citrica' },
      minPriceCop: 95000,
      stockTotal: 60,
    }
    vi.mocked(fetchProducts)
      .mockResolvedValueOnce({
        data: [product],
        pagination: { page: 1, pageSize: 9, total: 10, totalPages: 2 },
      })
      .mockResolvedValueOnce({
        data: [{ ...product, id: 'product-2', name: 'Brisa Marina', slug: 'brisa-marina' }],
        pagination: { page: 2, pageSize: 9, total: 10, totalPages: 2 },
      })

    render(<MemoryRouter><Home /></MemoryRouter>)
    expect(await screen.findByText('Alba Dorada')).toBeInTheDocument()

    fireEvent.click(screen.getByRole('button', { name: 'Siguiente' }))

    await waitFor(() => {
      expect(fetchProducts).toHaveBeenLastCalledWith(
        expect.objectContaining({ page: 2 }),
        expect.any(AbortSignal),
      )
    })
    expect(await screen.findByText('Brisa Marina')).toBeInTheDocument()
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
