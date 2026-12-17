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
    pagination: { page: 1, pageSize: 15, total: 0, totalPages: 1 },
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
        expect.objectContaining({ q: 'alba', page: 1, pageSize: 15 }),
        expect.any(AbortSignal),
      )
    })
  })

  it('pagina de a 15 productos y muestra el producto 16 en la página siguiente', async () => {
    const makeProduct = (index: number) => ({
      id: `product-${index}`,
      name: `Perfume ${index}`,
      slug: `perfume-${index}`,
      description: null,
      gender: 'unisex' as const,
      imageUrl: null,
      brand: { id: 'brand-1', name: 'Marca', slug: 'marca' },
      category: { id: 'category-1', name: 'Familia' },
      minPriceCop: 100000,
      stockTotal: 1,
    })
    vi.mocked(fetchProducts).mockImplementation(async (filters) => {
      const page = filters.page ?? 1
      const start = (page - 1) * 15
      const all = Array.from({ length: 16 }, (_, i) => makeProduct(i + 1))
      return {
        data: all.slice(start, start + 15),
        pagination: { page, pageSize: 15, total: 16, totalPages: 2 },
      }
    })

    render(<MemoryRouter><Home /></MemoryRouter>)

    expect(await screen.findByText('Perfume 1')).toBeInTheDocument()
    expect(screen.getByText('Perfume 15')).toBeInTheDocument()
    expect(screen.queryByText('Perfume 16')).not.toBeInTheDocument()

    fireEvent.click(screen.getByRole('button', { name: 'Siguiente' }))

    expect(await screen.findByText('Perfume 16')).toBeInTheDocument()
    expect(screen.queryByText('Perfume 1')).not.toBeInTheDocument()
    expect(fetchProducts).toHaveBeenLastCalledWith(
      expect.objectContaining({ page: 2, pageSize: 15 }),
      expect.any(AbortSignal),
    )
  })
})
