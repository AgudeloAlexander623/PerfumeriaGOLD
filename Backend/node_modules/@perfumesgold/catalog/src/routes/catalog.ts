import { timingSafeEqual } from 'node:crypto';
import type {
  FastifyInstance,
  FastifyReply,
  FastifyRequest,
  preHandlerHookHandler,
} from 'fastify';
import { AppError } from '@perfumesgold/shared';
import type { AuditActor } from '../domain/catalog.js';
import type { CatalogRepository } from '../repositories/catalog.js';
import {
  auditQuerySchema,
  brandParamsSchema,
  categoryParamsSchema,
  createProductSchema,
  idsQuerySchema,
  productListQuerySchema,
  productParamsSchema,
  releaseStockSchema,
  reserveStockSchema,
  taxonomySchema,
  taxonomyUpdateSchema,
  updateProductSchema,
} from '../schemas.js';

/**
 * Compara secretos en tiempo constante para no filtrar el token interno
 * mediante diferencias de respuesta.
 */
function secretsEqual(left: string, right: string): boolean {
  const a = Buffer.from(left);
  const b = Buffer.from(right);
  return a.length === b.length && timingSafeEqual(a, b);
}

/**
 * Protege las rutas servicio-a-servicio con el secreto compartido.
 * Se aplica antes de cualquier consulta para no exponer stock ni auditorÃ­a.
 */
function internalGuard(expected: string): preHandlerHookHandler {
  return async (request) => {
    const provided = request.headers['x-internal-token'];

    if (
      typeof provided !== 'string' ||
      !secretsEqual(provided, expected)
    ) {
      throw new AppError('FORBIDDEN', 'Llamada interna no autorizada.', 403);
    }
  };
}

/**
 * Extrae el actor de los claims validados por el gateway.
 * El identificador nunca se toma del cuerpo, segÃºn las reglas de seguridad.
 */
function actorOf(request: FastifyRequest): AuditActor {
  const id = (request as any).auth?.sub;

  if (!id) {
    throw new AppError('UNAUTHORIZED', 'Se requiere un token de acceso.', 401);
  }

  const userAgent = request.headers['user-agent'];
  return {
    id,
    ip: request.ip,
    ...(typeof userAgent === 'string' ? { userAgent } : {}),
  };
}

/**
 * Registra las rutas pÃºblicas, administrativas e internas del catÃ¡logo.
 * La separaciÃ³n de scopes evita repetir guards en cada handler.
 */
