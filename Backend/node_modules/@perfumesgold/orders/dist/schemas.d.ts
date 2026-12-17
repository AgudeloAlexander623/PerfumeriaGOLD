import { z } from 'zod';
/** Estados del pedido expuestos por CU-22. */
export declare const orderStatusSchema: z.ZodEnum<{
    cancelled: "cancelled";
    delivered: "delivered";
    paid: "paid";
    preparing: "preparing";
    shipped: "shipped";
}>;
/** Alta de un ítem del carrito; el `user_id` nunca viaja en el cuerpo. */
export declare const addCartItemSchema: z.ZodObject<{
    presentationId: z.ZodUUID;
    quantity: z.ZodNumber;
}, z.core.$strip>;
/** Actualización de cantidad; cero elimina el ítem según CU-13. */
export declare const updateCartItemSchema: z.ZodObject<{
    quantity: z.ZodNumber;
}, z.core.$strip>;
/** Fusión del carrito de invitado con topes de cantidad. */
export declare const mergeCartSchema: z.ZodObject<{
    items: z.ZodArray<z.ZodObject<{
        presentationId: z.ZodUUID;
        quantity: z.ZodNumber;
    }, z.core.$strip>>;
}, z.core.$strip>;
/** Dirección de envío del usuario. */
export declare const addressSchema: z.ZodObject<{
    recipientName: z.ZodString;
    phone: z.ZodString;
    department: z.ZodString;
    city: z.ZodString;
    street: z.ZodString;
    references: z.ZodOptional<z.ZodString>;
    primary: z.ZodOptional<z.ZodBoolean>;
}, z.core.$strip>;
/** Checkout: solo se acepta la dirección; precios y totales salen del servidor. */
export declare const createOrderSchema: z.ZodObject<{
    addressId: z.ZodUUID;
}, z.core.$strip>;
/** Historial propio paginado. */
export declare const orderListQuerySchema: any;
/** Filtros administrativos de pedidos. */
export declare const adminOrderListQuerySchema: any;
/** Cambio de estado con control de concurrencia. */
export declare const updateOrderStatusSchema: z.ZodObject<{
    expectedStatus: z.ZodEnum<{
        cancelled: "cancelled";
        delivered: "delivered";
        paid: "paid";
        preparing: "preparing";
        shipped: "shipped";
    }>;
    status: z.ZodEnum<{
        cancelled: "cancelled";
        delivered: "delivered";
        paid: "paid";
        preparing: "preparing";
        shipped: "shipped";
    }>;
}, z.core.$strip>;
/** Filtros de auditoría local. */
export declare const auditQuerySchema: any;
/** Identificadores UUID de la URL, con nombre propio por recurso. */
export declare const itemParamsSchema: z.ZodObject<{
    itemId: z.ZodUUID;
}, z.core.$strip>;
export declare const addressParamsSchema: z.ZodObject<{
    addressId: z.ZodUUID;
}, z.core.$strip>;
export declare const orderParamsSchema: z.ZodObject<{
    orderId: z.ZodUUID;
}, z.core.$strip>;
/** Cabecera obligatoria de idempotencia de ADR-0006. */
export declare const idempotencyKeySchema: z.ZodUUID;
