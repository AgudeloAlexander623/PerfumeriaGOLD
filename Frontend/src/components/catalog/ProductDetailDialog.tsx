import { useEffect, useState } from 'react'
import { fetchProduct } from '../../features/catalog/catalogApi'
import { formatPriceCop } from '../../features/catalog/formatPrice'
import { getHttpErrorMessage } from '../../services/http'
import type { ProductDetail } from '../../types/catalog'
import { useCart, useFavorites } from '../../store'

type Props = {
  productId: string
  onClose: () => void
}

type ProductRequestState = {
  key: string
  product: ProductDetail | null
  error: string | null
}

/** Muestra detalle y permite agregar presentaciones disponibles al carrito actual. */
export const ProductDetailDialog = ({ productId, onClose }: Props) => {
  const { addItem } = useCart()
  const { isFavorite, toggleFavorite } = useFavorites()
  const [retryIndex, setRetryIndex] = useState(0)
  const [selectedPresentationId, setSelectedPresentationId] = useState('')
  const [actionError, setActionError] = useState<string | null>(null)
  const [added, setAdded] = useState(false)
  const [adding, setAdding] = useState(false)
  const requestKey = `${productId}:${retryIndex}`
  const [requestState, setRequestState] = useState<ProductRequestState>({
    key: '',
    product: null,
    error: null,
  })
  const isLoading = requestState.key !== requestKey
  const product = requestState.key === requestKey ? requestState.product : null
  const error = requestState.key === requestKey ? requestState.error : null

  useEffect(() => {
    const controller = new AbortController()

    void fetchProduct(productId, controller.signal)
      .then((result) => {
        setRequestState({ key: requestKey, product: result, error: null })
      })
      .catch((requestError: unknown) => {
        if (!controller.signal.aborted) {
          setRequestState({
            key: requestKey,
            product: null,
            error: getHttpErrorMessage(requestError),
          })
        }
      })

    return () => controller.abort()
  }, [productId, requestKey])

  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        onClose()
      }
    }
    document.addEventListener('keydown', handleKeyDown)
    return () => document.removeEventListener('keydown', handleKeyDown)
  }, [onClose])

  const presentations = product?.presentations.filter((item) => item.active) ?? []
  const selectedPresentation =
    presentations.find((item) => item.id === selectedPresentationId) ?? presentations[0]

  async function handleAddToCart() {
    if (!product || !selectedPresentation || selectedPresentation.stock < 1) return
    setActionError(null)
    setAdded(false)
    setAdding(true)
    try {
      await addItem(product.id, selectedPresentation.id)
      setAdded(true)
    } catch (requestError) {
      setActionError(getHttpErrorMessage(requestError))
    } finally {
      setAdding(false)
    }
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center overflow-y-auto bg-black/60 p-4"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) {
          onClose()
        }
      }}
    >
      <section
        role="dialog"
        aria-modal="true"
        aria-labelledby="product-detail-title"
        className="w-full max-w-2xl rounded-lg border border-outline-variant bg-surface-container-low p-6 shadow-xl"
      >
        <div className="mb-4 flex items-start justify-between gap-4">
          <h2 id="product-detail-title" className="font-headline text-xl font-bold text-on-surface">
            Detalle del producto
          </h2>
          <button
            type="button"
            autoFocus
            aria-label="Cerrar detalle"
            onClick={onClose}
            className="rounded border border-outline-variant px-3 py-1 text-sm text-on-surface"
          >
            Cerrar
          </button>
        </div>

        {isLoading ? (
          <p role="status" aria-live="polite">Cargando detalle del producto…</p>
        ) : error ? (
          <div role="alert" className="flex flex-col items-start gap-3 text-error">
            <p>{error}</p>
            <button
              type="button"
              onClick={() => setRetryIndex((current) => current + 1)}
              className="rounded bg-primary px-4 py-2 text-sm text-on-primary"
            >
              Reintentar
            </button>
          </div>
        ) : product ? (
          <div className="grid gap-5 sm:grid-cols-2">
            {product.imageUrl ? (
              <div className="mx-auto flex w-full max-w-[200px] items-center justify-center overflow-hidden rounded-md border border-outline-variant bg-surface-container-high p-2 sm:sticky sm:top-4 sm:self-start">
                <img src={product.imageUrl} alt={product.name} className="max-h-64 w-full rounded object-contain" />
              </div>
            ) : (
              <div className="mx-auto flex aspect-[3/4] w-full max-w-[200px] items-center justify-center rounded-md border border-outline-variant bg-surface-container-high">
                <span className="material-symbols-outlined text-5xl text-on-surface-variant" aria-hidden="true">
                  spa
                </span>
              </div>
            )}
            <div className="flex flex-col gap-3">
              <p className="font-label text-xs uppercase tracking-wider text-primary">{product.brand.name}</p>
              <h3 className="font-headline text-2xl font-bold text-on-surface">{product.name}</h3>
              <p className="text-sm text-on-surface-variant">{product.description || 'Fragancia de nuestra colección.'}</p>
              <p className="text-sm text-on-surface-variant">
                {genderLabel(product.gender)} · {product.category.name}
              </p>
              <button
                type="button"
                onClick={() => toggleFavorite(product.id)}
                aria-pressed={isFavorite(product.id)}
                aria-label={
                  isFavorite(product.id)
                    ? `Quitar ${product.name} de favoritos`
                    : `Agregar ${product.name} a favoritos`
                }
                className={`inline-flex w-fit items-center gap-2 rounded border bg-surface-container px-3 py-2 text-sm transition-colors duration-150 ease-out ${
                  isFavorite(product.id)
                    ? 'border-primary text-primary'
                    : 'border-outline-variant text-on-surface-variant hover:border-primary hover:text-primary'
                }`}
              >
                <span
                  className="material-symbols-outlined text-base"
                  style={isFavorite(product.id) ? { fontVariationSettings: "'FILL' 1" } : undefined}
                  aria-hidden="true"
                >
                  favorite
                </span>
                {isFavorite(product.id) ? 'En favoritos' : 'Agregar a favoritos'}
              </button>

              {presentations.length > 0 ? (
                <>
                  <label htmlFor="presentation-select" className="text-sm text-on-surface-variant">
                    Presentación
                  </label>
                  <select
                    id="presentation-select"
                    value={selectedPresentation?.id ?? ''}
                    onChange={(event) => setSelectedPresentationId(event.currentTarget.value)}
                    className="rounded border border-outline-variant bg-surface-container-lowest px-3 py-2 text-sm text-on-surface"
                  >
                    {presentations.map((presentation) => (
                      <option key={presentation.id} value={presentation.id}>
                        {presentation.sizeMl} ml — {formatPriceCop(presentation.priceCop)}
                      </option>
                    ))}
                  </select>
                  {selectedPresentation && (
                    <div aria-live="polite">
                      <p className="font-headline text-xl font-bold text-on-surface">
                        {formatPriceCop(selectedPresentation.priceCop)}
                      </p>
                      <p className={selectedPresentation.stock > 0 ? 'text-sm text-on-surface-variant' : 'text-sm font-semibold text-error'}>
                        {selectedPresentation.stock > 0
                          ? `${selectedPresentation.stock} unidades disponibles`
                          : 'Agotado'}
                      </p>
                    </div>
                  )}
                  {actionError && <p role="alert" className="text-sm text-error">{actionError}</p>}
                  {added && <p role="status" className="text-sm text-primary">Agregado al carrito.</p>}
                  <button
                    type="button"
                    disabled={adding || !selectedPresentation || selectedPresentation.stock < 1}
                    onClick={() => void handleAddToCart()}
                    className="rounded bg-primary px-4 py-2 text-sm text-on-primary disabled:cursor-not-allowed disabled:opacity-50"
                  >
                    {adding ? 'Agregando…' : selectedPresentation?.stock ? 'Agregar al carrito' : 'Agotado'}
                  </button>
                </>
              ) : (
                <p className="font-semibold text-error">No hay presentaciones disponibles.</p>
              )}
            </div>
          </div>
        ) : null}
      </section>
    </div>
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
