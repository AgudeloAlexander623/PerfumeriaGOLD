import { fireEvent, render, screen } from '@testing-library/react'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { fetchBrands, fetchCategories, fetchProducts } from '../features/catalog'
import { fetchProduct } from '../features/catalog/catalogApi'
import type {
  Brand,
  Category,
  Paginated,
  ProductDetail,
  ProductSummary,
} from '../types/catalog'
import { FeaturedCatalog } from './FeaturedCatalog'

vi.mock('../features/catalog', () => ({
  fetchBrands: vi.fn(),
  fetchCategories: vi.fn(),
  fetchProducts: vi.fn(),
}))

vi.mock('../features/catalog/catalogApi', () => ({
  fetchProduct: vi.fn(),
}))

vi.mock('../store', () => ({
  useCart: () => ({ addItem: vi.fn() }),
}))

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
  stockTotal: 0,
}

const detail: ProductDetail = {
  ...product,
  presentations: [
    { id: 'presentation-1', sku: 'PP-001-30', sizeMl: 30, priceCop: 95000, stock: 0, active: true },
  ],
}

const paginatedProducts: Paginated<ProductSummary> = {
  data: [product],
  pagination: { page: 1, pageSize: 15, total: 1, totalPages: 1 },
}

const brands: Brand[] = [
  { id: 'brand-1', name: 'Casa Nebula', slug: 'casa-nebula', active: true },
]
const categories: Category[] = [
  { id: 'category-1', name: 'Citrica', slug: 'citrica', active: true },
]

describe('FeaturedCatalog', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    vi.mocked(fetchProducts).mockResolvedValue(paginatedProducts)
    vi.mocked(fetchBrands).mockResolvedValue(brands)
    vi.mocked(fetchCategories).mockResolvedValue(categories)
    vi.mocked(fetchProduct).mockResolvedValue(detail)
  })

  const renderCatalog = (onFilterChange = vi.fn()) => {
    render(
      <FeaturedCatalog
        filters={{ page: 1, pageSize: 15, sort: 'relevance' }}
        onFilterChange={onFilterChange}
      />,
    )
    return onFilterChange
  }

  it('carga catálogo y filtros desde el servicio', async () => {
    renderCatalog()

    expect(await screen.findByText('Alba Dorada')).toBeInTheDocument()
    expect(screen.getByLabelText('Marca')).toHaveValue('')
    expect(screen.getByText(/Desde/)).toBeInTheDocument()
  })

  it('envía los filtros de categoría al endpoint de productos', async () => {
    const onFilterChange = renderCatalog()

    fireEvent.change(await screen.findByLabelText('Familia olfativa'), {
      target: { value: 'category-1' },
    })

    expect(onFilterChange).toHaveBeenCalledWith({ categoryId: 'category-1', page: 1 })
  })

  it('solicita la página siguiente sin reiniciar la paginación', async () => {
    vi.mocked(fetchProducts).mockResolvedValue({
      data: [product],
      pagination: { page: 1, pageSize: 15, total: 16, totalPages: 2 },
    })
    const onFilterChange = renderCatalog()

    fireEvent.click(await screen.findByRole('button', { name: 'Siguiente' }))

    expect(onFilterChange).toHaveBeenCalledWith({ page: 2 })
  })

  it('muestra disponibilidad y deshabilita la compra de una presentación agotada', async () => {
    renderCatalog()

    fireEvent.click(await screen.findByRole('button', { name: 'Ver detalle de Alba Dorada' }))

    expect(await screen.findByRole('dialog')).toBeInTheDocument()
    expect(await screen.findByRole('button', { name: 'Agotado' })).toBeDisabled()
    expect(screen.queryByRole('button', { name: /agregar al carrito/i })).not.toBeInTheDocument()
  })

  it('permite reintentar cuando falla la consulta del catálogo', async () => {
    vi.mocked(fetchProducts)
      .mockRejectedValueOnce({ status: 503, message: 'Servicio no disponible' })
      .mockResolvedValueOnce(paginatedProducts)

    renderCatalog()

    expect(await screen.findByRole('alert')).toHaveTextContent('Servicio no disponible')
    fireEvent.click(screen.getByRole('button', { name: 'Reintentar' }))

    expect(await screen.findByText('Alba Dorada')).toBeInTheDocument()
  })
})
