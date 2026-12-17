/** Dirección de envío perteneciente al usuario autenticado. */
export interface Address {
  id: string;
  recipientName: string;
  phone: string;
  department: string;
  city: string;
  street: string;
  references: string | null;
  primary: boolean;
  createdAt: string;
}

/** Ítem crudo del carrito; el precio siempre se obtiene de `catalog`. */
export interface CartItemRecord {
  id: string;
  presentationId: string;
  quantity: number;
}

/** Línea del checkout con precios ya validados contra `catalog`. */
export interface OrderLineInput {
  presentationId: string;
  productName: string;
  brandName: string;
  sizeMl: number;
  unitPriceCop: number;
  quantity: number;
}

/** Ítem enriquecido devuelto al cliente. */
export interface CartLine {
  id: string;
  presentationId: string;
  quantity: number;
  productName: string;
  brandName: string;
  sku: string;
  sizeMl: number;
  unitPriceCop: number;
  subtotalCop: number;
  stock: number;
  available: boolean;
}

/** Carrito autenticado con totales calculados en el servidor. */
export interface Cart {
  items: CartLine[];
  subtotalCop: number;
  totalCop: number;
  available: boolean;
}

/**
 * Estados del contrato público de CU-22.
 * `cancelled` solo se muestra: la cancelación queda fuera de esta entrega.
 */
export type OrderStatus =
  | 'paid'
  | 'preparing'
  | 'shipped'
  | 'delivered'
  | 'cancelled';

/** Resumen del historial de pedidos. */
export interface OrderSummary {
  id: string;
  number: string;
  status: OrderStatus;
  totalCop: number;
  itemCount: number;
  createdAt: string;
  customerEmail?: string | null | undefined;
}

/** Copia inmutable de un ítem del pedido. */
export interface OrderItem {
  id: string;
  presentationId: string;
  productName: string;
  brandName: string;
  sizeMl: number;
  unitPriceCop: number;
  quantity: number;
  subtotalCop: number;
}

/** Entrada del historial de estados. */
export interface StatusChange {
  status: OrderStatus;
  createdAt: string;
}

/** Detalle completo de un pedido, con dirección y pago simulado. */
export interface OrderDetail extends OrderSummary {
  items: OrderItem[];
  shipping: {
    recipientName: string;
    phone: string;
    department: string;
    city: string;
    street: string;
    references: string | null;
  };
  subtotalCop: number;
  shippingCop: number;
  payment: { method: string; status: string };
  statusHistory: StatusChange[];
}

/** Entrada de auditoría local de `orders`. */
export interface OrdersAuditEvent {
  id: string;
  actorId: string;
  action: string;
  entity: string;
  entityId: string;
  summary: string;
  createdAt: string;
}

/** Filtros administrativos de pedidos y auditoría. */
export interface OrderFilters {
  page: number;
  pageSize: number;
  status?: OrderStatus | undefined;
  from?: string | undefined;
  to?: string | undefined;
  orderNumber?: string | undefined;
  customerEmail?: string | undefined;
  actor?: string | undefined;
  entity?: string | undefined;
  action?: string | undefined;
}

/** Datos de la acción administrativa que se auditan. */
export interface Actor {
  id: string;
  ip?: string | undefined;
  userAgent?: string | undefined;
  email?: string | undefined;
}

/** Campos escritos por el cliente para una dirección de envío. */
export interface AddressInput {
  recipientName: string;
  phone: string;
  department: string;
  city: string;
  street: string;
  references?: string | undefined;
  primary?: boolean | undefined;
}
