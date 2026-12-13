import { afterEach, describe, expect, it, vi } from 'vitest'
import { apiGet } from './http'

describe('apiGet', () => {
  afterEach(() => vi.unstubAllGlobals())

  it('usa el mensaje de error del contrato de API', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue(
        new Response(
          JSON.stringify({ error: { code: 'UNAVAILABLE', message: 'Catálogo no disponible.' } }),
          { status: 503, statusText: 'Service Unavailable' },
        ),
      ),
    )

    await expect(apiGet('/api/v1/products')).rejects.toMatchObject({
      status: 503,
      message: 'Catálogo no disponible.',
    })
  })
})
