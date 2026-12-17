import { paginationQuerySchema } from '@perfumesgold/shared';
import { z } from 'zod';
/** Estados del pedido expuestos por CU-22. */
export const orderStatusSchema = z.enum([
    'paid',
    'preparing',
    'shipped',
    'delivered',
    'cancelled',
]);
/** Alta de un ítem del carrito; el `user_id` nunca viaja en el cuerpo. */
export const addCartItemSchema = z.object({
    presentationId: z.uuid(),
    quantity: z.number().int().min(1).max(100),
});
/** Actualización de cantidad; cero elimina el ítem según CU-13. */
export const updateCartItemSchema = z.object({
    quantity: z.number().int().min(0).max(100),
});
/** Fusión del carrito de invitado con topes de cantidad. */
export const mergeCartSchema = z.object({
    items: z
        .array(z.object({
        presentationId: z.uuid(),
        quantity: z.number().int().min(1).max(100),
    }))
        .min(1)
        .max(100),
});
/** Dirección de envío del usuario. */
export const addressSchema = z.object({
    recipientName: z.string().trim().min(2).max(150),
    phone: z.string().trim().min(6).max(20),
    department: z.string().trim().min(2).max(80),
    city: z.string().trim().min(2).max(80),
    street: z.string().trim().min(3).max(200),
    references: z.string().trim().max(1000).optional(),
    primary: z.boolean().optional(),
});
/** Checkout: solo se acepta la dirección; precios y totales salen del servidor. */
export const createOrderSchema = z.object({
    addressId: z.uuid(),
});
/** Historial propio paginado. */
export const orderListQuerySchema = paginationQuerySchema;
/** Filtros administrativos de pedidos. */
export const adminOrderListQuerySchema = paginationQuerySchema.extend({
    status: orderStatusSchema.optional(),
    from: z.iso.datetime().optional(),
    to: z.iso.datetime().optional(),
    orderNumber: z.string().trim().max(40).optional(),
    customerEmail: z.email().optional(),
});
/** Cambio de estado con control de concurrencia. */
export const updateOrderStatusSchema = z.object({
    expectedStatus: orderStatusSchema,
    status: orderStatusSchema,
});
/** Filtros de auditoría local. */
export const auditQuerySchema = paginationQuerySchema.extend({
    actor: z.uuid().optional(),
    entity: z.string().trim().max(50).optional(),
    action: z.string().trim().max(50).optional(),
    from: z.iso.datetime().optional(),
    to: z.iso.datetime().optional(),
});
/** Identificadores UUID de la URL, con nombre propio por recurso. */
export const itemParamsSchema = z.object({ itemId: z.uuid() });
export const addressParamsSchema = z.object({ addressId: z.uuid() });
export const orderParamsSchema = z.object({ orderId: z.uuid() });
/** Cabecera obligatoria de idempotencia de ADR-0006. */
export const idempotencyKeySchema = z.uuid();
//# sourceMappingURL=schemas.js.map