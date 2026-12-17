import { apiGet, apiRequest } from '../../services/http'
import type {
  AdminProduct,
  AdminProductInput,
  AdminProductUpdate,
  AdminProductsPage,
  AdminTaxonomies,
  AuditEvent,
  AuditFilters,
} from '../../types/admin'
import type { Brand, Category, Paginated } from '../../types/catalog'

type QueryValue = string | number | undefined

function buildQuery(params: Record<string, QueryValue>): string {
  const searchParams = new URLSearchParams()

  for (const [key, value] of Object.entries(params)) {
    if (value !== undefined && value !== '') {
      searchParams.set(key, String(value))
    }
  }

  const query = searchParams.toString()
  return query ? `?${query}` : ''
}

/** Lista productos (activos e inactivos) con búsqueda y paginación administrativa. */
export function fetchAdminProducts(
  filters: { page?: number; pageSize?: number; q?: string },
  signal?: AbortSignal,
): Promise<AdminProductsPage> {
  return apiGet(
    `/api/v1/admin/products${buildQuery({
      page: filters.page,
      pageSize: filters.pageSize,
      q: filters.q,
    })}`,
    { signal },
  )
}

/** Carga marcas y familias olfativas, incluidas las inactivas, para los formularios. */
export async function fetchAdminTaxonomies(
  signal?: AbortSignal,
): Promise<AdminTaxonomies> {
  const [brandResponse, categoryResponse] = await Promise.all([
    apiGet<{ data: Brand[] }>('/api/v1/admin/brands', { signal }),
    apiGet<{ data: Category[] }>('/api/v1/admin/categories', { signal }),
  ])

  return {
    brands: brandResponse.data,
    categories: categoryResponse.data,
  }
}

/** Crea un producto con sus presentaciones y devuelve el detalle completo. */
export function createAdminProduct(input: AdminProductInput): Promise<AdminProduct> {
  return apiRequest('/api/v1/admin/products', {
    method: 'POST',
    auth: 'required',
    body: JSON.stringify(input),
  })
}

/** Actualiza parcialmente un producto o el precio/stock de una presentación. */
export function updateAdminProduct(
  productId: string,
  input: AdminProductUpdate,
): Promise<AdminProduct> {
  return apiRequest(`/api/v1/admin/products/${encodeURIComponent(productId)}`, {
    method: 'PATCH',
    auth: 'required',
    body: JSON.stringify(input),
  })
}

/** Desactiva lógicamente un producto sin borrar su historial. */
export function deleteAdminProduct(productId: string): Promise<void> {
  return apiRequest(`/api/v1/admin/products/${encodeURIComponent(productId)}`, {
    method: 'DELETE',
    auth: 'required',
  })
}

/** Consulta los eventos de auditoría del catálogo con filtros y paginación. */
export function fetchAdminAudit(
  filters: AuditFilters,
  signal?: AbortSignal,
): Promise<Paginated<AuditEvent>> {
  return apiGet(
    `/api/v1/admin/audit${buildQuery({
      page: filters.page,
      pageSize: filters.pageSize,
      actor: filters.actor,
      entity: filters.entity,
      action: filters.action,
      from: filters.from,
      to: filters.to,
    })}`,
    { signal },
  )
}
