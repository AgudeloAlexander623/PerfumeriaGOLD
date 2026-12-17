import { useEffect, useState, type FormEvent } from 'react'
import { AdminPagination } from '../components/admin/AdminPagination'
import { fetchAdminProducts, updateAdminProduct } from '../features/admin'
import { formatPriceCop } from '../features/catalog/formatPrice'
import { getHttpErrorMessage } from '../services/http'
import type { AdminProduct, AdminProductsPage as AdminProductsResult } from '../types/admin'
import type { ProductPresentation } from '../types/catalog'

const PAGE_SIZE = 10

type InventoryState = {
  key: string
  result: AdminProductsResult | null
  error: string | null
}

type PresentationEditorProps = {
  productId: string
  presentation: ProductPresentation
  onSaved: (product: AdminProduct) => void
}

function PresentationEditor({ productId, presentation, onSaved }: PresentationEditorProps) {
  const [price, setPrice] = useState(String(presentation.priceCop))
  const [stock, setStock] = useState(String(presentation.stock))
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const dirty = price !== String(presentation.priceCop) || stock !== String(presentation.stock)
  const priceId = `inventory-price-${presentation.id}`
  const stockId = `inventory-stock-${presentation.id}`

  async function handleSave() {
    setError(null)

    const priceNumber = Number(price)
    if (price.trim() === '' || !Number.isFinite(priceNumber) || priceNumber < 0) {
      setError('Ingresa un precio válido.')
      return
    }

    const stockNumber = Number(stock)
    if (stock.trim() === '' || !Number.isInteger(stockNumber) || stockNumber < 0) {
      setError('Ingresa un stock entero válido.')
      return
    }

    setSaving(true)
    try {
      const updated = await updateAdminProduct(productId, {
        presentations: [
          {
            id: presentation.id,
            sku: presentation.sku,
            sizeMl: presentation.sizeMl as 30 | 50 | 100,
            priceCop: priceNumber,
            stock: stockNumber,
            active: presentation.active,
          },
        ],
      })
      onSaved(updated)
    } catch (requestError) {
      setError(getHttpErrorMessage(requestError))
    } finally {
      setSaving(false)
    }
  }

  return (
    <div className="flex flex-col gap-2 rounded border border-outline-variant bg-surface-container-lowest p-3">
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-[minmax(120px,1fr)_150px_120px_auto] sm:items-end">
        <div className="flex flex-col gap-0.5">
          <span className="font-headline text-base font-bold text-on-surface">{presentation.sizeMl} ml</span>
          <span className="break-all font-mono text-[11px] text-on-surface-variant">{presentation.sku}</span>
          <span className="text-[11px] text-on-surface-variant">
            {presentation.active ? 'Presentación activa' : 'Presentación inactiva'}
          </span>
        </div>

        <label htmlFor={priceId} className="flex flex-col gap-1 text-xs font-semibold text-on-surface-variant">
          Precio (COP)
          <input
            id={priceId}
            type="number"
            min="0"
            step="1"
            inputMode="numeric"
            value={price}
            onChange={(event) => setPrice(event.currentTarget.value)}
            className="w-full rounded border border-outline-variant bg-surface-container-low px-3 py-2 text-sm text-on-surface focus:border-primary focus:outline-none"
          />
        </label>

        <label htmlFor={stockId} className="flex flex-col gap-1 text-xs font-semibold text-on-surface-variant">
          Stock
          <input
            id={stockId}
            type="number"
            min="0"
            step="1"
            inputMode="numeric"
            value={stock}
            onChange={(event) => setStock(event.currentTarget.value)}
            className="w-full rounded border border-outline-variant bg-surface-container-low px-3 py-2 text-sm text-on-surface focus:border-primary focus:outline-none"
          />
        </label>

        <button
          type="button"
          disabled={saving || !dirty}
          onClick={() => void handleSave()}
          className="rounded bg-primary px-4 py-2 font-label text-xs font-semibold text-on-primary disabled:cursor-not-allowed disabled:opacity-50"
        >
          {saving ? 'Guardando…' : 'Guardar'}
        </button>
      </div>

      {error && <p role="alert" className="text-xs text-error">{error}</p>}
    </div>
  )
}

