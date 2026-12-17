import { afterEach, describe, expect, it, vi } from 'vitest'
import {
  createAdminProduct,
  deleteAdminProduct,
  fetchAdminAudit,
  fetchAdminProducts,
  updateAdminProduct,
} from './adminApi'

describe('adminApi', () => {
  afterEach(() => {
    vi.unstubAllGlobals()
  })

  it('lista productos administrativos con búsqueda y paginación', async () => {
    const fetchMock = vi.fn().mockResolvedValue(
      new Response(JSON.stringify({
        data: [],
        pagination: { page: 2, pageSize: 10, total: 0, totalPages: 1 },
      }), { status: 200 }),
    )
    vi.stubGlobal('fetch', fetchMock)

    await fetchAdminProducts({ page: 2, pageSize: 10, q: 'noir' })

    const requestUrl = new URL(String(fetchMock.mock.calls[0][0]))
    expect(requestUrl.pathname).toBe('/api/v1/admin/products')
    expect(requestUrl.searchParams.get('page')).toBe('2')
    expect(requestUrl.searchParams.get('pageSize')).toBe('10')
    expect(requestUrl.searchParams.get('q')).toBe('noir')
  })

  it('envía la imagen data URL al crear un producto con sus presentaciones', async () => {
    const fetchMock = vi.fn().mockResolvedValue(
      new Response(JSON.stringify({ id: 'product-1' }), { status: 201 }),
    )
    vi.stubGlobal('fetch', fetchMock)

    const imageUrl = 'data:image/png;base64,iVBORw0KGgo='
    await createAdminProduct({
      name: 'Noir Absolu',
      slug: 'noir-absolu',
      gender: 'unisex',
      imageUrl,
      brandId: '33333333-3333-4333-8333-333333333333',
      categoryId: '44444444-4444-4444-8444-444444444444',
      presentations: [
        { sku: 'PG-NOIR-30', sizeMl: 30, priceCop: 95000, stock: 4 },
        { sku: 'PG-NOIR-50', sizeMl: 50, priceCop: 145000, stock: 3 },
        { sku: 'PG-NOIR-100', sizeMl: 100, priceCop: 250000, stock: 2 },
      ],
    })

    const [url, init] = fetchMock.mock.calls[0] as [string, RequestInit]
    expect(new URL(String(url)).pathname).toBe('/api/v1/admin/products')
    expect(init.method).toBe('POST')
    expect(JSON.parse(String(init.body))).toMatchObject({
      name: 'Noir Absolu',
      imageUrl,
      presentations: expect.arrayContaining([
        expect.objectContaining({ sizeMl: 30 }),
        expect.objectContaining({ sizeMl: 50 }),
        expect.objectContaining({ sizeMl: 100 }),
      ]),
    })
  })

  it('actualiza y desactiva productos mediante PATCH y DELETE', async () => {
    const fetchMock = vi.fn()
      .mockResolvedValueOnce(new Response(JSON.stringify({ id: 'product-1', active: false }), { status: 200 }))
      .mockResolvedValueOnce(new Response(null, { status: 204 }))
    vi.stubGlobal('fetch', fetchMock)

    await updateAdminProduct('product-1', { active: false })
    await deleteAdminProduct('product-1')

    const [patchUrl, patchInit] = fetchMock.mock.calls[0] as [string, RequestInit]
    expect(new URL(String(patchUrl)).pathname).toBe('/api/v1/admin/products/product-1')
    expect(patchInit.method).toBe('PATCH')
    expect(JSON.parse(String(patchInit.body))).toEqual({ active: false })

    const [deleteUrl, deleteInit] = fetchMock.mock.calls[1] as [string, RequestInit]
    expect(new URL(String(deleteUrl)).pathname).toBe('/api/v1/admin/products/product-1')
    expect(deleteInit.method).toBe('DELETE')
  })

  it('consulta logs de auditoría filtrando por entidad y acción', async () => {
    const fetchMock = vi.fn().mockResolvedValue(
      new Response(JSON.stringify({
        data: [],
        pagination: { page: 1, pageSize: 20, total: 0, totalPages: 1 },
      }), { status: 200 }),
    )
    vi.stubGlobal('fetch', fetchMock)

    await fetchAdminAudit({ page: 1, pageSize: 20, entity: 'product', action: 'PRODUCT_CREATED' })

    const requestUrl = new URL(String(fetchMock.mock.calls[0][0]))
    expect(requestUrl.pathname).toBe('/api/v1/admin/audit')
    expect(requestUrl.searchParams.get('entity')).toBe('product')
    expect(requestUrl.searchParams.get('action')).toBe('PRODUCT_CREATED')
  })
})
