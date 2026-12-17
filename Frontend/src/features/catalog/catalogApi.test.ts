import { afterEach, describe, expect, it, vi } from 'vitest'
import { fetchProducts } from './catalogApi'

describe('fetchProducts', () => {
  afterEach(() => {
    vi.unstubAllGlobals()
  })

  it('serializa filtros y paginación en la ruta pública del Gateway', async () => {
    const fetchMock = vi.fn().mockResolvedValue(
      new Response(JSON.stringify({
        data: [],
        pagination: { page: 2, pageSize: 15, total: 0, totalPages: 1 },
      }), { status: 200 }),
    )
    vi.stubGlobal('fetch', fetchMock)

    await fetchProducts({
      q: 'alba',
      brandId: 'brand-1',
      categoryId: 'category-1',
      minPrice: 50000,
      maxPrice: 150000,
      sort: 'price_asc',
      page: 2,
      pageSize: 15,
    })

    const requestUrl = new URL(String(fetchMock.mock.calls[0][0]))
    expect(requestUrl.pathname).toBe('/api/v1/products')
    expect(requestUrl.searchParams.get('q')).toBe('alba')
    expect(requestUrl.searchParams.get('brandId')).toBe('brand-1')
    expect(requestUrl.searchParams.get('categoryId')).toBe('category-1')
    expect(requestUrl.searchParams.get('minPrice')).toBe('50000')
    expect(requestUrl.searchParams.get('maxPrice')).toBe('150000')
    expect(requestUrl.searchParams.get('sort')).toBe('price_asc')
    expect(requestUrl.searchParams.get('page')).toBe('2')
    expect(requestUrl.searchParams.get('pageSize')).toBe('15')
  })
})
