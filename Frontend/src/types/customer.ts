export type UserRole = 'customer' | 'admin'

export interface AuthUser {
  id: string
  name: string
  email: string
  role: UserRole
  status?: 'active' | 'disabled'
}

export interface RegisterInput {
  name: string
  email: string
  password: string
}

export interface LoginInput {
  email: string
  password: string
}

export interface AddressInput {
  recipientName: string
  phone: string
  department: string
  city: string
  street: string
  references?: string
  primary?: boolean
}

export interface Address extends Omit<AddressInput, 'references'> {
  id: string
  references: string | null
  primary: boolean
  createdAt: string
}

export interface GuestCartItem {
  productId: string
  presentationId: string
  quantity: number
}

export interface CartLine {
  id: string
  presentationId: string
  quantity: number
  productName: string
  brandName: string
  sku: string
  sizeMl: number
  unitPriceCop: number
  subtotalCop: number
  stock: number
  available: boolean
}

export interface Cart {
  items: CartLine[]
  subtotalCop: number
  totalCop: number
  available: boolean
}

export type OrderStatus =
  | 'paid'
  | 'preparing'
  | 'shipped'
  | 'delivered'
  | 'cancelled'

export interface OrderSummary {
  id: string
  number: string
  status: OrderStatus
  totalCop: number
  itemCount: number
  createdAt: string
  customerEmail?: string | null
}

export interface OrderDetail extends OrderSummary {
  items: Array<{
    id: string
    presentationId: string
    productName: string
    brandName: string
    sizeMl: number
    unitPriceCop: number
    quantity: number
    subtotalCop: number
  }>
  shipping: {
    recipientName: string
    phone: string
    department: string
    city: string
    street: string
    references: string | null
  }
  subtotalCop: number
  shippingCop: number
  payment: { method: string; status: string }
  statusHistory: Array<{ status: OrderStatus; createdAt: string }>
}

export interface Paginated<T> {
  data: T[]
  pagination: {
    page: number
    pageSize: number
    total: number
    totalPages: number
  }
}
