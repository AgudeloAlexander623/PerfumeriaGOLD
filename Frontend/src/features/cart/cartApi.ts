import { apiRequest } from '../../services/http'
import type { Cart, GuestCartItem } from '../../types/customer'

/** Obtiene el carrito autenticado con precio y disponibilidad del servidor. */
export function fetchCart(): Promise<Cart> {
  return apiRequest('/api/v1/cart', { auth: 'required' })
}

/** Agrega una presentación; el backend valida el stock vigente. */
export function addCartItem(presentationId: string, quantity: number): Promise<Cart> {
  return apiRequest('/api/v1/cart/items', {
    method: 'POST',
    auth: 'required',
    body: JSON.stringify({ presentationId, quantity }),
  })
}

/** Actualiza cantidad o elimina la línea cuando recibe cero. */
export function updateCartItem(itemId: string, quantity: number): Promise<Cart> {
  return apiRequest(`/api/v1/cart/items/${encodeURIComponent(itemId)}`, {
    method: 'PATCH',
    auth: 'required',
    body: JSON.stringify({ quantity }),
  })
}

/** Elimina una línea propia y deja que el estado compartido recargue el carrito. */
export function deleteCartItem(itemId: string): Promise<void> {
  return apiRequest(`/api/v1/cart/items/${encodeURIComponent(itemId)}`, {
    method: 'DELETE',
    auth: 'required',
  })
}

/** Fusiona únicamente IDs y cantidades con una clave estable para reintentos. */
export function mergeGuestCart(
  items: GuestCartItem[],
  idempotencyKey: string,
): Promise<Cart> {
  return apiRequest('/api/v1/cart/merge', {
    method: 'POST',
    auth: 'required',
    headers: { 'Idempotency-Key': idempotencyKey },
    body: JSON.stringify({
      items: items.map(({ presentationId, quantity }) => ({ presentationId, quantity })),
    }),
  })
}
