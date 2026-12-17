import type { PaginationQuery } from '@perfumesgold/shared';
/** Marca visible en filtros y tarjetas de producto. */
export interface Brand {
    id: string;
    name: string;
    slug: string;
    active: boolean;
}
/** Familia olfativa: se expone públicamente como `category` en la beta. */
export interface Category {
    id: string;
    name: string;
    slug: string;
    active: boolean;
}
/** Datos de la petición que se auditan sin almacenar secretos. */
export interface AuditActor {
    id: string;
    ip?: string | undefined;
    userAgent?: string | undefined;
}
/** Presentación vendible de un producto. `stock` llega del contrato de BD. */
export interface Presentation {
    id: string;
    sku: string;
    sizeMl: number;
    priceCop: number;
    stock: number;
    active: boolean;
}
/** Tarjeta del catálogo con precio de referencia y stock agregado. */
export interface ProductSummary {
    id: string;
    name: string;
    slug: string;
    description: string | null;
    gender: 'female' | 'male' | 'unisex';
    imageUrl: string | null;
    brand: Pick<Brand, 'id' | 'name' | 'slug'>;
    category: Pick<Category, 'id' | 'name'>;
    minPriceCop: number;
    stockTotal: number;
}
/** Detalle público con todas las presentaciones. */
export interface ProductDetail extends ProductSummary {
    active: boolean;
    presentations: Presentation[];
}
/** Datos que `orders` necesita para validar y enriquecer su carrito. */
export interface PresentationAvailability {
    id: string;
    productId: string;
    productName: string;
    brandName: string;
    sku: string;
    sizeMl: number;
    priceCop: number;
    stock: number;
    active: boolean;
}
/** Filtros públicos del catálogo definidos en CU-07 y CU-08. */
export interface CatalogFilters extends PaginationQuery {
    q?: string | undefined;
    brandId?: string | undefined;
    categoryId?: string | undefined;
    gender?: 'female' | 'male' | 'unisex' | undefined;
    fragranceFamily?: string | undefined;
    minPrice?: number | undefined;
    maxPrice?: number | undefined;
    sort?: 'relevance' | 'price_asc' | 'price_desc' | 'newest' | undefined;
}
/** Evento append-only de auditoría; debe crearse en la misma transacción. */
export interface AuditInput {
    actorId: string;
    action: string;
    entity: string;
    entityId: string;
    summary: string;
    ip?: string | undefined;
    userAgent?: string | undefined;
}
/** Datos de creación de una presentación. */
export interface PresentationInput {
    id?: string | undefined;
    sku: string;
    sizeMl: 30 | 50 | 100;
    priceCop: number;
    stock: number;
    active?: boolean | undefined;
}
/** Datos de creación de un producto y sus presentaciones. */
export interface ProductInput {
    name: string;
    slug: string;
    description?: string | undefined;
    gender: 'female' | 'male' | 'unisex';
    imageUrl?: string | undefined;
    brandId: string;
    categoryId: string;
    presentations: PresentationInput[];
}
/** Actualización parcial de producto; `active` sustituye un endpoint redundante. */
export interface ProductUpdate {
    name?: string | undefined;
    slug?: string | undefined;
    description?: string | undefined;
    gender?: 'female' | 'male' | 'unisex' | undefined;
    imageUrl?: string | undefined;
    brandId?: string | undefined;
    categoryId?: string | undefined;
    active?: boolean | undefined;
    presentations?: Array<PresentationInput & {
        id: string;
    }> | undefined;
}
/** Datos de marca o categoría compartidos por CU-25. */
export interface TaxonomyInput {
    name?: string | undefined;
    slug?: string | undefined;
    active?: boolean | undefined;
}
/** Filtros de la auditoría local descrita en CU-23. */
export interface AuditFilters extends PaginationQuery {
    actor?: string | undefined;
    entity?: string | undefined;
    action?: string | undefined;
    from?: string | undefined;
    to?: string | undefined;
}
