import { describe, expect, it, vi } from 'vitest'
import { apiGet } from '../../services/http'
import { listProducts } from './index'

vi.mock('../../services/http', () => ({
  apiGet: vi.fn(),
}))

describe('listProducts', () => {
  it('envía los parámetros de consulta codificados al gateway', async () => {
    vi.mocked(apiGet).mockResolvedValue({
      data: [],
      pagination: { page: 1, pageSize: 6, total: 0, totalPages: 0 },
    })

    const signal = new AbortController().signal
    await listProducts('dior & chanel', signal)

    expect(apiGet).toHaveBeenCalledWith(
      '/api/v1/products?page=1&pageSize=6&sort=relevance&q=dior+%26+chanel',
      { signal },
    )
  })
})