export async function registerCatalogRoutes(
  app: FastifyInstance,
  repository: CatalogRepository,
  internalToken: string,
): Promise<void> {
  /** Lista productos activos con filtros y paginaciÃ³n. */
  app.get('/api/v1/products', async (request) => {
    const query = productListQuerySchema.parse(request.query);
    return repository.listProducts(query);
  });

  /** Devuelve el detalle pÃºblico de un producto activo. */
  app.get('/api/v1/products/:productId', async (request, reply) => {
    const { productId } = productParamsSchema.parse(request.params);
    const product = await repository.getProduct(productId);

    if (!product) {
      throw new AppError('NOT_FOUND', 'El producto no existe.', 404);
    }

    return reply.send(product);
  });

  /** Lista marcas activas para los filtros del catÃ¡logo. */
  app.get('/api/v1/brands', async () => repository.listBrands());

  /** Lista familias olfativas activas como categorÃ­as pÃºblicas. */
  app.get('/api/v1/categories', async () => repository.listCategories());

  await app.register(async (admin) => {
    // El servicio valida el token por sÃ­ mismo: no confÃ­a solo en el gateway.
    admin.addHook('preHandler', (admin as any).authenticate);
    admin.addHook('preHandler', (admin as any).requireRole('admin'));

    /** Lista productos para administraciÃ³n, incluidos los inactivos. */
    admin.get('/api/v1/admin/products', async (request) => {
      const query = productListQuerySchema.parse(request.query);
      return repository.listAdminProducts(query);
    });

    /** Crea un producto con sus presentaciones y auditorÃ­a. */
    admin.post('/api/v1/admin/products', async (request, reply) => {
      const body = createProductSchema.parse(request.body);
      const product = await repository.createProduct(body, actorOf(request));
      return reply.code(201).send(product);
    });

    /** Actualiza un producto o el stock de sus presentaciones. */
    admin.patch('/api/v1/admin/products/:productId', async (request) => {
      const { productId } = productParamsSchema.parse(request.params);
      const body = updateProductSchema.parse(request.body);
      return repository.updateProduct(productId, body, actorOf(request));
    });

    /** Desactiva un producto sin borrarlo fÃ­sicamente (CU-20). */
    admin.delete('/api/v1/admin/products/:productId', async (request, reply) => {
      const { productId } = productParamsSchema.parse(request.params);
      await repository.updateProduct(productId, { active: false }, actorOf(request));
      return reply.code(204).send();
    });

    /** Lista marcas para el panel administrativo, incluidas las inactivas. */
    admin.get('/api/v1/admin/brands', async () => {
      const brands = await repository.listAdminBrands();
      return { data: brands };
    });

    /** Crea una marca. */
    admin.post('/api/v1/admin/brands', async (request, reply) => {
      const brand = await repository.createBrand(
        taxonomySchema.parse(request.body),
        actorOf(request),
      );
      return reply.code(201).send(brand);
    });

    /** Edita o desactiva una marca; el borrado fÃ­sico se dejÃ³ fuera (CU-25). */
    admin.patch('/api/v1/admin/brands/:brandId', async (request) => {
      const { brandId } = brandParamsSchema.parse(request.params);
      return repository.updateBrand(
        brandId,
        taxonomyUpdateSchema.parse(request.body),
        actorOf(request),
      );
    });

    /** Consulta la auditoría del catálogo (CU-23). */
    admin.get('/api/v1/admin/audit', async (request) => {
      const query = auditQuerySchema.parse(request.query);
      return repository.listAudit(query);
    });

    /** Lista categorías para el panel administrativo, incluidas las inactivas. */
    admin.get('/api/v1/admin/categories', async () => {
      const categories = await repository.listAdminCategories();
      return { data: categories };
    });

    /** Crea una categorÃ­a. */
    admin.post('/api/v1/admin/categories', async (request, reply) => {
      const category = await repository.createCategory(
        taxonomySchema.parse(request.body),
        actorOf(request),
      );
      return reply.code(201).send(category);
    });

    /** Edita o desactiva una categorÃ­a. */
    admin.patch('/api/v1/admin/categories/:categoryId', async (request) => {
      const { categoryId } = categoryParamsSchema.parse(request.params);
      return repository.updateCategory(
        categoryId,
        taxonomyUpdateSchema.parse(request.body),
        actorOf(request),
      );
    });
  });

  await app.register(async (internal) => {
    internal.addHook('preHandler', internalGuard(internalToken));

    /** Devuelve a `orders` precio, stock y estado de varias presentaciones. */
    internal.get('/internal/v1/presentations', async (request) => {
      const { ids } = idsQuerySchema.parse(request.query);
      return {
        data: await repository.getAvailablePresentations(ids),
      };
    });

    /** Descuenta stock en una transacciÃ³n durante el checkout. */
    internal.post('/internal/v1/stock/reservations', async (request, reply) => {
      const body = reserveStockSchema.parse(request.body);
      await repository.reserveStock(body.items, {
        orderId: body.orderId,
        actorId: body.actorId,
      });
      return reply.code(204).send();
    });

    /** Libera stock si la creaciÃ³n del pedido falla despuÃ©s de reservarlo. */
    internal.post('/internal/v1/stock/releases', async (request, reply) => {
      const body = releaseStockSchema.parse(request.body);
      await repository.releaseStock(body.items, {
        orderId: body.orderId,
        actorId: body.actorId,
      });
      return reply.code(204).send();
    });

    /**
     * Expone la auditorÃ­a local al gateway autorizado (CU-23).
     * El rol se vuelve a exigir aquÃ­ para defender el servicio si se expone.
     */
    internal.get(
      '/internal/v1/audit',
      {
        preHandler: [(internal as any).authenticate, (internal as any).requireRole('admin')],
      },
      async (request) => {
        const query = auditQuerySchema.parse(request.query);
        return repository.listAudit(query);
      },
    );
  });
}
