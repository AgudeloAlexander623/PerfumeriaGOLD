import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type Dispatch,
  type MutableRefObject,
  type ReactNode,
  type SetStateAction,
} from 'react'
import { getHttpErrorMessage } from '../services/http'
import type { Cart, GuestCartItem } from '../types/customer'
import { useAuth } from './useAuth'
import { CartContext } from './CartContext'
import {
  addCartItem as addServerCartItem,
  deleteCartItem,
  fetchCart,
  mergeGuestCart,
  updateCartItem,
} from '../features/cart/cartApi'

const GUEST_CART_KEY = 'pg_guest_cart'
const MERGE_ATTEMPT_KEY = 'pg_guest_cart_merge'
const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i

interface GuestCartState {
  items: GuestCartItem[]
  storageError: string | null
}

interface CartLoadState {
  key: string
  cart: Cart | null
  error: string | null
}

/** Sincroniza el carrito de cuenta y conserva solo referencias seguras para invitados. */
export function CartProvider({ children }: { children: ReactNode }) {
  const { user, status: authStatus } = useAuth()
  const [guestState, setGuestState] = useState<GuestCartState>(readGuestCart)
  const [loadState, setLoadState] = useState<CartLoadState>({
    key: '',
    cart: null,
    error: null,
  })
  const [refreshing, setRefreshing] = useState(false)
  const [retryVersion, setRetryVersion] = useState(0)
  const taskRef = useRef<{ key: string; promise: Promise<Cart> } | null>(null)
  const mergeKeyRef = useRef<{ signature: string; key: string } | null>(null)
  const cartRevisionRef = useRef(0)
  const guestItems = guestState.items
  const taskKey = user && authStatus === 'authenticated'
    ? cartTaskKey(user.id, guestItems, retryVersion)
    : null
  const cart = taskKey && loadState.key === taskKey ? loadState.cart : null
  const syncError = taskKey && loadState.key === taskKey ? loadState.error : null
  const loading = Boolean(taskKey && loadState.key !== taskKey) || refreshing
  const error = syncError ?? guestState.storageError

  useEffect(() => {
    if (!taskKey || !user) {
      taskRef.current = null
      return
    }

    const requestKey = taskKey
    const guestSnapshot = guestItems
    const requestRevision = cartRevisionRef.current
    let task = taskRef.current
    if (!task || task.key !== requestKey) {
      const promise = guestSnapshot.length > 0
        ? Promise.resolve().then(() =>
          mergeGuestCart(guestSnapshot, idempotencyKeyFor(guestSnapshot, mergeKeyRef)))
        : fetchCart()
      task = { key: requestKey, promise }
      taskRef.current = task
    }

    let active = true
    void task.promise
      .then((result) => {
        if (!active || cartRevisionRef.current !== requestRevision) return
        setLoadState({ key: requestKey, cart: result, error: null })
        if (guestSnapshot.length > 0) {
          persistGuestCart([], setGuestState, mergeKeyRef)
        }
      })
      .catch((syncError: unknown) => {
        if (!active || cartRevisionRef.current !== requestRevision) return
        taskRef.current = null
        setLoadState({
          key: requestKey,
          cart: null,
          error: getHttpErrorMessage(syncError),
        })
      })

    return () => {
      active = false
    }
  }, [taskKey, user, guestItems])

  const refreshCart = useCallback(async () => {
    if (!user || authStatus !== 'authenticated') return
    const requestKey = cartTaskKey(user.id, guestItems, retryVersion)
    setRefreshing(true)
    try {
      const currentCart = await fetchCart()
      cartRevisionRef.current += 1
      setLoadState({ key: requestKey, cart: currentCart, error: null })
    } catch (requestError) {
      setLoadState({
        key: requestKey,
        cart: null,
        error: getHttpErrorMessage(requestError),
      })
    } finally {
      setRefreshing(false)
    }
  }, [user, authStatus, guestItems, retryVersion])

  const addItem = useCallback(async (
    productId: string,
    presentationId: string,
    quantity = 1,
  ) => {
    if (!Number.isInteger(quantity) || quantity < 1 || quantity > 100) {
      throw new Error('La cantidad debe estar entre 1 y 100 unidades.')
    }
    if (user && authStatus === 'authenticated') {
      const updatedCart = await addServerCartItem(presentationId, quantity)
      cartRevisionRef.current += 1
      setLoadState({
        key: cartTaskKey(user.id, guestItems, retryVersion),
        cart: updatedCart,
        error: null,
      })
      if (guestItems.length > 0) setRetryVersion((version) => version + 1)
      return
    }

    const existing = guestItems.find((item) => item.presentationId === presentationId)
    const nextQuantity = (existing?.quantity ?? 0) + quantity
    if (nextQuantity > 100) {
      throw new Error('El carrito admite hasta 100 unidades por presentación.')
    }
    const nextItems = existing
      ? guestItems.map((item) => item.presentationId === presentationId
        ? { ...item, quantity: nextQuantity }
        : item)
      : [...guestItems, { productId, presentationId, quantity }]
    persistGuestCart(nextItems, setGuestState, mergeKeyRef)
  }, [user, authStatus, guestItems, retryVersion])

  const changeQuantity = useCallback(async (
    itemId: string,
    presentationId: string,
    quantity: number,
  ) => {
    if (!Number.isInteger(quantity) || quantity < 0 || quantity > 100) {
      throw new Error('La cantidad debe estar entre 0 y 100 unidades.')
    }
    if (user && authStatus === 'authenticated') {
      const updatedCart = await updateCartItem(itemId, quantity)
      cartRevisionRef.current += 1
      setLoadState({
        key: cartTaskKey(user.id, guestItems, retryVersion),
        cart: updatedCart,
        error: null,
      })
      if (guestItems.length > 0) setRetryVersion((version) => version + 1)
      return
    }
    const nextItems = quantity === 0
      ? guestItems.filter((item) => item.presentationId !== presentationId)
      : guestItems.map((item) => item.presentationId === presentationId
        ? { ...item, quantity }
        : item)
    persistGuestCart(nextItems, setGuestState, mergeKeyRef)
  }, [user, authStatus, guestItems, retryVersion])

  const removeItem = useCallback(async (itemId: string, presentationId: string) => {
    if (user && authStatus === 'authenticated') {
      await deleteCartItem(itemId)
      cartRevisionRef.current += 1
      await refreshCart()
      if (guestItems.length > 0) setRetryVersion((version) => version + 1)
      return
    }
    persistGuestCart(
      guestItems.filter((item) => item.presentationId !== presentationId),
      setGuestState,
      mergeKeyRef,
    )
  }, [user, authStatus, guestItems, refreshCart])

  const retryMerge = useCallback(() => {
    taskRef.current = null
    setRetryVersion((version) => version + 1)
  }, [])

  const guestCount = guestItems.reduce((total, item) => total + item.quantity, 0)
  const itemCount = user && cart
    ? cart.items.reduce((total, item) => total + item.quantity, 0)
    : guestCount

  const value = useMemo(() => ({
    cart,
    guestItems,
    itemCount,
    loading,
    error,
    addItem,
    changeQuantity,
    removeItem,
    refreshCart,
    retryMerge,
  }), [
    cart, guestItems, itemCount, loading, error,
    addItem, changeQuantity, removeItem, refreshCart, retryMerge,
  ])

  return <CartContext.Provider value={value}>{children}</CartContext.Provider>
}

