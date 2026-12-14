import { afterEach, describe, expect, it, vi } from 'vitest'
import { apiRequest } from './http'
import { clearAccessToken, setAccessToken } from './sessionToken'

describe('apiRequest', () => {
  afterEach(() => {
    clearAccessToken()
    vi.unstubAllGlobals()
  })

  it('renueva una sesión una vez y conserva la clave al reintentar un checkout', async () => {
    const requests: Array<{ url: string; init?: RequestInit }> = []
    let orderAttempts = 0
    const fetchMock = vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
      const url = String(input)
      requests.push({ url, init })
      if (url.endsWith('/api/v1/auth/refresh')) {
        return new Response(JSON.stringify({ accessToken: 'fresh-token' }), {
          status: 200,
          headers: { 'Content-Type': 'application/json' },
        })
      }
      orderAttempts += 1
      if (orderAttempts === 1) {
        return new Response(JSON.stringify({ error: { message: 'Token expirado.' } }), {
          status: 401,
          headers: { 'Content-Type': 'application/json' },
        })
      }
      return new Response(JSON.stringify({ id: 'order-1' }), {
        status: 201,
        headers: { 'Content-Type': 'application/json' },
      })
    })
    vi.stubGlobal('fetch', fetchMock)
    setAccessToken('expired-token')

    const order = await apiRequest<{ id: string }>('/api/v1/orders', {
      method: 'POST',
      auth: 'required',
      headers: { 'Idempotency-Key': '6b3f6b95-301a-4b24-8ff3-5f6b26955181' },
      body: JSON.stringify({ addressId: 'address-1' }),
    })

    expect(order.id).toBe('order-1')
    const orderRequests = requests.filter((request) => request.url.endsWith('/api/v1/orders'))
    expect(orderRequests).toHaveLength(2)
    for (const request of orderRequests) {
      const headers = new Headers(request.init?.headers)
      expect(headers.get('Idempotency-Key')).toBe('6b3f6b95-301a-4b24-8ff3-5f6b26955181')
      expect(request.init?.credentials).toBe('include')
    }
    expect(new Headers(orderRequests[1].init?.headers).get('Authorization')).toBe('Bearer fresh-token')
  })
})
