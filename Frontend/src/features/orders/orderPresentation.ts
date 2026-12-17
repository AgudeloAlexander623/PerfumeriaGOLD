import type { OrderStatus } from '../../types/customer'

/** Traduce los estados públicos del pedido a etiquetas visibles para el cliente. */
export function statusLabel(status: OrderStatus): string {
  const labels: Record<OrderStatus, string> = {
    paid: 'Pagado (simulado)',
    preparing: 'En preparación',
    shipped: 'Enviado',
    delivered: 'Entregado',
    cancelled: 'Cancelado',
  }
  return labels[status]
}
