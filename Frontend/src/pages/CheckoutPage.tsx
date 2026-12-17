import { useEffect, useRef, useState, type FormEvent } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { fetchAddresses } from '../features/profile/profileApi'
import { createOrder } from '../features/orders/ordersApi'
import { checkoutIdempotencyKey, clearCheckoutAttempt } from '../features/orders/checkoutAttempt'
import { formatPriceCop } from '../features/catalog/formatPrice'
import { getHttpErrorMessage } from '../services/http'
import { useCart } from '../store'
import type { Address } from '../types/customer'

/** Confirma una compra simulada con dirección propia y clave estable por intento. */
export function CheckoutPage() {
  const { cart, loading: cartLoading, error: cartError, refreshCart } = useCart()
  const navigate = useNavigate()
  const [addressState, setAddressState] = useState<{
    key: number
    addresses: Address[]
    error: string | null
  }>({ key: -1, addresses: [], error: null })
  const [addressRetry, setAddressRetry] = useState(0)
  const [addressId, setAddressId] = useState('')
  const [submitting, setSubmitting] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const checkoutAttempt = useRef<{ signature: string; key: string } | null>(null)
  const inFlight = useRef(false)
  const loadingAddresses = addressState.key !== addressRetry
  const addresses = loadingAddresses ? [] : addressState.addresses
  const addressError = loadingAddresses ? null : addressState.error

  useEffect(() => {
    let active = true
    void fetchAddresses()
      .then((result) => {
        if (!active) return
        setAddressState({ key: addressRetry, addresses: result, error: null })
        setAddressId((current) =>
          result.some((address) => address.id === current)
            ? current
            : result.find((address) => address.primary)?.id ?? result[0]?.id ?? '',
        )
      })
      .catch((requestError: unknown) => {
        if (active) {
          setAddressState({
            key: addressRetry,
            addresses: [],
            error: getHttpErrorMessage(requestError),
          })
        }
      })
    return () => {
      active = false
    }
  }, [addressRetry])

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!addressId || !cart?.items.length || !cart.available || inFlight.current) return

    const signature = JSON.stringify({
      addressId,
      items: cart.items.map(({ presentationId, quantity }) => ({ presentationId, quantity })),
    })
    if (checkoutAttempt.current?.signature !== signature) {
      try {
        checkoutAttempt.current = {
          signature,
          key: checkoutIdempotencyKey(signature),
        }
      } catch (requestError) {
        setError(getHttpErrorMessage(requestError))
        return
      }
    }

    inFlight.current = true
    setSubmitting(true)
    setError(null)
    try {
      const order = await createOrder(addressId, checkoutAttempt.current.key)
      clearCheckoutAttempt()
      checkoutAttempt.current = null
      void refreshCart()
      navigate(`/orders/${order.id}`, { replace: true })
    } catch (requestError) {
      setError(getHttpErrorMessage(requestError))
    } finally {
      inFlight.current = false
      setSubmitting(false)
    }
  }

  const selectedAddress = addresses.find((address) => address.id === addressId)

  return (
    <section className="mx-auto max-w-5xl px-6 py-10">
      <p className="font-label text-xs uppercase tracking-widest text-primary">Compra simulada</p>
      <h1 className="mb-6 font-headline text-3xl font-bold">Confirmar pedido</h1>
      {(error || cartError || addressError) && (
        <div className="mb-5 rounded border border-error p-4 text-sm" role="alert">
          {error ?? cartError ?? addressError}
          {error && <p className="mt-1">Si el error fue de conexión, vuelve a intentar sin cambiar dirección ni carrito.</p>}
          {addressError && (
            <button type="button" className="mt-2 text-primary underline" onClick={() => setAddressRetry((key) => key + 1)}>
              Reintentar direcciones
            </button>
          )}
        </div>
      )}
      {cartLoading || loadingAddresses ? (
        <p role="status">Cargando datos de compra…</p>
      ) : !cart?.items.length ? (
        <div className="rounded border border-outline-variant p-6">
          <p>Tu carrito está vacío.</p>
          <Link className="mt-2 inline-block text-primary underline" to="/cart">Volver al carrito</Link>
        </div>
      ) : addresses.length === 0 ? (
        <div className="rounded border border-outline-variant p-6">
          <p>Necesitas una dirección de envío para continuar.</p>
          <Link className="mt-2 inline-block text-primary underline" to="/account/addresses">
            Agregar dirección
          </Link>
        </div>
      ) : (
        <form onSubmit={handleSubmit} className="grid gap-6 lg:grid-cols-[1fr_20rem]">
          <div className="rounded border border-outline-variant bg-surface-container-low p-5">
            <h2 className="mb-4 font-headline text-xl font-bold">Dirección de envío</h2>
            <label className="flex flex-col gap-2 text-sm">
              Selecciona una dirección
              <select
                required
                value={addressId}
                onChange={(event) => {
                  setAddressId(event.target.value)
                  checkoutAttempt.current = null
                }}
                className="rounded border border-outline-variant bg-surface-container-lowest px-3 py-2"
              >
                {addresses.map((address) => (
                  <option key={address.id} value={address.id}>
                    {address.recipientName} — {address.city}{address.primary ? ' (Principal)' : ''}
                  </option>
                ))}
              </select>
            </label>
            {selectedAddress && (
              <address className="mt-4 not-italic text-sm text-on-surface-variant">
                {selectedAddress.recipientName}<br />
                {selectedAddress.street}, {selectedAddress.city}, {selectedAddress.department}<br />
                {selectedAddress.phone}
              </address>
            )}
            <Link to="/account/addresses" className="mt-4 inline-block text-sm text-primary underline">
              Administrar direcciones
            </Link>
          </div>

          <aside className="h-fit rounded border border-outline-variant bg-surface-container-low p-5">
            <h2 className="mb-4 font-headline text-xl font-bold">Resumen del pedido</h2>
            <ul className="mb-4 flex flex-col gap-3">
              {cart.items.map((item) => (
                <li key={item.id} className="flex justify-between gap-3 text-sm">
                  <span>{item.productName} × {item.quantity}</span>
                  <span>{formatPriceCop(item.subtotalCop)}</span>
                </li>
              ))}
            </ul>
            <p className="flex justify-between border-t border-outline-variant pt-3 font-semibold">
              <span>Total</span><span>{formatPriceCop(cart.totalCop)}</span>
            </p>
            <p className="my-3 text-xs text-on-surface-variant">
              No se realizará ningún cobro. El backend vuelve a validar precios y existencias.
            </p>
            {!cart.available && (
              <p className="mb-3 text-sm text-error" role="alert">
                Ajusta los artículos sin disponibilidad en el carrito antes de continuar.
              </p>
            )}
            <button
              type="submit"
              disabled={submitting || !cart.available}
              className="w-full rounded bg-primary px-4 py-2 text-sm text-on-primary disabled:cursor-not-allowed disabled:opacity-50"
            >
              {submitting ? 'Procesando…' : 'Confirmar compra simulada'}
            </button>
          </aside>
        </form>
      )}
    </section>
  )
}
