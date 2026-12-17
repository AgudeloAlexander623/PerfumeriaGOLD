import { useEffect, useState } from 'react'
import { AdminPagination } from '../components/admin/AdminPagination'
import { fetchAdminAudit } from '../features/admin'
import { getHttpErrorMessage } from '../services/http'
import type { AuditEvent } from '../types/admin'
import type { Paginated } from '../types/catalog'

const PAGE_SIZE = 20

const ENTITY_OPTIONS = [
  { value: '', label: 'Todas las entidades' },
  { value: 'product', label: 'Producto' },
  { value: 'brand', label: 'Marca' },
  { value: 'category', label: 'Categoría' },
  { value: 'order', label: 'Pedido / stock' },
]

const ACTION_OPTIONS = [
  { value: '', label: 'Todas las acciones' },
  { value: 'PRODUCT_CREATED', label: 'Producto creado' },
  { value: 'PRODUCT_UPDATED', label: 'Producto actualizado' },
  { value: 'BRAND_CREATED', label: 'Marca creada' },
  { value: 'BRAND_UPDATED', label: 'Marca actualizada' },
  { value: 'CATEGORY_CREATED', label: 'Categoría creada' },
  { value: 'CATEGORY_UPDATED', label: 'Categoría actualizada' },
  { value: 'STOCK_RESERVED', label: 'Stock reservado' },
  { value: 'STOCK_RELEASED', label: 'Stock liberado' },
]

const ACTION_LABELS: Record<string, string> = Object.fromEntries(
  ACTION_OPTIONS.filter((option) => option.value).map((option) => [option.value, option.label]),
)

const ENTITY_LABELS: Record<string, string> = Object.fromEntries(
  ENTITY_OPTIONS.filter((option) => option.value).map((option) => [option.value, option.label]),
)

type LogsState = {
  key: string
  result: Paginated<AuditEvent> | null
  error: string | null
}

function formatDate(value: string): string {
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) {
    return value
  }
  return new Intl.DateTimeFormat('es-CO', {
    dateStyle: 'short',
    timeStyle: 'medium',
  }).format(date)
}

