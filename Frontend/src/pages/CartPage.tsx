import { useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { fetchProduct } from '../features/catalog/catalogApi'
import { formatPriceCop } from '../features/catalog/formatPrice'
import { getHttpErrorMessage } from '../services/http'
import { useAuth, useCart } from '../store'
import type { ProductDetail } from '../types/catalog'

/** Presenta el carrito del servidor o hidrata los artículos invitados desde catálogo. */
export function CartPage() {
  const { user } = useAuth()
  const {
    cart,
    guestItems,
    loading,
    error,
    changeQuantity,
    removeItem,
    retryMerge,
    refreshCart,
  } = useCart()
  const [productState, setProductState] = useState<{
    key: string
    products: Record<string, ProductDetail | null>
    error: string | null
  }>({ key: '', products: {}, error: null })
  const [retryIndex, setRetryIndex] = useState(0)
  const [actionError, setActionError] = useState<string | null>(null)
  const showGuestCart = !user || (!cart && guestItems.length > 0)
  const guestIds = useMemo(
    () => [...new Set(guestItems.map((item) => item.productId))],
    [guestItems],
  )
  const guestRequestKey = showGuestCart && guestIds.length > 0 ? guestIds.join('|') : ''
  const products = productState.key === guestRequestKey ? productState.products : {}
  const detailError = productState.key === guestRequestKey ? productState.error : null

  useEffect(() => {
    if (!guestRequestKey) return

    let active = true
    void Promise.all(guestIds.map(async (productId) => {
      try {
        return { productId, product: await fetchProduct(productId), error: null }
      } catch (requestError) {
        return { productId, product: null, error: getHttpErrorMessage(requestError) }
      }
    })).then((results) => {
      if (!active) return
      const nextProducts: Record<string, ProductDetail | null> = {}
      const failed = results.find((result) => result.error)
      for (const result of results) {
        nextProducts[result.productId] = result.product
      }
      setProductState({
        key: guestRequestKey,
        products: nextProducts,
        error: failed?.error ?? null,
      })
    })

    return () => {
      active = false
    }
  }, [guestIds, guestRequestKey, retryIndex])

  const rows = user && cart
    ? (cart?.items ?? []).map((item) => ({
      itemId: item.id,
      presentationId: item.presentationId,
      productName: item.productName,
      brandName: item.brandName,
      sizeMl: item.sizeMl,
      quantity: item.quantity,
      unitPriceCop: item.unitPriceCop,
      stock: item.stock,
      available: item.available,
    }))
    : guestItems.map((item) => {
      const product = products[item.productId]
      const presentation = product?.presentations.find(
        (candidate) => candidate.id === item.presentationId,
      )
      return {
        itemId: item.presentationId,
        presentationId: item.presentationId,
        productName: product?.name ?? 'Producto no disponible',
        brandName: product?.brand.name ?? '',
        sizeMl: presentation?.sizeMl ?? 0,
        quantity: item.quantity,
        unitPriceCop: presentation?.priceCop ?? 0,
        stock: presentation?.stock ?? 0,
        available: Boolean(presentation?.active && presentation.stock >= item.quantity),
      }
    })

  const subtotal = user && cart
    ? cart?.subtotalCop ?? 0
    : rows.reduce((total, item) => total + item.unitPriceCop * item.quantity, 0)
  const empty = user && cart ? cart.items.length === 0 : guestItems.length === 0
  const missingCart = Boolean(user && !cart && guestItems.length === 0 && !loading)

  async function runAction(action: () => Promise<void>) {
    setActionError(null)
    try {
      await action()
    } catch (requestError) {
      setActionError(getHttpErrorMessage(requestError))
    }
  }

  return (
    <section className="mx-auto max-w-5xl px-6 py-10">
      <header className="mb-6">
        <p className="font-label text-xs uppercase tracking-widest text-primary">Tu compra</p>
        <h1 className="font-headline text-3xl font-bold text-on-surface">Carrito</h1>
      </header>

      {error && (
        <div className="mb-4 rounded border border-error p-4 text-sm" role="alert">
          <p>{error}</p>
          {user && guestItems.length > 0 && (
            <button type="button" className="mt-2 text-primary underline" onClick={retryMerge}>
              Reintentar sincronización
            </button>
          )}
          {user && guestItems.length === 0 && (
            <button type="button" className="mt-2 text-primary underline" onClick={() => void refreshCart()}>
              Recargar carrito
            </button>
          )}
        </div>
      )}
      {detailError && (
        <div className="mb-4 rounded border border-error p-4 text-sm" role="alert">
          <p>{detailError} Se mostrarán como no disponibles los artículos sin detalle.</p>
          <button type="button" className="mt-2 text-primary underline" onClick={() => setRetryIndex((value) => value + 1)}>
            Reintentar consulta
          </button>
        </div>
      )}
      {actionError && <p className="mb-4 text-sm text-error" role="alert">{actionError}</p>}

      {loading ? (
        <p role="status" className="rounded border border-outline-variant p-6">Cargando carrito…</p>
      ) : missingCart ? (
        <div className="rounded border border-outline-variant p-6" role="alert">
          <p>No se pudo cargar el carrito de tu cuenta.</p>
          <button type="button" className="mt-2 text-primary underline" onClick={() => void refreshCart()}>
            Reintentar
          </button>
        </div>
      ) : empty ? (
        <div className="rounded border border-outline-variant p-8 text-center">
          <p className="mb-4">Tu carrito está vacío.</p>
          <Link className="text-primary underline" to="/">Explorar catálogo</Link>
        </div>
      ) : (
        <div className="grid gap-6 lg:grid-cols-[1fr_18rem]">
          <div className="flex flex-col gap-3">
            {rows.map((item) => (
              <article key={item.presentationId} className="flex flex-wrap items-center justify-between gap-4 rounded border border-outline-variant bg-surface-container-low p-4">
                <div className="min-w-40">
                  <p className="font-semibold">{item.productName}</p>
                  <p className="text-sm text-on-surface-variant">
                    {item.brandName}{item.sizeMl > 0 ? ` · ${item.sizeMl} ml` : ''}
                  </p>
                  <p className="mt-1 text-sm">{formatPriceCop(item.unitPriceCop)} c/u</p>
                  <p className={item.available ? 'text-xs text-on-surface-variant' : 'text-xs font-semibold text-error'}>
                    {item.available ? `${item.stock} disponibles` : 'Sin disponibilidad suficiente'}
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    aria-label={`Disminuir cantidad de ${item.productName}`}
                    disabled={item.quantity <= 1}
                    onClick={() => void runAction(() => changeQuantity(item.itemId, item.presentationId, item.quantity - 1))}
                    className="h-9 w-9 rounded border border-outline-variant disabled:opacity-50"
                  >
                    −
                  </button>
                  <span aria-label="Cantidad" className="min-w-8 text-center">{item.quantity}</span>
                  <button
                    type="button"
                    aria-label={`Aumentar cantidad de ${item.productName}`}
                    disabled={item.quantity >= Math.min(item.stock || 100, 100)}
                    onClick={() => void runAction(() => changeQuantity(item.itemId, item.presentationId, item.quantity + 1))}
                    className="h-9 w-9 rounded border border-outline-variant disabled:opacity-50"
                  >
                    +
                  </button>
                  <button
                    type="button"
                    onClick={() => void runAction(() => removeItem(item.itemId, item.presentationId))}
                    className="ml-2 text-sm text-error underline"
                  >
                    Quitar
                  </button>
                </div>
                <p className="w-full text-right font-semibold">
                  {formatPriceCop(item.unitPriceCop * item.quantity)}
                </p>
              </article>
            ))}
          </div>

          <aside className="h-fit rounded border border-outline-variant bg-surface-container-low p-5">
            <h2 className="mb-4 font-headline text-xl font-bold">Resumen</h2>
            <p className="flex justify-between border-b border-outline-variant pb-3">
              <span>Subtotal</span><strong>{formatPriceCop(subtotal)}</strong>
            </p>
            <p className="my-3 text-xs text-on-surface-variant">
              El precio y la disponibilidad se validan nuevamente al confirmar la compra.
            </p>
            {user && cart?.available ? (
              <Link
                to="/checkout"
                className="mt-2 block rounded bg-primary px-4 py-2 text-center text-sm text-on-primary"
              >
                Continuar al checkout
              </Link>
            ) : user ? (
              <button
                type="button"
                disabled
                className="mt-2 block w-full cursor-not-allowed rounded bg-primary/50 px-4 py-2 text-center text-sm text-on-primary"
              >
                Carrito no disponible para checkout
              </button>
            ) : (
              <Link
                to="/login"
                state={{ from: { pathname: '/checkout' } }}
                className="mt-2 block rounded bg-primary px-4 py-2 text-center text-sm text-on-primary"
              >
                Inicia sesión para comprar
              </Link>
            )}
          </aside>
        </div>
      )}
    </section>
  )
}
