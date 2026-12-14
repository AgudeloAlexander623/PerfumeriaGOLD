import { apiRequest } from '../../services/http'
import type { OrderDetail, OrderSummary, Paginated } from '../../types/customer'

/** Consulta el historial propio mediante la paginación pública del servicio. */
export function fetchOrders(page = 1, pageSize = 10): Promise<Paginated<OrderSummary>> {
  const query = new URLSearchParams({ page: String(page), pageSize: String(pageSize) })
  return apiRequest(`/api/v1/orders?${query}`, { auth: 'required' })
}

/** Crea una compra simulada con solo la dirección y clave idempotente. */
export function createOrder(addressId: string, idempotencyKey: string): Promise<OrderDetail> {
  return apiRequest('/api/v1/orders', {
    method: 'POST',
    auth: 'required',
    headers: { 'Idempotency-Key': idempotencyKey },
    body: JSON.stringify({ addressId }),
  })
}

/** Lee el detalle únicamente si el backend confirma que el pedido es propio. */
export function fetchOrder(orderId: string, signal?: AbortSignal): Promise<OrderDetail> {
  return apiRequest(`/api/v1/orders/${encodeURIComponent(orderId)}`, {
    auth: 'required',
    signal,
  })
}
