import type {
  Brand,
  Category,
  Paginated,
  ProductDetail,
  ProductGender,
  ProductPresentation,
} from './catalog'

/** Producto del panel administrativo: incluye inactivos y estado explícito. */
export interface AdminProduct extends Omit<ProductDetail, 'active'> {
  active: boolean
}

/** Presentación enviada al crear un producto. */
export interface AdminPresentationInput {
  sku: string
  sizeMl: 30 | 50 | 100
  priceCop: number
  stock: number
  active?: boolean
}

/** Presentación existente enviada en una actualización parcial. */
export interface AdminPresentationUpdate extends AdminPresentationInput {
  id: string
}

/** Cuerpo admitido por POST /api/v1/admin/products. */
export interface AdminProductInput {
  name: string
  slug: string
  description?: string
  gender: ProductGender
  imageUrl?: string
  brandId: string
  categoryId: string
  presentations: AdminPresentationInput[]
}

/** Cuerpo admitido por PATCH /api/v1/admin/products/:productId. */
export interface AdminProductUpdate {
  name?: string
  slug?: string
  description?: string
  gender?: ProductGender
  imageUrl?: string
  brandId?: string
  categoryId?: string
  active?: boolean
  presentations?: AdminPresentationUpdate[]
}

/** Evento de auditoría expuesto al panel administrativo. */
export interface AuditEvent {
  id: string
  actorId: string
  action: string
  entity: string
  entityId: string
  summary: string
  ip: string | null
  userAgent: string | null
  createdAt: string
}

/** Filtros aceptados por GET /api/v1/admin/audit. */
export interface AuditFilters {
  page?: number
  pageSize?: number
  actor?: string
  entity?: string
  action?: string
  from?: string
  to?: string
}

/** Respuesta de los catálogos administrativos de marcas y categorías. */
export interface AdminTaxonomies {
  brands: Brand[]
  categories: Category[]
}

/** Producto con presentaciones tal como lo devuelve el catálogo. */
export type AdminProductPresentation = ProductPresentation

export type AdminProductsPage = Paginated<AdminProduct>
