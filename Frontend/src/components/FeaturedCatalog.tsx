import { useCallback, useState } from 'react'
import { useCatalog } from '../hooks/useCatalog'
import type { CatalogFilters } from '../types/catalog'
import { CatalogFiltersPanel } from './catalog/CatalogFiltersPanel'
import { ProductDetailDialog } from './catalog/ProductDetailDialog'
import { formatPriceCop } from '../features/catalog/formatPrice'

type Props = {
  filters: CatalogFilters
  onFilterChange: (updates: Partial<CatalogFilters>) => void
}

/** Renderiza productos reales con filtros, disponibilidad y estados accesibles del catálogo. */
export const FeaturedCatalog = ({ filters, onFilterChange }: Props) => {
  const [selectedProductId, setSelectedProductId] = useState<string | null>(null)
  const {
    products,
    brands,
    categories,
    isLoading,
    error,
    filtersError,
    retry,
    retryFilters,
  } = useCatalog(filters)

  const updateFilters = (updates: Partial<CatalogFilters>) => {
    onFilterChange({ ...updates, page: updates.page ?? 1 })
  }

  const closeDetail = useCallback(() => setSelectedProductId(null), [])
  const pagination = products?.pagination

  return (
    <section className="flex flex-col gap-6" id="catalogo" aria-labelledby="catalog-title">
      <div className="flex flex-col gap-1">
        <span className="font-label text-[11px] font-semibold text-primary uppercase tracking-widest">
          CATÁLOGO
        </span>
        <h2
          id="catalog-title"
          className="font-headline text-[24px] leading-[32px] md:text-[32px] md:leading-[40px] font-bold text-on-surface"
        >
          Fragancias para elegir
        </h2>
      </div>

      <CatalogFiltersPanel
        brands={brands}
        categories={categories}
        filters={filters}
        error={filtersError}
        onChange={updateFilters}
        onRetry={retryFilters}
      />

      {isLoading ? (
        <div
          className="grid grid-cols-1 md:grid-cols-3 gap-6"
          role="status"
          aria-label="Cargando catálogo"
        >
          {Array.from({ length: 6 }, (_, index) => (
            <div
              key={index}
              className="animate-pulse h-72 rounded-lg border border-outline-variant bg-surface-container-low"
            />
          ))}
          <span className="sr-only">Cargando productos…</span>
        </div>
      ) : error ? (
        <div className="rounded-lg border border-error p-6 text-center" role="alert">
          <p className="text-on-surface">{error}</p>
          <button
            type="button"
            onClick={retry}
            className="mt-4 rounded bg-primary px-4 py-2 text-sm text-on-primary"
          >
            Reintentar
          </button>
        </div>
      ) : products?.data.length ? (
        <>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6 items-stretch">
            {products.data.map((product) => (
              <article
                key={product.id}
                className="h-full rounded-lg border border-outline-variant bg-surface-container-low p-4 flex flex-col justify-between gap-4"
              >
                <div>
                  {product.imageUrl ? (
                    <img
                      src={product.imageUrl}
                      alt={product.name}
                      className="mb-4 aspect-[4/3] w-full rounded-md border border-outline-variant object-cover"
                    />
                  ) : (
                    <div className="mb-4 flex aspect-[4/3] w-full items-center justify-center rounded-md border border-outline-variant bg-surface-container-high">
                      <span className="material-symbols-outlined text-[32px] text-on-surface-variant" aria-hidden="true">
                        spa
                      </span>
                    </div>
                  )}
                  <p className="mb-1 font-label text-[11px] font-semibold uppercase tracking-wider text-primary">
                    {product.brand.name}
                  </p>
                  <h3 className="mb-2 font-headline text-base font-bold text-on-surface">
                    {product.name}
                  </h3>
                  <div className="flex flex-wrap gap-1">
                    <span className="rounded-sm border border-outline-variant bg-surface-container px-2 py-1 text-xs text-on-surface-variant">
                      {genderLabel(product.gender)}
                    </span>
                    <span className="rounded-sm border border-outline-variant bg-surface-container px-2 py-1 text-xs text-on-surface-variant">
                      {product.category.name}
                    </span>
                  </div>
                </div>
                <footer className="flex items-center justify-between gap-3 border-t border-outline-variant pt-3">
                  <div>
                    <p className="font-headline text-lg font-bold tabular-nums text-on-surface">
                      Desde {formatPriceCop(product.minPriceCop)}
                    </p>
                    <p
                      className={`text-xs ${product.stockTotal > 0 ? 'text-on-surface-variant' : 'font-semibold text-error'}`}
                      aria-label={product.stockTotal > 0 ? `${product.stockTotal} unidades disponibles` : 'Producto agotado'}
                    >
                      {product.stockTotal > 0 ? `${product.stockTotal} disponibles` : 'Agotado'}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => setSelectedProductId(product.id)}
                    aria-label={`Ver detalle de ${product.name}`}
                    className="shrink-0 rounded bg-primary px-3 py-2 font-label text-xs uppercase tracking-wider text-on-primary hover:bg-primary-container"
                  >
                    Ver detalle
                  </button>
                </footer>
              </article>
            ))}
          </div>
          {pagination && pagination.totalPages > 1 && (
            <nav className="flex items-center justify-center gap-4" aria-label="Paginación del catálogo">
              <button
                type="button"
                disabled={pagination.page <= 1}
                onClick={() => onFilterChange({ page: pagination.page - 1 })}
                className="rounded border border-outline-variant px-3 py-2 text-sm disabled:cursor-not-allowed disabled:opacity-50"
              >
                Anterior
              </button>
              <span aria-live="polite">
                Página {pagination.page} de {pagination.totalPages}
              </span>
              <button
                type="button"
                disabled={pagination.page >= pagination.totalPages}
                onClick={() => onFilterChange({ page: pagination.page + 1 })}
                className="rounded border border-outline-variant px-3 py-2 text-sm disabled:cursor-not-allowed disabled:opacity-50"
              >
                Siguiente
              </button>
            </nav>
          )}
        </>
      ) : (
        <p className="rounded-lg border border-outline-variant p-6 text-center" role="status">
          No encontramos fragancias con esos filtros.
        </p>
      )}

      {selectedProductId && (
        <ProductDetailDialog
          key={selectedProductId}
          productId={selectedProductId}
          onClose={closeDetail}
        />
      )}
    </section>
  )
}

function genderLabel(gender: NonNullable<CatalogFilters['gender']>): string {
  switch (gender) {
    case 'female':
      return 'Mujer'
    case 'male':
      return 'Hombre'
    default:
      return 'Unisex'
  }
}
