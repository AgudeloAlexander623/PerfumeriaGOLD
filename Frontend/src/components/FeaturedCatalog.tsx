import { useEffect, useState } from 'react'
import { listProducts } from '../features/catalog'
import type { ProductSummary } from '../types/catalog'

type Props = {
  searchTerm: string
}

type CatalogState = {
  searchTerm: string
  products: ProductSummary[]
  error: string | null
}

const currencyFormatter = new Intl.NumberFormat('es-CO', {
  style: 'currency',
  currency: 'COP',
  maximumFractionDigits: 0,
})

const genderLabels: Record<ProductSummary['gender'], string> = {
  female: 'Mujer',
  male: 'Hombre',
  unisex: 'Unisex',
}

export const FeaturedCatalog = ({ searchTerm }: Props) => {
  const [catalog, setCatalog] = useState<CatalogState | null>(null)
  const currentCatalog = catalog?.searchTerm === searchTerm ? catalog : null
  const loading = currentCatalog === null
  const products = currentCatalog?.products ?? []
  const error = currentCatalog?.error ?? null

  useEffect(() => {
    const controller = new AbortController()

    listProducts(searchTerm, controller.signal)
      .then(({ data }) => setCatalog({ searchTerm, products: data, error: null }))
      .catch((cause: unknown) => {
        if (controller.signal.aborted) return
        const message = cause instanceof Error ? cause.message : 'No fue posible cargar el catálogo.'
        setCatalog({ searchTerm, products: [], error: message })
      })

    return () => controller.abort()
  }, [searchTerm])

  return (
    <section className="flex flex-col gap-6" id="catalogo">
      <div className="flex flex-col gap-1">
        <span className="font-label text-[11px] font-semibold text-primary uppercase tracking-widest">CATÁLOGO DE FRAGANCIAS</span>
        <h2 className="font-headline text-[24px] leading-[32px] md:text-[32px] md:leading-[40px] font-bold text-on-surface">Fragancias para elegir</h2>
      </div>

      {loading && <p role="status" className="text-sm text-on-surface-variant">Cargando catálogo…</p>}
      {error && <p role="alert" className="text-sm text-error">{error}</p>}
      {!loading && !error && products.length === 0 && (
        <p role="status" className="text-sm text-on-surface-variant">
          {searchTerm ? 'No encontramos fragancias con esa búsqueda.' : 'No hay fragancias disponibles.'}
        </p>
      )}

      {!loading && !error && products.length > 0 && (
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6 items-stretch">
          {products.map((product) => (
            <article key={product.id} className="h-full bg-surface-container-low border border-outline-variant rounded-lg p-4 flex flex-col justify-between gap-4">
              <div>
                <div className="w-full aspect-[4/3] bg-surface-container-high border border-outline-variant rounded-md flex items-center justify-center mb-4 overflow-hidden">
                  {product.imageUrl ? (
                    <img src={product.imageUrl} alt={product.name} className="w-full h-full object-cover" />
                  ) : (
                    <span className="material-symbols-outlined text-[32px] text-on-surface-variant" aria-hidden="true">spa</span>
                  )}
                </div>
                <p className="font-label text-[11px] font-semibold text-primary uppercase tracking-wider mb-1">{product.brand.name}</p>
                <h3 className="font-headline text-base font-bold text-on-surface mb-2">{product.name}</h3>
                <div className="flex flex-wrap gap-1">
                  <span className="bg-surface-container border border-outline-variant text-on-surface-variant px-2 py-1 rounded-sm text-xs">{genderLabels[product.gender]}</span>
                  <span className="bg-surface-container border border-outline-variant text-on-surface-variant px-2 py-1 rounded-sm text-xs">{product.category.name}</span>
                </div>
              </div>
              <footer className="pt-2 border-t border-outline-variant flex items-center justify-between gap-2">
                <span className="font-headline text-lg font-bold text-on-surface tabular-nums">{currencyFormatter.format(product.minPriceCop)}</span>
                <span className="text-xs text-on-surface-variant">
                  {product.stockTotal > 0 ? 'Disponible' : 'Agotado'}
                </span>
              </footer>
            </article>
          ))}
        </div>
      )}
    </section>
  )
}
