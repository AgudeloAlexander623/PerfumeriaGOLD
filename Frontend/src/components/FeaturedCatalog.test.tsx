import { render, screen } from '@testing-library/react'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { listProducts } from '../features/catalog'
import { FeaturedCatalog } from './FeaturedCatalog'

vi.mock('../features/catalog', () => ({
  listProducts: vi.fn(),
}))

const product = {
  id: 'product-1',
  name: 'Sauvage Elixir',
  slug: 'sauvage-elixir',
  description: null,
  gender: 'male' as const,
  imageUrl: null,
  brand: { id: 'brand-1', name: 'DIOR', slug: 'dior' },
  category: { id: 'category-1', name: 'Amaderada' },
  minPriceCop: 420000,
  stockTotal: 4,
}

describe('FeaturedCatalog', () => {
  beforeEach(() => {
    vi.mocked(listProducts).mockReset()
  })

  it('muestra productos recibidos del catálogo', async () => {
    vi.mocked(listProducts).mockResolvedValue({
      data: [product],
      pagination: { page: 1, pageSize: 6, total: 1, totalPages: 1 },
    })

    render(<FeaturedCatalog searchTerm="" />)

    expect(screen.getByText('Fragancias para elegir')).toBeInTheDocument()
    expect(await screen.findByText('Sauvage Elixir')).toBeInTheDocument()
    expect(screen.getByText('DIOR')).toBeInTheDocument()
    expect(screen.getByText('Amaderada')).toBeInTheDocument()
    expect(listProducts).toHaveBeenCalledWith('', expect.any(AbortSignal))
  })

  it('expone el error del gateway', async () => {
    vi.mocked(listProducts).mockRejectedValue(new Error('Servicio no disponible'))

    render(<FeaturedCatalog searchTerm="" />)

    expect(await screen.findByRole('alert')).toHaveTextContent('Servicio no disponible')
  })

  it('muestra un estado vacío cuando no hay coincidencias', async () => {
    vi.mocked(listProducts).mockResolvedValue({
      data: [],
      pagination: { page: 1, pageSize: 6, total: 0, totalPages: 0 },
    })

    render(<FeaturedCatalog searchTerm="inexistente" />)

    expect(await screen.findByText('No encontramos fragancias con esa búsqueda.')).toBeInTheDocument()
  })
})
