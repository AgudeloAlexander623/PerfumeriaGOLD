import type { FastifyInstance, FastifyRequest } from 'fastify';
import { AppError } from '@perfumesgold/shared';
import type { CatalogClient } from '../clients/catalog.js';
import type { Actor } from '../domain/orders.js';
import type { OrdersRepository } from '../repositories/orders.js';
import { bodyHashOf } from '../repositories/orders.js';
import {
  addCartItemSchema,
  addressParamsSchema,
  addressSchema,
  adminOrderListQuerySchema,
  createOrderSchema,
  idempotencyKeySchema,
  itemParamsSchema,
  mergeCartSchema,
  orderListQuerySchema,
  orderParamsSchema,
  updateCartItemSchema,
  updateOrderStatusSchema,
} from '../schemas.js';
import {
  addToCart,
  cartWithPrices,
  checkout,
  mergeGuestCart,
  updateCartQuantity,
} from '../services/orders.js';

/**
 * Extrae el usuario del token validado.
 * El `user_id` nunca se acepta desde el cuerpo ni desde la URL (regla de seguridad).
 */
function userIdOf(request: FastifyRequest): string {
  const id = request.auth?.sub;

  if (!id) {
    throw new AppError('UNAUTHORIZED', 'Se requiere un token de acceso.', 401);
  }

  return id;
}

/** Construye el actor auditable sin guardar secretos ni el token completo. */
function actorOf(request: FastifyRequest): Actor {
  const userAgent = request.headers['user-agent'];
  const email = (request.auth as { email?: unknown } | null)?.email;

  return {
    id: userIdOf(request),
    ip: request.ip,
    ...(typeof userAgent === 'string' ? { userAgent } : {}),
    ...(typeof email === 'string' ? { email } : {}),
  };
}

/**
 * Lee la cabecera de idempotencia obligatoria en checkout y fusión.
 * Un UUID mal formado cae en el envelope de validación de ADR-0006.
 */
function idempotencyKeyOf(request: FastifyRequest): string {
  const value = request.headers['idempotency-key'];

  if (typeof value !== 'string' || value.length === 0) {
    throw new AppError(
      'IDEMPOTENCY_KEY_REQUIRED',
      'La cabecera Idempotency-Key es obligatoria.',
      400,
    );
  }

  return idempotencyKeySchema.parse(value);
}

/**
 * Registra las rutas de pedidos dentro de un plugin encapsulado.
 * El hook de autenticación no debe alcanzar `/health` ni las rutas públicas
 * del servicio, por eso se aísla en un contexto propio.
 */
export async function registerOrdersRoutes(
  app: FastifyInstance,
  repository: OrdersRepository,
  catalog: CatalogClient,
): Promise<void> {
  await app.register(async (scope) => {
    // Todo pedido exige token válido: el servicio no confía solo en el gateway.
    scope.addHook('preHandler', scope.authenticate);
    await registerProtectedOrdersRoutes(scope, repository, catalog);
  });
}

