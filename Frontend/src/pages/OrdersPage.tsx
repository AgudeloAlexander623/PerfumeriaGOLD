import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { fetchOrders } from '../features/orders/ordersApi'
import { formatPriceCop } from '../features/catalog/formatPrice'
import { getHttpErrorMessage } from '../services/http'
import type { OrderSummary, Paginated } from '../types/customer'
import { statusLabel } from '../features/orders/orderPresentation'

const PAGE_SIZE = 10

/** Muestra el historial privado con paginación y enlaces al detalle de cada pedido. */
export function OrdersPage() {
  const [page, setPage] = useState(1)
  const [requestState, setRequestState] = useState<{
    key: string
    result: Paginated<OrderSummary> | null
    error: string | null
  }>({ key: '', result: null, error: null })
  const [retryIndex, setRetryIndex] = useState(0)
  const requestKey = `${page}:${retryIndex}`
  const loading = requestState.key !== requestKey
  const result = loading ? null : requestState.result
  const error = loading ? null : requestState.error

  useEffect(() => {
    let active = true
    void fetchOrders(page, PAGE_SIZE)
      .then((response) => {
        if (active) setRequestState({ key: requestKey, result: response, error: null })
      })
      .catch((requestError: unknown) => {
        if (active) {
          setRequestState({
            key: requestKey,
            result: null,
            error: getHttpErrorMessage(requestError),
          })
        }
      })
    return () => {
      active = false
    }
  }, [page, requestKey])

  return (
    <section className="mx-auto max-w-5xl px-6 py-10">
      <p className="font-label text-xs uppercase tracking-widest text-primary">Mi cuenta</p>
      <h1 className="mb-6 font-headline text-3xl font-bold">Mis pedidos</h1>
      {error && (
        <div role="alert" className="mb-4 flex justify-between gap-4 rounded border border-error p-4">
          <p>{error}</p>
          <button type="button" className="text-primary underline" onClick={() => setRetryIndex((value) => value + 1)}>
            Reintentar
          </button>
        </div>
      )}
      {loading ? (
        <p role="status">Cargando pedidos…</p>
      ) : result?.data.length ? (
        <>
          <div className="overflow-x-auto rounded border border-outline-variant">
            <table className="w-full min-w-[36rem] text-left text-sm">
              <thead className="bg-surface-container">
                <tr>
                  <th scope="col" className="p-3">Pedido</th>
                  <th scope="col" className="p-3">Fecha</th>
                  <th scope="col" className="p-3">Estado</th>
                  <th scope="col" className="p-3">Artículos</th>
                  <th scope="col" className="p-3">Total</th>
                  <th scope="col" className="p-3"><span className="sr-only">Acción</span></th>
                </tr>
              </thead>
              <tbody>
                {result.data.map((order) => (
                  <tr key={order.id} className="border-t border-outline-variant">
                    <td className="p-3 font-semibold">{order.number}</td>
                    <td className="p-3">{formatDate(order.createdAt)}</td>
                    <td className="p-3">{statusLabel(order.status)}</td>
                    <td className="p-3">{order.itemCount}</td>
                    <td className="p-3">{formatPriceCop(order.totalCop)}</td>
                    <td className="p-3">
                      <Link className="text-primary underline" to={`/orders/${order.id}`}>Ver detalle</Link>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          {result.pagination.totalPages > 1 && (
            <nav aria-label="Paginación de pedidos" className="mt-5 flex items-center justify-center gap-4">
              <button
                type="button"
                disabled={page <= 1}
                onClick={() => setPage((current) => current - 1)}
                className="rounded border border-outline-variant px-3 py-2 disabled:opacity-50"
              >
                Anterior
              </button>
              <span aria-live="polite">
                Página {result.pagination.page} de {result.pagination.totalPages}
              </span>
              <button
                type="button"
                disabled={page >= result.pagination.totalPages}
                onClick={() => setPage((current) => current + 1)}
                className="rounded border border-outline-variant px-3 py-2 disabled:opacity-50"
              >
                Siguiente
              </button>
            </nav>
          )}
        </>
      ) : (
        <p className="rounded border border-outline-variant p-6" role="status">
          Aún no tienes pedidos. <Link className="text-primary underline" to="/">Explora el catálogo.</Link>
        </p>
      )}
    </section>
  )
}

function formatDate(value: string): string {
  return new Intl.DateTimeFormat('es-CO', { dateStyle: 'medium' }).format(new Date(value))
}
