export type ProductSummary = {
  id: string
  name: string
  slug: string
  description: string | null
  gender: 'female' | 'male' | 'unisex'
  imageUrl: string | null
  brand: { id: string; name: string; slug: string }
  category: { id: string; name: string }
  minPriceCop: number
  stockTotal: number
}

export type ProductListResponse = {
  data: ProductSummary[]
  pagination: {
    page: number
    pageSize: number
    total: number
    totalPages: number
  }
}