function cartTaskKey(userId: string, items: GuestCartItem[], retryVersion: number): string {
  return `${userId}:${JSON.stringify(items)}:${retryVersion}`
}

function readGuestCart(): GuestCartState {
  try {
    const stored = localStorage.getItem(GUEST_CART_KEY)
    if (!stored) return { items: [], storageError: null }
    const parsed: unknown = JSON.parse(stored)
    if (!Array.isArray(parsed) || !parsed.every(isGuestCartItem)) {
      return {
        items: [],
        storageError: 'El carrito guardado tiene un formato inválido; agrega los productos otra vez.',
      }
    }
    return { items: parsed, storageError: null }
  } catch {
    return {
      items: [],
      storageError: 'No se pudo leer el carrito guardado en este navegador.',
    }
  }
}

function isGuestCartItem(value: unknown): value is GuestCartItem {
  if (typeof value !== 'object' || value === null) return false
  const item = value as Partial<GuestCartItem>
  return typeof item.productId === 'string' &&
    typeof item.presentationId === 'string' &&
    Number.isInteger(item.quantity) &&
    Number(item.quantity) > 0 &&
    Number(item.quantity) <= 100
}

function persistGuestCart(
  items: GuestCartItem[],
  updateState: Dispatch<SetStateAction<GuestCartState>>,
  mergeKeyRef: MutableRefObject<{ signature: string; key: string } | null>,
): void {
  let storageError: string | null = null
  try {
    localStorage.setItem(GUEST_CART_KEY, JSON.stringify(items))
    localStorage.removeItem(MERGE_ATTEMPT_KEY)
    mergeKeyRef.current = null
  } catch {
    storageError = 'No se pudo guardar el carrito en este navegador.'
  }
  updateState({ items, storageError })
}

function idempotencyKeyFor(
  items: GuestCartItem[],
  mergeKeyRef: MutableRefObject<{ signature: string; key: string } | null>,
): string {
  const signature = JSON.stringify(items)
  if (mergeKeyRef.current?.signature === signature) return mergeKeyRef.current.key

  try {
    const stored = localStorage.getItem(MERGE_ATTEMPT_KEY)
    if (stored) {
      const attempt = JSON.parse(stored) as { signature?: unknown; key?: unknown }
      if (attempt.signature === signature && typeof attempt.key === 'string' &&
        UUID_PATTERN.test(attempt.key)) {
        mergeKeyRef.current = { signature, key: attempt.key }
        return attempt.key
      }
    }
    const key = crypto.randomUUID()
    localStorage.setItem(MERGE_ATTEMPT_KEY, JSON.stringify({ signature, key }))
    mergeKeyRef.current = { signature, key }
    return key
  } catch {
    throw new Error('No se pudo guardar la clave segura para fusionar el carrito; inténtalo de nuevo.')
  }
}