/** Permite ajustar precio y stock de cada presentación sin salir del panel. */
export function AdminInventoryPage() {
  const [page, setPage] = useState(1)
  const [searchInput, setSearchInput] = useState('')
  const [query, setQuery] = useState('')
  const [reloadIndex, setReloadIndex] = useState(0)
  const [message, setMessage] = useState<string | null>(null)
  const [actionError, setActionError] = useState<string | null>(null)
  const [inventoryState, setInventoryState] = useState<InventoryState>({
    key: '',
    result: null,
    error: null,
  })

  const requestKey = `${page}:${query}:${reloadIndex}`
  const loading = inventoryState.key !== requestKey
  const result = loading ? null : inventoryState.result
  const error = loading ? null : inventoryState.error

  useEffect(() => {
    const controller = new AbortController()

    void fetchAdminProducts(
      { page, pageSize: PAGE_SIZE, q: query || undefined },
      controller.signal,
    )
      .then((data) => {
        setInventoryState({ key: requestKey, result: data, error: null })
      })
      .catch((requestError: unknown) => {
        if (!controller.signal.aborted) {
          setInventoryState({
            key: requestKey,
            result: null,
            error: getHttpErrorMessage(requestError),
          })
        }
      })

    return () => controller.abort()
  }, [page, query, reloadIndex, requestKey])

  function handleSearchSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setMessage(null)
    setActionError(null)
    setPage(1)
    setQuery(searchInput.trim())
    setReloadIndex((current) => current + 1)
  }

  function handleSaved(updated: AdminProduct) {
    setMessage(`Inventario actualizado para "${updated.name}".`)
    setActionError(null)
    setInventoryState((current) => {
      if (!current.result) {
        return current
      }
      return {
        ...current,
        result: {
          ...current.result,
          data: current.result.data.map((item) => (item.id === updated.id ? updated : item)),
        },
      }
    })
  }

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-col gap-1">
        <span className="font-label text-[11px] font-semibold uppercase tracking-widest text-primary">
          Administración / Inventario
        </span>
        <h1 className="font-headline text-2xl font-bold text-on-surface md:text-[32px] md:leading-[40px]">
          Inventario
        </h1>
        <p className="text-sm text-on-surface-variant">
          Actualiza el precio en COP y el stock disponible de cada presentación de 30, 50 y 100 ml.
        </p>
      </div>

      <form onSubmit={handleSearchSubmit} className="flex flex-wrap items-center gap-2" role="search">
        <input
          type="search"
          value={searchInput}
          onChange={(event) => setSearchInput(event.currentTarget.value)}
          placeholder="Buscar producto por nombre o descripción"
          aria-label="Buscar productos en inventario"
          className="w-72 rounded border border-outline-variant bg-surface-container-lowest px-3 py-2 text-sm text-on-surface placeholder:text-on-surface-variant focus:border-primary focus:outline-none"
        />
        <button
          type="submit"
          className="rounded border border-outline-variant px-3 py-2 text-sm text-on-surface hover:border-primary hover:text-primary"
        >
          Buscar
        </button>
        {query && (
          <button
            type="button"
            onClick={() => {
              setSearchInput('')
              setQuery('')
              setPage(1)
            }}
            className="text-xs text-on-surface-variant underline hover:text-on-surface"
          >
            Limpiar búsqueda
          </button>
        )}
      </form>

      {message && (
        <p role="status" className="rounded border border-success/50 bg-surface-container-low px-4 py-3 text-sm text-success">
          {message}
        </p>
      )}
      {actionError && (
        <p role="alert" className="rounded border border-error/60 bg-surface-container-lowest px-4 py-3 text-sm text-error">
          {actionError}
        </p>
      )}

      {loading ? (
        <p role="status" className="rounded-lg border border-outline-variant p-6 text-center text-sm text-on-surface-variant">
          Cargando inventario…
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
          <div className="flex flex-col gap-4">
            {result.data.map((product) => (
              <article key={product.id} className="flex flex-col gap-3 rounded-lg border border-outline-variant bg-surface-container-low p-4">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div className="flex items-center gap-3">
                    {product.imageUrl ? (
                      <img
                        src={product.imageUrl}
                        alt={product.name}
                        className="h-12 w-12 shrink-0 rounded border border-outline-variant object-cover"
                      />
                    ) : (
                      <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded border border-outline-variant bg-surface-container-high">
                        <span className="material-symbols-outlined text-xl text-on-surface-variant" aria-hidden="true">spa</span>
                      </div>
                    )}
                    <div>
                      <h2 className="font-headline text-base font-bold text-on-surface">{product.name}</h2>
                      <p className="text-xs text-on-surface-variant">
                        {product.brand.name} · {product.category.name}
                      </p>
                    </div>
                  </div>
                  <div className="text-right">
                    <p className="font-headline text-sm font-bold tabular-nums text-on-surface">
                      Desde {formatPriceCop(product.minPriceCop)}
                    </p>
                    <p className="text-xs text-on-surface-variant">{product.stockTotal} unidades en total</p>
                  </div>
                </div>

                {product.presentations.length > 0 ? (
                  <div className="flex flex-col gap-2">
                    {product.presentations.map((presentation) => (
                      <PresentationEditor
                        key={`${presentation.id}:${presentation.priceCop}:${presentation.stock}:${presentation.active}`}
                        productId={product.id}
                        presentation={presentation}
                        onSaved={handleSaved}
                      />
                    ))}
                  </div>
                ) : (
                  <p className="text-sm text-on-surface-variant">Este producto no tiene presentaciones registradas.</p>
                )}
              </article>
            ))}
          </div>

          <AdminPagination
            page={result.pagination.page}
            totalPages={result.pagination.totalPages}
            onPageChange={setPage}
            label="Paginación del inventario"
          />
        </>
      ) : (
        <p role="status" className="rounded-lg border border-outline-variant p-6 text-center text-sm text-on-surface-variant">
          {query ? 'No encontramos productos con ese criterio de búsqueda.' : 'Todavía no hay productos registrados.'}
        </p>
      )}
    </div>
  )
}
