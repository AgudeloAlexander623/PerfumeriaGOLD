import { createContext } from 'react'
import type { Cart, GuestCartItem } from '../types/customer'

export interface CartContextValue {
  cart: Cart | null
  guestItems: GuestCartItem[]
  itemCount: number
  loading: boolean
  error: string | null
  addItem: (productId: string, presentationId: string, quantity?: number) => Promise<void>
  changeQuantity: (itemId: string, presentationId: string, quantity: number) => Promise<void>
  removeItem: (itemId: string, presentationId: string) => Promise<void>
  refreshCart: () => Promise<void>
  retryMerge: () => void
}

export const CartContext = createContext<CartContextValue | null>(null)