/** Consulta la auditoría del catálogo con filtros por entidad y acción. */
export function AdminLogsPage() {
  const [page, setPage] = useState(1)
  const [entity, setEntity] = useState('')
  const [action, setAction] = useState('')
  const [reloadIndex, setReloadIndex] = useState(0)
  const [logsState, setLogsState] = useState<LogsState>({
    key: '',
    result: null,
    error: null,
  })

  const requestKey = `${page}:${entity}:${action}:${reloadIndex}`
  const loading = logsState.key !== requestKey
  const result = loading ? null : logsState.result
  const error = loading ? null : logsState.error

  useEffect(() => {
    const controller = new AbortController()

    void fetchAdminAudit(
      {
        page,
        pageSize: PAGE_SIZE,
        entity: entity || undefined,
        action: action || undefined,
      },
      controller.signal,
    )
      .then((data) => {
        setLogsState({ key: requestKey, result: data, error: null })
      })
      .catch((requestError: unknown) => {
        if (!controller.signal.aborted) {
          setLogsState({
            key: requestKey,
            result: null,
            error: getHttpErrorMessage(requestError),
          })
        }
      })

    return () => controller.abort()
  }, [page, entity, action, reloadIndex, requestKey])

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-col gap-1">
        <span className="font-label text-[11px] font-semibold uppercase tracking-widest text-primary">
          Administración / Logs del sistema
        </span>
        <h1 className="font-headline text-2xl font-bold text-on-surface md:text-[32px] md:leading-[40px]">
          Logs del sistema
        </h1>
        <p className="text-sm text-on-surface-variant">
          Historial de auditoría de las acciones administrativas sobre el catálogo.
        </p>
      </div>

      <div className="flex flex-wrap items-end gap-3">
        <label className="flex flex-col gap-1 text-xs font-semibold text-on-surface-variant">
          Entidad
          <select
            value={entity}
            onChange={(event) => {
              setEntity(event.currentTarget.value)
              setPage(1)
            }}
            className="rounded border border-outline-variant bg-surface-container-lowest px-3 py-2 text-sm text-on-surface focus:border-primary focus:outline-none"
          >
            {ENTITY_OPTIONS.map((option) => (
              <option key={option.value} value={option.value}>{option.label}</option>
            ))}
          </select>
        </label>

        <label className="flex flex-col gap-1 text-xs font-semibold text-on-surface-variant">
          Acción
          <select
            value={action}
            onChange={(event) => {
              setAction(event.currentTarget.value)
              setPage(1)
            }}
            className="rounded border border-outline-variant bg-surface-container-lowest px-3 py-2 text-sm text-on-surface focus:border-primary focus:outline-none"
          >
            {ACTION_OPTIONS.map((option) => (
              <option key={option.value} value={option.value}>{option.label}</option>
            ))}
          </select>
        </label>

        <button
          type="button"
          onClick={() => setReloadIndex((current) => current + 1)}
          className="inline-flex items-center gap-1.5 rounded border border-outline-variant px-3 py-2 text-sm text-on-surface hover:border-primary hover:text-primary"
        >
          <span className="material-symbols-outlined text-base" aria-hidden="true">refresh</span>
          Actualizar
        </button>
      </div>

      {loading ? (
        <p role="status" className="rounded-lg border border-outline-variant p-6 text-center text-sm text-on-surface-variant">
          Cargando logs del sistema…
        </p>
      ) : error ? (
        <div role="alert" className="rounded-lg border border-error p-6 text-center">
          <p className="text-on-surface">{error}</p>
          <button
            type="button"
            onClick={() => setReloadIndex((current) => current + 1)}
            className="mt-4 rounded bg-primary px-4 py-2 text-sm text-on-primary"
          >
            Reintentar
          </button>
        </div>
      ) : result && result.data.length > 0 ? (
        <>
          <div className="overflow-x-auto rounded-lg border border-outline-variant bg-surface-container-low">
            <table className="min-w-full divide-y divide-outline-variant text-left text-sm">
              <thead>
                <tr className="text-xs uppercase tracking-wide text-on-surface-variant">
                  <th scope="col" className="px-4 py-3 font-semibold">Fecha</th>
                  <th scope="col" className="px-4 py-3 font-semibold">Acción</th>
                  <th scope="col" className="px-4 py-3 font-semibold">Entidad</th>
                  <th scope="col" className="px-4 py-3 font-semibold">Resumen</th>
                  <th scope="col" className="px-4 py-3 font-semibold">Actor / IP</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-outline-variant">
                {result.data.map((event) => (
                  <tr key={event.id} className="align-top">
                    <td className="whitespace-nowrap px-4 py-3 font-mono text-xs text-on-surface-variant">
                      {formatDate(event.createdAt)}
                    </td>
                    <td className="px-4 py-3">
                      <p className="font-semibold text-on-surface">
                        {ACTION_LABELS[event.action] ?? event.action}
                      </p>
                      <p className="font-mono text-[11px] text-on-surface-variant">{event.action}</p>
                    </td>
                    <td className="px-4 py-3">
                      <p className="text-on-surface">{ENTITY_LABELS[event.entity] ?? event.entity}</p>
                      <p className="break-all font-mono text-[11px] text-on-surface-variant" title={event.entityId}>
                        {event.entityId}
                      </p>
                    </td>
                    <td className="max-w-xs px-4 py-3 text-on-surface-variant">{event.summary}</td>
                    <td className="px-4 py-3">
                      <p className="break-all font-mono text-[11px] text-on-surface-variant" title={event.actorId}>
                        {event.actorId}
                      </p>
                      {event.ip && <p className="text-xs text-on-surface-variant">{event.ip}</p>}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <p className="text-xs text-on-surface-variant">
            Mostrando {result.data.length} de {result.pagination.total} eventos.
          </p>

          <AdminPagination
            page={result.pagination.page}
            totalPages={result.pagination.totalPages}
            onPageChange={setPage}
            label="Paginación de logs"
          />
        </>
      ) : (
        <p role="status" className="rounded-lg border border-outline-variant p-6 text-center text-sm text-on-surface-variant">
          No hay eventos de auditoría para los filtros seleccionados.
        </p>
      )}
    </div>
  )
}
