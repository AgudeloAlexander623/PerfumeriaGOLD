import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { CartProvider } from './CartProvider'
import { useCart } from './useCart'

const authState = vi.hoisted(() => ({
  user: null as { id: string; name: string; email: string; role: 'customer' } | null,
  status: 'anonymous' as 'anonymous' | 'authenticated',
}))

vi.mock('./useAuth', () => ({
  useAuth: () => authState,
}))

vi.mock('../features/cart/cartApi', () => ({
  addCartItem: vi.fn(),
  deleteCartItem: vi.fn(),
  fetchCart: vi.fn().mockResolvedValue({
    items: [],
    subtotalCop: 0,
    totalCop: 0,
    available: true,
  }),
  mergeGuestCart: vi.fn().mockResolvedValue({
    items: [],
    subtotalCop: 0,
    totalCop: 0,
    available: true,
  }),
  updateCartItem: vi.fn(),
}))

import { mergeGuestCart } from '../features/cart/cartApi'

function CartControls() {
  const { addItem, guestItems, itemCount } = useCart()
  return (
    <>
      <button type="button" onClick={() => void addItem('product-1', 'presentation-1')}>
        Add guest item
      </button>
      <span>{itemCount}</span>
      <output>{guestItems.length}</output>
    </>
  )
}

describe('CartProvider', () => {
  beforeEach(() => {
    localStorage.clear()
    authState.user = null
    authState.status = 'anonymous'
    vi.clearAllMocks()
  })

  it('persists guest IDs and merges once a customer session is available', async () => {
    const view = render(
      <CartProvider>
        <CartControls />
      </CartProvider>,
    )
    fireEvent.click(screen.getByRole('button', { name: 'Add guest item' }))

    expect(JSON.parse(localStorage.getItem('pg_guest_cart') ?? '[]')).toEqual([
      { productId: 'product-1', presentationId: 'presentation-1', quantity: 1 },
    ])
    expect(localStorage.getItem('pg_access_token')).toBeNull()

    authState.user = {
      id: 'customer-1',
      name: 'Cliente',
      email: 'cliente@example.com',
      role: 'customer',
    }
    authState.status = 'authenticated'
    view.rerender(
      <CartProvider>
        <CartControls />
      </CartProvider>,
    )

    await waitFor(() => expect(mergeGuestCart).toHaveBeenCalledOnce())
    expect(mergeGuestCart).toHaveBeenCalledWith(
      [{ productId: 'product-1', presentationId: 'presentation-1', quantity: 1 }],
      expect.stringMatching(/^[0-9a-f-]{36}$/i),
    )
    await waitFor(() => expect(localStorage.getItem('pg_guest_cart')).toBe('[]'))
  })
})
