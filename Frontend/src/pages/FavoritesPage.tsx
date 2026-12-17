import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { ProductDetailDialog } from '../components/catalog/ProductDetailDialog'
import { fetchProduct } from '../features/catalog/catalogApi'
import { formatPriceCop } from '../features/catalog/formatPrice'
import { getHttpErrorMessage } from '../services/http'
import { useFavorites } from '../store'
import type { ProductDetail } from '../types/catalog'

type ProductsState = {
  key: string
  products: Record<string, ProductDetail | null>
  error: string | null
}

/** Lista los productos guardados como favoritos y permite quitarlos o abrir su detalle. */
export function FavoritesPage() {
  const { favoriteIds, error: favoritesError, removeFavorite } = useFavorites()
  const [retryIndex, setRetryIndex] = useState(0)
  const [selectedProductId, setSelectedProductId] = useState<string | null>(null)
  const favoritesKey = favoriteIds.join('|')
  const [state, setState] = useState<ProductsState>({
    key: '',
    products: {},
    error: null,
  })

  useEffect(() => {
    if (favoriteIds.length === 0) return
    let active = true

    void Promise.all(favoriteIds.map(async (productId) => {
      try {
        return { productId, product: await fetchProduct(productId), error: null }
      } catch (requestError) {
        return { productId, product: null, error: getHttpErrorMessage(requestError) }
      }
    })).then((results) => {
      if (!active) return
      const products: Record<string, ProductDetail | null> = {}
      let firstError: string | null = null
      for (const result of results) {
        products[result.productId] = result.product
        if (!firstError && result.error) firstError = result.error
      }
      setState({ key: favoritesKey, products, error: firstError })
    })

    return () => {
      active = false
    }
  }, [favoriteIds, favoritesKey, retryIndex])

  const products = state.key === favoritesKey ? state.products : null
  const loading = favoriteIds.length > 0 && !products
  const error = state.key === favoritesKey ? state.error : null
  const visibleProducts = favoriteIds
    .map((productId) => products?.[productId])
    .filter((product): product is ProductDetail => Boolean(product))

  return (
    <section className="mx-auto flex w-full max-w-6xl flex-col gap-8 px-6 py-10">
      <header className="flex flex-col items-center gap-1 text-center">
        <p className="font-label text-xs font-semibold uppercase tracking-widest text-primary">Tus favoritos</p>
        <h1 className="font-headline text-3xl font-bold text-on-surface">Mis fragancias favoritas</h1>
        <p className="text-sm text-on-surface-variant">
          Aquí está la lista de perfumes que guardaste para comprar después.
        </p>
      </header>

      {favoritesError && (
        <p role="alert" className="rounded border border-error p-4 text-sm text-error">
          {favoritesError}
        </p>
      )}

      {favoriteIds.length === 0 ? (
        <div className="flex flex-col items-center gap-4 rounded-lg border border-outline-variant bg-surface-container-low p-10 text-center">
          <span className="material-symbols-outlined text-4xl text-on-surface-variant" aria-hidden="true">favorite_border</span>
          <p className="text-on-surface">Todavía no tienes fragancias favoritas.</p>
          <Link
            to="/#catalogo"
            className="rounded bg-primary px-4 py-2 font-label text-xs uppercase tracking-wider text-on-primary hover:bg-primary-container"
          >
            Explorar catálogo
          </Link>
        </div>
      ) : loading ? (
        <p role="status" className="rounded-lg border border-outline-variant p-6 text-center">
          Cargando favoritos…
        </p>
      ) : (
        <>
          {error && (
            <div role="alert" className="rounded border border-error p-4 text-sm text-error">
              <p>{error}</p>
              <button
                type="button"
                onClick={() => setRetryIndex((value) => value + 1)}
                className="mt-2 text-primary underline"
              >
                Reintentar
              </button>
            </div>
          )}
          <div className="grid grid-cols-1 items-stretch gap-6 md:grid-cols-3">
            {visibleProducts.map((product) => (
              <article
                key={product.id}
                className="flex h-full flex-col justify-between gap-4 rounded-lg border border-outline-variant bg-surface-container-low p-4"
              >
                <div>
                  {product.imageUrl ? (
                    <div className="mx-auto mb-4 flex aspect-[3/4] w-full max-w-[180px] items-center justify-center overflow-hidden rounded-md border border-outline-variant bg-surface-container-high">
                      <img src={product.imageUrl} alt={product.name} className="h-full w-full object-contain" />
                    </div>
                  ) : (
                    <div className="mx-auto mb-4 flex aspect-[3/4] w-full max-w-[180px] items-center justify-center rounded-md border border-outline-variant bg-surface-container-high">
                      <span className="material-symbols-outlined text-[32px] text-on-surface-variant" aria-hidden="true">spa</span>
                    </div>
                  )}
                  <p className="mb-1 font-label text-[11px] font-semibold uppercase tracking-wider text-primary">
                    {product.brand.name}
                  </p>
                  <h2 className="mb-2 font-headline text-base font-bold text-on-surface">{product.name}</h2>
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
                  <p className="font-headline text-lg font-bold tabular-nums text-on-surface">
                    Desde {formatPriceCop(product.minPriceCop)}
                  </p>
                  <div className="flex shrink-0 items-center gap-2">
                    <button
                      type="button"
                      onClick={() => removeFavorite(product.id)}
                      aria-label={`Quitar ${product.name} de favoritos`}
                      className="inline-flex h-9 w-9 items-center justify-center rounded border border-outline-variant bg-surface-container text-error transition-colors duration-150 ease-out hover:border-error"
                    >
                      <span className="material-symbols-outlined text-base" aria-hidden="true">close</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setSelectedProductId(product.id)}
                      aria-label={`Ver detalle de ${product.name}`}
                      className="shrink-0 rounded bg-primary px-3 py-2 font-label text-xs uppercase tracking-wider text-on-primary hover:bg-primary-container"
                    >
                      Ver detalle
                    </button>
                  </div>
                </footer>
              </article>
            ))}
          </div>
        </>
      )}

      {selectedProductId && (
        <ProductDetailDialog
          key={selectedProductId}
          productId={selectedProductId}
          onClose={() => setSelectedProductId(null)}
        />
      )}
    </section>
  )
}

function genderLabel(gender: ProductDetail['gender']): string {
  switch (gender) {
    case 'female':
      return 'Mujer'
    case 'male':
      return 'Hombre'
    default:
      return 'Unisex'
  }
}
