export type ProductGender = 'female' | 'male' | 'unisex'

export interface Brand {
  id: string
  name: string
  slug: string
  active: boolean
}

export interface Category {
  id: string
  name: string
  slug: string
  active: boolean
}

export interface ProductSummary {
  id: string
  name: string
  slug: string
  description: string | null
  gender: ProductGender
  imageUrl: string | null
  brand: Pick<Brand, 'id' | 'name' | 'slug'>
  category: Pick<Category, 'id' | 'name'>
  minPriceCop: number
  stockTotal: number
}

export interface ProductPresentation {
  id: string
  sku: string
  sizeMl: number
  priceCop: number
  stock: number
  active: boolean
}

export interface ProductDetail extends ProductSummary {
  active?: boolean
  presentations: ProductPresentation[]
}

export interface Pagination {
  page: number
  pageSize: number
  total: number
  totalPages: number
}

export interface Paginated<T> {
  data: T[]
  pagination: Pagination
}

export interface CatalogFilters {
  q?: string
  brandId?: string
  categoryId?: string
  gender?: ProductGender
  fragranceFamily?: string
  minPrice?: number
  maxPrice?: number
  sort?: 'relevance' | 'price_asc' | 'price_desc' | 'newest'
  page?: number
  pageSize?: number
}
