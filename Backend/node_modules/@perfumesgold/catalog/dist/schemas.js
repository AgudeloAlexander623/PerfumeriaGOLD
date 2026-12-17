import { paginationQuerySchema } from '@perfumesgold/shared';
import { z } from 'zod';
/** Filtros públicos y de administración del catálogo. */
export const productListQuerySchema = paginationQuerySchema.extend({
    q: z.string().trim().max(100).optional(),
    brandId: z.uuid().optional(),
    categoryId: z.uuid().optional(),
    gender: z.enum(['female', 'male', 'unisex']).optional(),
    fragranceFamily: z.string().trim().max(80).optional(),
    minPrice: z.coerce.number().int().min(0).optional(),
    maxPrice: z.coerce.number().int().min(0).optional(),
    sort: z
        .enum(['relevance', 'price_asc', 'price_desc', 'newest'])
        .default('relevance'),
});
/** Identificadores de recursos en la URL. */
export const productParamsSchema = z.object({ productId: z.uuid() });
export const brandParamsSchema = z.object({ brandId: z.uuid() });
export const categoryParamsSchema = z.object({ categoryId: z.uuid() });
/** Lista de identificadores separada por comas para validación interna. */
export const idsQuerySchema = z.object({
    ids: z
        .string()
        .min(1)
        .transform((value) => value.split(',').filter(Boolean))
        .pipe(z.array(z.uuid()).max(100)),
});
/** Presentación enviada desde administración. */
export const presentationInputSchema = z.object({
    id: z.uuid().optional(),
    sku: z.string().trim().min(3).max(50),
    sizeMl: z.union([z.literal(30), z.literal(50), z.literal(100)]),
    priceCop: z.number().min(0),
    stock: z.number().int().min(0),
    active: z.boolean().optional(),
});
/** Imagen compatible: URL corta o data URL base64 de un archivo de imagen. */
const IMAGE_DATA_URL_PATTERN = /^data:image\/(?:png|jpeg|webp|gif);base64,[A-Za-z0-9+/]+={0,2}$/;
function isHttpImageUrl(value) {
    if (value.length > 500) {
        return false;
    }
    try {
        const url = new URL(value);
        return url.protocol === 'http:' || url.protocol === 'https:';
    }
    catch {
        return false;
    }
}
export const imageUrlSchema = z
    .string()
    .trim()
    .max(900_000, 'La imagen es demasiado grande.')
    .refine((value) => isHttpImageUrl(value) || IMAGE_DATA_URL_PATTERN.test(value), 'La imagen debe ser una URL válida o un archivo PNG, JPEG, WEBP o GIF.');
/** Creación de producto con al menos una presentación. */
export const createProductSchema = z.object({
    name: z.string().trim().min(2).max(150),
    slug: z
        .string()
        .trim()
        .min(2)
        .max(170)
        .regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/, 'El slug solo admite letras, números y guiones.'),
    description: z.string().trim().max(2000).optional(),
    gender: z.enum(['female', 'male', 'unisex']),
    imageUrl: imageUrlSchema.optional(),
    brandId: z.uuid(),
    categoryId: z.uuid(),
    presentations: z.array(presentationInputSchema).min(1).max(3),
});
/** Presentación existente: en actualización el identificador es obligatorio. */
export const updatePresentationInputSchema = presentationInputSchema.extend({
    id: z.uuid(),
});
/** Actualización parcial; no se permite cambiar el identificador. */
export const updateProductSchema = createProductSchema
    .omit({ presentations: true })
    .partial()
    .extend({
    active: z.boolean().optional(),
    presentations: z
        .array(updatePresentationInputSchema)
        .min(1)
        .max(3)
        .optional(),
})
    .refine((value) => Object.keys(value).length > 0, {
    message: 'Debe enviar al menos un campo para actualizar.',
});
/** Marca o categoría administrable. */
export const taxonomySchema = z.object({
    name: z.string().trim().min(2).max(100),
    slug: z
        .string()
        .trim()
        .min(2)
        .max(120)
        .regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/, 'El slug solo admite letras, números y guiones.')
        .optional(),
    active: z.boolean().optional(),
});
/**
 * Edición parcial de marca o categoría.
 * El nombre solo es obligatorio al crear; desactivar no debe exigirlo.
 */
export const taxonomyUpdateSchema = taxonomySchema
    .partial()
    .refine((value) => Object.keys(value).length > 0, {
    message: 'Debe enviar al menos un campo para actualizar.',
});
/** Reserva de stock enviada por `orders` durante el checkout. */
export const reserveStockSchema = z.object({
    orderId: z.uuid(),
    actorId: z.uuid(),
    items: z
        .array(z.object({
        presentationId: z.uuid(),
        quantity: z.number().int().positive().max(100),
    }))
        .min(1)
        .max(100),
});
/** Compensación de stock con la misma forma que la reserva. */
export const releaseStockSchema = reserveStockSchema;
/** Filtros de auditoría local. */
export const auditQuerySchema = paginationQuerySchema.extend({
    actor: z.uuid().optional(),
    entity: z.string().trim().max(50).optional(),
    action: z.string().trim().max(50).optional(),
    from: z.iso.datetime().optional(),
    to: z.iso.datetime().optional(),
});
//# sourceMappingURL=schemas.js.map