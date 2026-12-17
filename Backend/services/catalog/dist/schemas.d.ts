import { z } from 'zod';
/** Filtros públicos y de administración del catálogo. */
export declare const productListQuerySchema: any;
/** Identificadores de recursos en la URL. */
export declare const productParamsSchema: z.ZodObject<{
    productId: z.ZodUUID;
}, z.core.$strip>;
export declare const brandParamsSchema: z.ZodObject<{
    brandId: z.ZodUUID;
}, z.core.$strip>;
export declare const categoryParamsSchema: z.ZodObject<{
    categoryId: z.ZodUUID;
}, z.core.$strip>;
/** Lista de identificadores separada por comas para validación interna. */
export declare const idsQuerySchema: z.ZodObject<{
    ids: z.ZodPipe<z.ZodPipe<z.ZodString, z.ZodTransform<string[], string>>, z.ZodArray<z.ZodUUID>>;
}, z.core.$strip>;
/** Presentación enviada desde administración. */
export declare const presentationInputSchema: z.ZodObject<{
    id: z.ZodOptional<z.ZodUUID>;
    sku: z.ZodString;
    sizeMl: z.ZodUnion<readonly [z.ZodLiteral<30>, z.ZodLiteral<50>, z.ZodLiteral<100>]>;
    priceCop: z.ZodNumber;
    stock: z.ZodNumber;
    active: z.ZodOptional<z.ZodBoolean>;
}, z.core.$strip>;
export declare const imageUrlSchema: z.ZodString;
/** Creación de producto con al menos una presentación. */
export declare const createProductSchema: z.ZodObject<{
    name: z.ZodString;
    slug: z.ZodString;
    description: z.ZodOptional<z.ZodString>;
    gender: z.ZodEnum<{
        female: "female";
        male: "male";
        unisex: "unisex";
    }>;
    imageUrl: z.ZodOptional<z.ZodString>;
    brandId: z.ZodUUID;
    categoryId: z.ZodUUID;
    presentations: z.ZodArray<z.ZodObject<{
        id: z.ZodOptional<z.ZodUUID>;
        sku: z.ZodString;
        sizeMl: z.ZodUnion<readonly [z.ZodLiteral<30>, z.ZodLiteral<50>, z.ZodLiteral<100>]>;
        priceCop: z.ZodNumber;
        stock: z.ZodNumber;
        active: z.ZodOptional<z.ZodBoolean>;
    }, z.core.$strip>>;
}, z.core.$strip>;
/** Presentación existente: en actualización el identificador es obligatorio. */
export declare const updatePresentationInputSchema: z.ZodObject<{
    sku: z.ZodString;
    sizeMl: z.ZodUnion<readonly [z.ZodLiteral<30>, z.ZodLiteral<50>, z.ZodLiteral<100>]>;
    priceCop: z.ZodNumber;
    stock: z.ZodNumber;
    active: z.ZodOptional<z.ZodBoolean>;
    id: z.ZodUUID;
}, z.core.$strip>;
/** Actualización parcial; no se permite cambiar el identificador. */
export declare const updateProductSchema: z.ZodObject<{
    name: z.ZodOptional<z.ZodString>;
    slug: z.ZodOptional<z.ZodString>;
    description: z.ZodOptional<z.ZodOptional<z.ZodString>>;
    gender: z.ZodOptional<z.ZodEnum<{
        female: "female";
        male: "male";
        unisex: "unisex";
    }>>;
    imageUrl: z.ZodOptional<z.ZodOptional<z.ZodString>>;
    brandId: z.ZodOptional<z.ZodUUID>;
    categoryId: z.ZodOptional<z.ZodUUID>;
    active: z.ZodOptional<z.ZodBoolean>;
    presentations: z.ZodOptional<z.ZodArray<z.ZodObject<{
        sku: z.ZodString;
        sizeMl: z.ZodUnion<readonly [z.ZodLiteral<30>, z.ZodLiteral<50>, z.ZodLiteral<100>]>;
        priceCop: z.ZodNumber;
        stock: z.ZodNumber;
        active: z.ZodOptional<z.ZodBoolean>;
        id: z.ZodUUID;
    }, z.core.$strip>>>;
}, z.core.$strip>;
/** Marca o categoría administrable. */
export declare const taxonomySchema: z.ZodObject<{
    name: z.ZodString;
    slug: z.ZodOptional<z.ZodString>;
    active: z.ZodOptional<z.ZodBoolean>;
}, z.core.$strip>;
/**
 * Edición parcial de marca o categoría.
 * El nombre solo es obligatorio al crear; desactivar no debe exigirlo.
 */
export declare const taxonomyUpdateSchema: z.ZodObject<{
    name: z.ZodOptional<z.ZodString>;
    slug: z.ZodOptional<z.ZodOptional<z.ZodString>>;
    active: z.ZodOptional<z.ZodOptional<z.ZodBoolean>>;
}, z.core.$strip>;
/** Reserva de stock enviada por `orders` durante el checkout. */
export declare const reserveStockSchema: z.ZodObject<{
    orderId: z.ZodUUID;
    actorId: z.ZodUUID;
    items: z.ZodArray<z.ZodObject<{
        presentationId: z.ZodUUID;
        quantity: z.ZodNumber;
    }, z.core.$strip>>;
}, z.core.$strip>;
/** Compensación de stock con la misma forma que la reserva. */
export declare const releaseStockSchema: z.ZodObject<{
    orderId: z.ZodUUID;
    actorId: z.ZodUUID;
    items: z.ZodArray<z.ZodObject<{
        presentationId: z.ZodUUID;
        quantity: z.ZodNumber;
    }, z.core.$strip>>;
}, z.core.$strip>;
/** Filtros de auditoría local. */
export declare const auditQuerySchema: any;
