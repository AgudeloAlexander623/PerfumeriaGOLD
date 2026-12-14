import { useEffect, useState } from 'react'
import { fetchBrands, fetchCategories, fetchProducts } from '../features/catalog'
import { getHttpErrorMessage } from '../services/http'
import type {
  Brand,
  CatalogFilters,
  Category,
  Paginated,
  ProductSummary,
} from '../types/catalog'

type ProductRequestState = {
  key: string
  data: Paginated<ProductSummary> | null
  error: string | null
  loading: boolean
}

type TaxonomyRequestState = {
  attempt: number
  brands: Brand[]
  categories: Category[]
  error: string | null
}

/** Carga resultados con cancelación para evitar respuestas obsoletas de las consultas. */
export function useCatalog(filters: CatalogFilters) {
  const [retryIndex, setRetryIndex] = useState(0)
  const [filtersRetryIndex, setFiltersRetryIndex] = useState(0)
  const filtersKey = JSON.stringify(filters)
  const requestKey = `${filtersKey}:${retryIndex}`
  const [productState, setProductState] = useState<ProductRequestState>({
    key: '',
    data: null,
    error: null,
    loading: true,
  })
  const [taxonomyState, setTaxonomyState] = useState<TaxonomyRequestState>({
    attempt: -1,
    brands: [],
    categories: [],
    error: null,
  })

  useEffect(() => {
    const controller = new AbortController()

    void fetchProducts(filters, controller.signal)
      .then((data) => {
        setProductState({ key: requestKey, data, error: null, loading: false })
      })
      .catch((requestError: unknown) => {
        if (!controller.signal.aborted) {
          setProductState({
            key: requestKey,
            data: null,
            error: getHttpErrorMessage(requestError),
            loading: false,
          })
        }
      })

    return () => controller.abort()
  }, [filters, requestKey])

  useEffect(() => {
    const controller = new AbortController()

    void Promise.all([
      fetchBrands(controller.signal),
      fetchCategories(controller.signal),
    ])
      .then(([brandResults, categoryResults]) => {
        setTaxonomyState({
          attempt: filtersRetryIndex,
          brands: brandResults,
          categories: categoryResults,
          error: null,
        })
      })
      .catch((requestError: unknown) => {
        if (!controller.signal.aborted) {
          setTaxonomyState({
            attempt: filtersRetryIndex,
            brands: [],
            categories: [],
            error: getHttpErrorMessage(requestError),
          })
        }
      })

    return () => controller.abort()
  }, [filtersRetryIndex])

  const hasCurrentProducts = productState.key === requestKey
  const hasCurrentTaxonomies = taxonomyState.attempt === filtersRetryIndex

  return {
    products: hasCurrentProducts ? productState.data : null,
    brands: hasCurrentTaxonomies ? taxonomyState.brands : [],
    categories: hasCurrentTaxonomies ? taxonomyState.categories : [],
    isLoading: !hasCurrentProducts || productState.loading,
    error: hasCurrentProducts ? productState.error : null,
    filtersError: hasCurrentTaxonomies ? taxonomyState.error : null,
    retry: () => setRetryIndex((current) => current + 1),
    retryFilters: () => setFiltersRetryIndex((current) => current + 1),
  }
}
