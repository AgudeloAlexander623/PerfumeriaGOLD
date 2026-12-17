import { useEffect, useState, type FormEvent } from 'react'
import { AdminProductForm } from '../components/admin/AdminProductForm'
import { AdminPagination } from '../components/admin/AdminPagination'
import { formatPriceCop } from '../features/catalog/formatPrice'
import {
  deleteAdminProduct,
  fetchAdminProducts,
  fetchAdminTaxonomies,
  updateAdminProduct,
} from '../features/admin'
import { getHttpErrorMessage } from '../services/http'
import type { AdminProduct, AdminProductsPage as AdminProductsResult } from '../types/admin'
import type { Brand, Category, ProductGender } from '../types/catalog'

const PAGE_SIZE = 10

type ProductsState = {
  key: string
  result: AdminProductsResult | null
  error: string | null
}

type TaxonomyState = {
  loaded: boolean
  brands: Brand[]
  categories: Category[]
  error: string | null
}

function genderLabel(gender: ProductGender): string {
  switch (gender) {
    case 'female':
      return 'Mujer'
    case 'male':
      return 'Hombre'
    default:
      return 'Unisex'
  }
}

/** Gestiona altas, bajas lógicas y reactivación de productos desde el panel admin. */
export function AdminProductsPage() {
  const [page, setPage] = useState(1)
  const [searchInput, setSearchInput] = useState('')
  const [query, setQuery] = useState('')
  const [reloadIndex, setReloadIndex] = useState(0)
  const [formOpen, setFormOpen] = useState(false)
  const [message, setMessage] = useState<string | null>(null)
  const [actionError, setActionError] = useState<string | null>(null)
  const [confirmingId, setConfirmingId] = useState<string | null>(null)
  const [busyId, setBusyId] = useState<string | null>(null)
  const [productsState, setProductsState] = useState<ProductsState>({
    key: '',
    result: null,
    error: null,
  })
  const [taxonomies, setTaxonomies] = useState<TaxonomyState>({
    loaded: false,
    brands: [],
    categories: [],
    error: null,
  })

  const requestKey = `${page}:${query}:${reloadIndex}`
  const loading = productsState.key !== requestKey
  const result = loading ? null : productsState.result
  const error = loading ? null : productsState.error

  useEffect(() => {
    const controller = new AbortController()

    void fetchAdminProducts(
      { page, pageSize: PAGE_SIZE, q: query || undefined },
      controller.signal,
    )
      .then((data) => {
        setProductsState({ key: requestKey, result: data, error: null })
      })
      .catch((requestError: unknown) => {
        if (!controller.signal.aborted) {
          setProductsState({
            key: requestKey,
            result: null,
            error: getHttpErrorMessage(requestError),
          })
        }
      })

    return () => controller.abort()
  }, [page, query, reloadIndex, requestKey])

  useEffect(() => {
    const controller = new AbortController()

    void fetchAdminTaxonomies(controller.signal)
      .then((data) => {
        setTaxonomies({
          loaded: true,
          brands: data.brands,
          categories: data.categories,
          error: null,
        })
      })
      .catch((requestError: unknown) => {
        if (!controller.signal.aborted) {
          setTaxonomies((current) => ({
            ...current,
            loaded: true,
            error: getHttpErrorMessage(requestError),
          }))
        }
      })

    return () => controller.abort()
  }, [])

  function handleSearchSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setMessage(null)
    setActionError(null)
    setPage(1)
    setQuery(searchInput.trim())
    setReloadIndex((current) => current + 1)
  }

  function clearSearch() {
    setSearchInput('')
    setQuery('')
    setPage(1)
    setActionError(null)
  }

  function handleCreated(product: AdminProduct) {
    setFormOpen(false)
    setActionError(null)
    setMessage(`Producto "${product.name}" creado. Ya está disponible en el catálogo principal.`)
    setSearchInput('')
    setQuery('')
    setPage(1)
    setReloadIndex((current) => current + 1)
  }

  async function handleDelete(product: AdminProduct) {
    setBusyId(product.id)
    setActionError(null)
    setMessage(null)
    try {
      await deleteAdminProduct(product.id)
      setConfirmingId(null)
      setMessage(`Producto "${product.name}" desactivado. Ya no aparece en el catálogo principal.`)
      setReloadIndex((current) => current + 1)
    } catch (requestError) {
      setActionError(getHttpErrorMessage(requestError))
    } finally {
      setBusyId(null)
    }
  }

  async function handleReactivate(product: AdminProduct) {
    setBusyId(product.id)
    setActionError(null)
    setMessage(null)
    try {
      const updated = await updateAdminProduct(product.id, { active: true })
      setMessage(`Producto "${updated.name}" reactivado y visible en el catálogo principal.`)
      setProductsState((current) => {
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
    } catch (requestError) {
      setActionError(getHttpErrorMessage(requestError))
    } finally {
      setBusyId(null)
    }
  }

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-col gap-1">
        <span className="font-label text-[11px] font-semibold uppercase tracking-widest text-primary">
          Administración / Productos
        </span>
        <h1 className="font-headline text-2xl font-bold text-on-surface md:text-[32px] md:leading-[40px]">
          Productos
        </h1>
        <p className="text-sm text-on-surface-variant">
          Crea, revisa, desactiva o reactiva los perfumes que se muestran en el catálogo principal.
        </p>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3">
        <form onSubmit={handleSearchSubmit} className="flex flex-wrap items-center gap-2" role="search">
          <input
            type="search"
            value={searchInput}
            onChange={(event) => setSearchInput(event.currentTarget.value)}
            placeholder="Buscar por nombre o descripción"
            aria-label="Buscar productos"
            className="w-64 rounded border border-outline-variant bg-surface-container-lowest px-3 py-2 text-sm text-on-surface placeholder:text-on-surface-variant focus:border-primary focus:outline-none"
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
              onClick={clearSearch}
              className="text-xs text-on-surface-variant underline hover:text-on-surface"
            >
              Limpiar búsqueda
            </button>
          )}
        </form>

        <button
          type="button"
          onClick={() => {
            setFormOpen((current) => !current)
            setActionError(null)
          }}
          className="inline-flex items-center gap-1.5 rounded bg-primary px-4 py-2 font-label text-sm font-semibold text-on-primary transition-colors hover:bg-primary-container"
        >
          <span className="material-symbols-outlined text-base" aria-hidden="true">
            {formOpen ? 'close' : 'add'}
          </span>
          {formOpen ? 'Cerrar formulario' : 'Agregar producto'}
        </button>
      </div>

      {formOpen && (
        <>
          {taxonomies.error && (
            <p role="alert" className="rounded border border-error/60 bg-surface-container-lowest px-4 py-3 text-sm text-error">
              No se pudieron cargar marcas y categorías: {taxonomies.error}
            </p>
          )}
          <AdminProductForm
            brands={taxonomies.brands}
            categories={taxonomies.categories}
            onCancel={() => setFormOpen(false)}
            onCreated={handleCreated}
          />
        </>
      )}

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
          Cargando productos…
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
          <div className="flex flex-col gap-3">
            {result.data.map((product) => (
              <article
                key={product.id}
                className={`rounded-lg border border-outline-variant bg-surface-container-low p-4 ${product.active ? '' : 'opacity-80'}`}
              >
                <div className="flex flex-col gap-4 md:flex-row md:items-start md:justify-between">
                  <div className="flex gap-3">
                    {product.imageUrl ? (
                      <img
                        src={product.imageUrl}
                        alt={product.name}
                        className="h-20 w-20 shrink-0 rounded border border-outline-variant object-cover"
                      />
                    ) : (
                      <div className="flex h-20 w-20 shrink-0 items-center justify-center rounded border border-outline-variant bg-surface-container-high">
                        <span className="material-symbols-outlined text-3xl text-on-surface-variant" aria-hidden="true">
                          spa
                        </span>
                      </div>
                    )}
                    <div className="flex min-w-0 flex-col gap-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <h2 className="font-headline text-lg font-bold text-on-surface">{product.name}</h2>
                        <span
                          className={`rounded-full border border-outline-variant bg-surface-container-high px-2 py-0.5 text-[11px] font-semibold uppercase tracking-wide ${
                            product.active ? 'text-success' : 'text-on-surface-variant'
                          }`}
                        >
                          {product.active ? 'Activo' : 'Inactivo'}
                        </span>
                      </div>
                      <p className="text-xs text-on-surface-variant">
                        {product.brand.name} · {product.category.name} · {genderLabel(product.gender)}
                      </p>
                      <p className="break-all font-mono text-xs text-on-surface-variant">{product.slug}</p>
                      {product.description && (
                        <p className="max-w-xl text-sm text-on-surface-variant">{product.description}</p>
                      )}
                    </div>
                  </div>

                  <div className="flex shrink-0 flex-col gap-3 md:items-end">
                    <div className="flex flex-wrap gap-1.5 md:justify-end">
                      {product.presentations.map((presentation) => (
                        <span
                          key={presentation.id}
                          className="rounded-sm border border-outline-variant bg-surface-container px-2 py-1 text-[11px] text-on-surface-variant"
                        >
                          {presentation.sizeMl} ml · {formatPriceCop(presentation.priceCop)} · {presentation.stock} u.
                        </span>
                      ))}
                    </div>

                    <div className="flex flex-wrap items-center gap-2 md:justify-end">
                      {product.active ? (
                        confirmingId === product.id ? (
                          <>
                            <button
                              type="button"
                              disabled={busyId === product.id}
                              onClick={() => void handleDelete(product)}
                              className="rounded bg-error px-3 py-1.5 text-xs font-semibold text-on-error disabled:opacity-60"
                            >
                              {busyId === product.id ? 'Eliminando…' : 'Confirmar eliminación'}
                            </button>
                            <button
                              type="button"
                              disabled={busyId === product.id}
                              onClick={() => setConfirmingId(null)}
                              className="rounded border border-outline-variant px-3 py-1.5 text-xs text-on-surface"
                            >
                              Cancelar
                            </button>
                          </>
                        ) : (
                          <button
                            type="button"
                            aria-label={`Eliminar ${product.name}`}
                            onClick={() => {
                              setConfirmingId(product.id)
                              setActionError(null)
                            }}
                            className="rounded border border-error px-3 py-1.5 text-xs font-semibold text-error hover:bg-surface-container-high"
                          >
                            Eliminar
                          </button>
                        )
                      ) : (
                        <button
                          type="button"
                          disabled={busyId === product.id}
                          onClick={() => void handleReactivate(product)}
                          className="rounded bg-primary px-3 py-1.5 text-xs font-semibold text-on-primary disabled:opacity-60"
                        >
                          {busyId === product.id ? 'Reactivando…' : 'Reactivar'}
                        </button>
                      )}
                    </div>
                  </div>
                </div>
              </article>
            ))}
          </div>

          <AdminPagination
            page={result.pagination.page}
            totalPages={result.pagination.totalPages}
            onPageChange={setPage}
            label="Paginación de productos"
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
