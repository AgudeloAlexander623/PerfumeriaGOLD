import { apiGet } from '../../services/http'
import type { ProductListResponse } from '../../types/catalog'

export async function listProducts(
  searchTerm: string,
  signal?: AbortSignal,
): Promise<ProductListResponse> {
  const params = new URLSearchParams({ page: '1', pageSize: '6', sort: 'relevance' })
  const query = searchTerm.trim()
  if (query) params.set('q', query)

  return apiGet<ProductListResponse>(`/api/v1/products?${params.toString()}`, { signal })
}
