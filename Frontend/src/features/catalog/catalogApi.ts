import { apiGet } from '../../services/http'
import type {
  Brand,
  CatalogFilters,
  Category,
  Paginated,
  ProductDetail,
  ProductSummary,
} from '../../types/catalog'

/** Centraliza las consultas del catálogo y serializa filtros según el contrato público. */
export function fetchProducts(
  filters: CatalogFilters,
  signal?: AbortSignal,
): Promise<Paginated<ProductSummary>> {
  const searchParams = new URLSearchParams()

  for (const [key, value] of Object.entries(filters)) {
    if (value !== undefined && value !== '') {
      searchParams.set(key, String(value))
    }
  }

  const query = searchParams.toString()
  return apiGet(`/api/v1/products${query ? `?${query}` : ''}`, { signal })
}

/** Obtiene las marcas activas para los controles de filtrado. */
export function fetchBrands(signal?: AbortSignal): Promise<Brand[]> {
  return apiGet('/api/v1/brands', { signal })
}

/** Obtiene las familias olfativas activas publicadas como categorías. */
export function fetchCategories(signal?: AbortSignal): Promise<Category[]> {
  return apiGet('/api/v1/categories', { signal })
}

/** Consulta el detalle por UUID para mostrar presentaciones y stock real. */
export function fetchProduct(
  productId: string,
  signal?: AbortSignal,
): Promise<ProductDetail> {
  return apiGet(`/api/v1/products/${encodeURIComponent(productId)}`, { signal })
}