/** Declara carrito, direcciones, pedidos y administración ya autenticados. */
async function registerProtectedOrdersRoutes(
  app: FastifyInstance,
  repository: OrdersRepository,
  catalog: CatalogClient,
): Promise<void> {
  /** Devuelve el carrito con precios y disponibilidad vigentes. */
  app.get('/api/v1/cart', async (request) => {
    const cart = await repository.getCart(userIdOf(request));
    return cartWithPrices(cart, catalog);
  });

  /** Agrega una presentación o suma su cantidad si ya estaba en el carrito. */
  app.post('/api/v1/cart/items', async (request) => {
    const body = addCartItemSchema.parse(request.body);
    return addToCart(
      repository,
      catalog,
      userIdOf(request),
      body.presentationId,
      body.quantity,
    );
  });

  /** Cambia la cantidad de un ítem propio; cero lo elimina. */
  app.patch('/api/v1/cart/items/:itemId', async (request) => {
    const { itemId } = itemParamsSchema.parse(request.params);
    const body = updateCartItemSchema.parse(request.body);
    return updateCartQuantity(
      repository,
      catalog,
      userIdOf(request),
      itemId,
      body.quantity,
    );
  });

  /** Elimina un ítem propio; repetir la operación no revela ítems ajenos. */
  app.delete('/api/v1/cart/items/:itemId', async (request, reply) => {
    const { itemId } = itemParamsSchema.parse(request.params);
    await repository.removeItem(userIdOf(request), itemId);
    return reply.code(204).send();
  });

  /** Fusiona el carrito de invitado de forma idempotente (CU-15). */
  app.post('/api/v1/cart/merge', async (request) => {
    const body = mergeCartSchema.parse(request.body);
    return mergeGuestCart(
      repository,
      catalog,
      userIdOf(request),
      body.items,
      idempotencyKeyOf(request),
      bodyHashOf(body),
    );
  });

  /** Lista las direcciones propias, primero la principal. */
  app.get('/api/v1/addresses', async (request) =>
    repository.listAddresses(userIdOf(request)),
  );

  /** Crea una dirección propia y audita la acción. */
  app.post('/api/v1/addresses', async (request, reply) => {
    const body = addressSchema.parse(request.body);
    const address = await repository.createAddress(
      userIdOf(request),
      body,
      actorOf(request),
    );
    return reply.code(201).send(address);
  });

  /** Edita una dirección propia sin permitir cambiar el propietario. */
  app.patch('/api/v1/addresses/:addressId', async (request) => {
    const { addressId } = addressParamsSchema.parse(request.params);
    const body = addressSchema.parse(request.body);
    return repository.updateAddress(
      userIdOf(request),
      addressId,
      body,
      actorOf(request),
    );
  });

  /** Elimina una dirección propia; las copias de pedidos no se alteran. */
  app.delete('/api/v1/addresses/:addressId', async (request, reply) => {
    const { addressId } = addressParamsSchema.parse(request.params);
    await repository.deleteAddress(userIdOf(request), addressId);
    return reply.code(204).send();
  });

  /** Historial propio paginado (CU-18). */
  app.get('/api/v1/orders', async (request) => {
    const query = orderListQuerySchema.parse(request.query);
    return repository.listOrders(userIdOf(request), query.page, query.pageSize);
  });

  /** Checkout simulado: el cuerpo solo trae la dirección (CU-17). */
  app.post('/api/v1/orders', async (request, reply) => {
    const body = createOrderSchema.parse(request.body);
    const order = await checkout(
      repository,
      catalog,
      userIdOf(request),
      body.addressId,
      idempotencyKeyOf(request),
      bodyHashOf(body),
      actorOf(request),
    );
    return reply.code(201).send(order);
  });

  /** Detalle de un pedido propio; un pedido ajeno responde 404 (CU-19). */
  app.get('/api/v1/orders/:orderId', async (request) => {
    const { orderId } = orderParamsSchema.parse(request.params);
    const order = await repository.getOrder(userIdOf(request), orderId);

    if (!order) {
      throw new AppError('NOT_FOUND', 'El pedido no existe.', 404);
    }

    return order;
  });

  await app.register(async (admin) => {
    admin.addHook('preHandler', admin.requireRole('admin'));

    /** Consulta todos los pedidos con filtros combinados (CU-21). */
    admin.get('/api/v1/admin/orders', async (request) => {
      const filters = adminOrderListQuerySchema.parse(request.query);
      return repository.adminListOrders(filters);
    });

    /** Detalle administrativo sin filtro de propietario (CU-22). */
    admin.get('/api/v1/admin/orders/:orderId', async (request) => {
      const { orderId } = orderParamsSchema.parse(request.params);
      const order = await repository.adminGetOrder(orderId);

      if (!order) {
        throw new AppError('NOT_FOUND', 'El pedido no existe.', 404);
      }

      return order;
    });

    /** Avanza el estado con control de concurrencia optimista (CU-22). */
    admin.patch('/api/v1/admin/orders/:orderId/status', async (request) => {
      const { orderId } = orderParamsSchema.parse(request.params);
      const body = updateOrderStatusSchema.parse(request.body);
      return repository.updateStatus(
        orderId,
        body.expectedStatus,
        body.status,
        actorOf(request),
      );
    });
  });
}
