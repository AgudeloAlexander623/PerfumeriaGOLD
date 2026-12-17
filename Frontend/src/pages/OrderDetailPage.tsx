import { useEffect, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { fetchOrder } from '../features/orders/ordersApi'
import { formatPriceCop } from '../features/catalog/formatPrice'
import { getHttpErrorMessage } from '../services/http'
import type { OrderDetail } from '../types/customer'
import { statusLabel } from '../features/orders/orderPresentation'

/** Presenta el snapshot inmutable de artículos, envío, pago simulado y estados. */
export function OrderDetailPage() {
  const { orderId = '' } = useParams()
  const [requestState, setRequestState] = useState<{
    key: string
    order: OrderDetail | null
    error: string | null
  }>({ key: '', order: null, error: null })
  const [retryIndex, setRetryIndex] = useState(0)
  const requestKey = `${orderId}:${retryIndex}`
  const loading = requestState.key !== requestKey
  const order = loading ? null : requestState.order
  const error = loading ? null : requestState.error

  useEffect(() => {
    const controller = new AbortController()
    void fetchOrder(orderId, controller.signal)
      .then((result) => {
        if (!controller.signal.aborted) {
          setRequestState({ key: requestKey, order: result, error: null })
        }
      })
      .catch((requestError: unknown) => {
        if (!controller.signal.aborted) {
          setRequestState({
            key: requestKey,
            order: null,
            error: getHttpErrorMessage(requestError),
          })
        }
      })
    return () => controller.abort()
  }, [orderId, requestKey])

  if (loading) {
    return <p className="mx-auto max-w-4xl p-8" role="status">Cargando pedido…</p>
  }

  if (error || !order) {
    return (
      <section className="mx-auto max-w-4xl px-6 py-10" role="alert">
        <h1 className="mb-3 font-headline text-2xl font-bold">No se pudo cargar el pedido</h1>
        <p>{error ?? 'El pedido no existe o no pertenece a esta cuenta.'}</p>
        <div className="mt-4 flex gap-4">
          <button className="text-primary underline" type="button" onClick={() => setRetryIndex((value) => value + 1)}>
            Reintentar
          </button>
          <Link className="text-primary underline" to="/orders">Volver a mis pedidos</Link>
        </div>
      </section>
    )
  }

  return (
    <section className="mx-auto max-w-4xl px-6 py-10">
      <Link to="/orders" className="mb-4 inline-block text-sm text-primary underline">← Mis pedidos</Link>
      <p className="font-label text-xs uppercase tracking-widest text-primary">Pedido {order.number}</p>
      <h1 className="mb-6 font-headline text-3xl font-bold">{statusLabel(order.status)}</h1>

      <div className="grid gap-5 md:grid-cols-[1fr_18rem]">
        <div className="flex flex-col gap-5">
          <section className="rounded border border-outline-variant bg-surface-container-low p-5">
            <h2 className="mb-4 font-headline text-xl font-bold">Productos</h2>
            <ul className="flex flex-col divide-y divide-outline-variant">
              {order.items.map((item) => (
                <li key={item.id} className="flex justify-between gap-4 py-3">
                  <div>
                    <p className="font-semibold">{item.productName}</p>
                    <p className="text-sm text-on-surface-variant">
                      {item.brandName} · {item.sizeMl} ml · {item.quantity} unidad(es)
                    </p>
                  </div>
                  <p className="shrink-0">{formatPriceCop(item.subtotalCop)}</p>
                </li>
              ))}
            </ul>
          </section>

          <section className="rounded border border-outline-variant bg-surface-container-low p-5">
            <h2 className="mb-3 font-headline text-xl font-bold">Dirección de envío</h2>
            <address className="not-italic text-sm leading-6">
              {order.shipping.recipientName}<br />
              {order.shipping.street}, {order.shipping.city}, {order.shipping.department}<br />
              {order.shipping.phone}
              {order.shipping.references && <><br />{order.shipping.references}</>}
            </address>
          </section>
        </div>

        <aside className="h-fit rounded border border-outline-variant bg-surface-container-low p-5">
          <h2 className="mb-4 font-headline text-xl font-bold">Totales y estado</h2>
          <dl className="flex flex-col gap-2 text-sm">
            <div className="flex justify-between"><dt>Subtotal</dt><dd>{formatPriceCop(order.subtotalCop)}</dd></div>
            <div className="flex justify-between"><dt>Envío</dt><dd>{formatPriceCop(order.shippingCop)}</dd></div>
            <div className="flex justify-between border-t border-outline-variant pt-3 font-semibold">
              <dt>Total</dt><dd>{formatPriceCop(order.totalCop)}</dd>
            </div>
          </dl>
          <p className="mt-4 text-sm">
            Pago: {order.payment.method} · {order.payment.status}
          </p>
          <h3 className="mb-2 mt-5 font-semibold">Historial</h3>
          <ol className="flex flex-col gap-2 text-sm">
            {order.statusHistory.map((entry) => (
              <li key={`${entry.status}-${entry.createdAt}`} className="flex justify-between gap-2">
                <span>{statusLabel(entry.status)}</span>
                <time dateTime={entry.createdAt}>
                  {new Intl.DateTimeFormat('es-CO', { dateStyle: 'short' }).format(new Date(entry.createdAt))}
                </time>
              </li>
            ))}
          </ol>
        </aside>
      </div>
    </section>
  )
}
