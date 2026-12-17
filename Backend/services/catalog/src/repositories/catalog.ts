import {
  AppError,
  offsetOf,
  paginationOf,
  type Db,
  type DbQueryable,
  type Paginated,
} from '@perfumesgold/shared';
import type {
  AuditActor,
  AuditFilters,
  AuditInput,
  Brand,
  CatalogFilters,
  Category,
  Presentation,
  PresentationAvailability,
  PresentationInput,
  ProductDetail,
  ProductInput,
  ProductSummary,
  ProductUpdate,
  TaxonomyInput,
} from '../domain/catalog.js';

type BrandRow = { id: string; nombre: string; slug: string; activa: boolean };
type CategoryRow = { id: string; nombre: string; slug: string; activa: boolean };
type PresentationRow = {
  id: string;
  sku: string;
  tamano_ml: number;
  precio_cop: string;
  stock: number;
  activa: boolean;
  producto_id?: string;
  product_name?: string;
  brand_name?: string;
};
type ProductRow = {
  id: string;
  nombre: string;
  slug: string;
  descripcion: string | null;
  genero: string;
  url_imagen: string | null;
  activo?: boolean;
  brand_id: string;
  brand_name: string;
  brand_slug: string;
  category_id: string;
  category_name: string;
  min_price_cop: string | null;
  stock_total: number;
};
type CountRow = { total: number };
type AuditRow = {
  id: string;
  actor_id: string;
  action: string;
  entity: string;
  entity_id: string;
  summary: string;
  ip: string | null;
  user_agent: string | null;
  created_at: Date;
};

/** Repositorio de catálogo: la única capa que conoce SQL de `catalog_db`. */
export interface CatalogRepository {
  listProducts(filters: CatalogFilters): Promise<Paginated<ProductSummary>>;
  getProduct(id: string): Promise<ProductDetail | null>;
  listBrands(): Promise<Brand[]>;
  listCategories(): Promise<Category[]>;
  listAdminBrands(): Promise<Brand[]>;
  listAdminCategories(): Promise<Category[]>;
  getAvailablePresentations(ids: string[]): Promise<PresentationAvailability[]>;
  reserveStock(
    items: Array<{ presentationId: string; quantity: number }>,
    context: { orderId: string; actorId: string },
  ): Promise<void>;
  releaseStock(
    items: Array<{ presentationId: string; quantity: number }>,
    context: { orderId: string; actorId: string },
  ): Promise<void>;
  listAdminProducts(filters: CatalogFilters): Promise<Paginated<ProductDetail>>;
  createProduct(input: ProductInput, actor: AuditActor): Promise<ProductDetail>;
  updateProduct(id: string, input: ProductUpdate, actor: AuditActor): Promise<ProductDetail>;
  createBrand(input: TaxonomyInput, actor: AuditActor): Promise<Brand>;
  updateBrand(id: string, input: TaxonomyInput, actor: AuditActor): Promise<Brand>;
  createCategory(input: TaxonomyInput, actor: AuditActor): Promise<Category>;
  updateCategory(id: string, input: TaxonomyInput, actor: AuditActor): Promise<Category>;
  listAudit(filters: AuditFilters): Promise<Paginated<AuditEvent>>;
}

/** Evento de auditoría devuelto al panel administrativo. */
export interface AuditEvent {
  id: string;
  actorId: string;
  action: string;
  entity: string;
  entityId: string;
  summary: string;
  ip: string | null;
  userAgent: string | null;
  createdAt: string;
}

const SORT_SQL = {
  relevance: 'p.nombre ASC',
  price_asc: 'min_price_cop ASC NULLS LAST',
  price_desc: 'min_price_cop DESC NULLS LAST',
  newest: 'p.creado_en DESC',
} as const;

/**
 * Convierte el género público al valor CHECK de la base de datos.
 * Se centraliza para no repetir traducciones contradictorias.
 */
function toDbGender(gender: ProductInput['gender']): string {
  return gender === 'female' ? 'mujer' : gender === 'male' ? 'hombre' : 'unisex';
}

/**
 * Convierte el género almacenado al valor del contrato público.
 * El catálogo nunca expone los valores internos en español.
 */
function fromDbGender(gender: string): ProductSummary['gender'] {
  return gender === 'mujer' ? 'female' : gender === 'hombre' ? 'male' : 'unisex';
}

/** Mapea una fila de marca a camelCase sin exponer columnas internas. */
function brandFrom(row: BrandRow): Brand {
  return {
    id: row.id,
    name: row.nombre,
    slug: row.slug,
    active: row.activa,
  };
}

/** Mapea una fila de familia olfativa al recurso público `category`. */
function categoryFrom(row: CategoryRow): Category {
  return {
    id: row.id,
    name: row.nombre,
    slug: row.slug,
    active: row.activa,
  };
}

/** Mapea una presentación y convierte `NUMERIC` a número para el frontend. */
function presentationFrom(row: PresentationRow): Presentation {
  return {
    id: row.id,
    sku: row.sku,
    sizeMl: row.tamano_ml,
    priceCop: Number(row.precio_cop),
    stock: row.stock,
    active: row.activa,
  };
}

/** Mapea una fila agregada de producto a la tarjeta pública del catálogo. */
function summaryFrom(row: ProductRow): ProductSummary {
  return {
    id: row.id,
    name: row.nombre,
    slug: row.slug,
    description: row.descripcion,
    gender: fromDbGender(row.genero),
    imageUrl: row.url_imagen,
    brand: { id: row.brand_id, name: row.brand_name, slug: row.brand_slug },
    category: { id: row.category_id, name: row.category_name },
    minPriceCop: Number(row.min_price_cop ?? 0),
    stockTotal: row.stock_total,
  };
}

/** Mapea una presentación enriquecida usada por `orders` en el carrito. */
function availabilityFrom(row: PresentationRow): PresentationAvailability {
  return {
    ...presentationFrom(row),
    productId: row.producto_id ?? '',
    productName: row.product_name ?? '',
    brandName: row.brand_name ?? '',
  };
}

/** Mapea un evento de auditoría a fechas ISO 8601 en UTC. */
function auditFrom(row: AuditRow): AuditEvent {
  return {
    id: row.id,
    actorId: row.actor_id,
    action: row.action,
    entity: row.entity,
    entityId: row.entity_id,
    summary: row.summary,
    ip: row.ip,
    userAgent: row.user_agent,
    createdAt: row.created_at.toISOString(),
  };
}

/**
 * Construye filtros SQL parametrizados; jamás interpola texto del usuario.
 * El modo administrativo incluye productos inactivos.
 */
function whereFor(
  filters: CatalogFilters,
  includeInactive: boolean,
): { sql: string; values: unknown[] } {
  const clauses = includeInactive
    ? []
    : ['p.activo = TRUE', 'm.activa = TRUE', 'f.activa = TRUE'];
  const values: unknown[] = [];

  const add = (clause: string, value: unknown): void => {
    values.push(value);
    clauses.push(clause.replace('?', `$${values.length}`));
  };

  if (filters.q) {
    // Un solo valor ocupa dos marcadores; el `add` genérico solo reemplaza uno.
    values.push(`%${filters.q}%`);
    const position = `$${values.length}`;
    clauses.push(
      `(p.nombre ILIKE ${position} OR p.descripcion ILIKE ${position})`,
    );
  }
  if (filters.brandId) {
    add('p.marca_id = ?', filters.brandId);
  }
  if (filters.categoryId) {
    add('p.familia_olfativa_id = ?', filters.categoryId);
  }
  if (filters.gender) {
    add('p.genero = ?', toDbGender(filters.gender));
  }
  if (filters.fragranceFamily) {
    add('f.nombre ILIKE ?', `%${filters.fragranceFamily}%`);
  }
  if (filters.minPrice !== undefined) {
    add(
      'EXISTS (SELECT 1 FROM presentaciones px WHERE px.producto_id = p.id AND px.activa AND px.precio_cop >= ?)',
      filters.minPrice,
    );
  }
  if (filters.maxPrice !== undefined) {
    add(
      'EXISTS (SELECT 1 FROM presentaciones px WHERE px.producto_id = p.id AND px.activa AND px.precio_cop <= ?)',
      filters.maxPrice,
    );
  }

  return {
    sql: clauses.length > 0 ? ` AND ${clauses.join(' AND ')}` : '',
    values,
  };
}

/**
 * Escribe un evento de auditoría en la misma transacción de la acción.
 * Así se evita un cambio administrativo sin trazabilidad.
 */
async function writeAudit(
  db: DbQueryable,
  event: AuditInput,
): Promise<void> {
  await db.query(
    `INSERT INTO audit_events
       (id, actor_id, action, entity, entity_id, summary, ip, user_agent, created_at)
     VALUES (gen_random_uuid(), $1, $2, $3, $4, $5, $6, $7, now())`,
    [
      event.actorId,
      event.action,
      event.entity,
      event.entityId,
      event.summary,
      event.ip ?? null,
      event.userAgent ?? null,
    ],
  );
}

/**
 * Carga un producto con sus presentaciones; el modo administrativo ignora
 * el filtro de activo para poder editar productos desactivados.
 */
async function loadProduct(
  db: Db,
  id: string,
  includeInactive: boolean,
): Promise<ProductDetail | null> {
  const product = await (db.query as any)(
    `SELECT p.id, p.nombre, p.slug, p.descripcion, p.genero, p.url_imagen, p.activo,
            m.id AS brand_id, m.nombre AS brand_name, m.slug AS brand_slug,
            f.id AS category_id, f.nombre AS category_name,
            MIN(pr.precio_cop)::text AS min_price_cop,
            COALESCE(SUM(pr.stock), 0)::int AS stock_total
       FROM productos p
       JOIN marcas m ON m.id = p.marca_id
       JOIN familias_olfativas f ON f.id = p.familia_olfativa_id
       LEFT JOIN presentaciones pr ON pr.producto_id = p.id AND pr.activa
      WHERE p.id = $1${
        includeInactive
          ? ''
          : ' AND p.activo = TRUE AND m.activa = TRUE AND f.activa = TRUE'
      }
      GROUP BY p.id, m.id, m.nombre, m.slug, f.id, f.nombre`,
    [id],
  );

  const row = product.rows[0];
  if (!row) {
    return null;
  }

  const presentations = await (db.query as any)(
    `SELECT id, sku, tamano_ml, precio_cop, stock, activa
       FROM presentaciones
      WHERE producto_id = $1${includeInactive ? '' : ' AND activa = TRUE'}
      ORDER BY tamano_ml ASC`,
    [id],
  );

  return {
    ...summaryFrom(row),
    active: row.activo ?? true,
    presentations: presentations.rows.map(presentationFrom),
  };
}

/**
 * Construye el repositorio PostgreSQL de catálogo.
 * Recibe el pool por inyección para poder sustituirlo en pruebas.
 */
export function createCatalogRepository(db: Db): CatalogRepository {
  return {
    /** Lista productos activos con filtros y paginación de ADR-0006. */
    async listProducts(filters) {
      const where = whereFor(filters, false);
      const count = await (db.query as any)(
        `SELECT COUNT(*)::int AS total
           FROM productos p
           JOIN marcas m ON m.id = p.marca_id
           JOIN familias_olfativas f ON f.id = p.familia_olfativa_id
          WHERE 1 = 1${where.sql}`,
        where.values,
      );
      const sort = SORT_SQL[filters.sort ?? 'relevance'] ?? SORT_SQL.relevance;
      const values = [...where.values, (filters as any).pageSize, offsetOf(filters)];
      const rows = await (db.query as any)(
        `SELECT p.id, p.nombre, p.slug, p.descripcion, p.genero, p.url_imagen,
                m.id AS brand_id, m.nombre AS brand_name, m.slug AS brand_slug,
                f.id AS category_id, f.nombre AS category_name,
                MIN(pr.precio_cop)::text AS min_price_cop,
                COALESCE(SUM(pr.stock), 0)::int AS stock_total
           FROM productos p
           JOIN marcas m ON m.id = p.marca_id
           JOIN familias_olfativas f ON f.id = p.familia_olfativa_id
           LEFT JOIN presentaciones pr ON pr.producto_id = p.id AND pr.activa
          WHERE 1 = 1${where.sql}
          GROUP BY p.id, m.id, m.nombre, m.slug, f.id, f.nombre, p.creado_en
          ORDER BY ${sort}
          LIMIT $${values.length - 1} OFFSET $${values.length}`,
        values,
      );

      return {
        data: rows.rows.map(summaryFrom),
        pagination: paginationOf(count.rows[0]?.total ?? 0, filters),
      };
    },

    /** Devuelve el detalle público o `null` cuando está inactivo o no existe. */
    async getProduct(id) {
      return loadProduct(db, id, false);
    },

    /** Lista marcas activas para los filtros públicos. */
    async listBrands() {
      const result = await (db.query as any)(
        `SELECT id, nombre, slug, activa FROM marcas
          WHERE activa = TRUE ORDER BY nombre ASC`,
      );
      return result.rows.map(brandFrom);
    },

    /** Lista familias olfativas activas como categorías públicas. */
    async listCategories() {
      const result = await (db.query as any)(
        `SELECT id, nombre, slug, activa FROM familias_olfativas
          WHERE activa = TRUE ORDER BY nombre ASC`,
      );
      return result.rows.map(categoryFrom);
    },

    /** Lista todas las marcas, incluidas las inactivas, para CU-25. */
    async listAdminBrands() {
      const result = await (db.query as any)(
        `SELECT id, nombre, slug, activa FROM marcas ORDER BY nombre ASC`,
      );
      return result.rows.map(brandFrom);
    },

    /** Lista todas las familias olfativas, incluidas las inactivas, para CU-25. */
    async listAdminCategories() {
      const result = await (db.query as any)(
        `SELECT id, nombre, slug, activa FROM familias_olfativas
          ORDER BY nombre ASC`,
      );
      return result.rows.map(categoryFrom);
    },

    /** Devuelve precio, stock y estado de las presentaciones que pide `orders`. */
    async getAvailablePresentations(ids) {
      if (ids.length === 0) {
        return [];
      }

      const result = await (db.query as any)(
        `SELECT pr.id, pr.producto_id, pr.sku, pr.tamano_ml, pr.precio_cop,
                pr.stock,
                (pr.activa AND p.activo AND m.activa) AS activa,
                p.nombre AS product_name, m.nombre AS brand_name
           FROM presentaciones pr
           JOIN productos p ON p.id = pr.producto_id
           JOIN marcas m ON m.id = p.marca_id
          WHERE pr.id = ANY($1::uuid[])`,
        [ids],
      );

      return result.rows.map(availabilityFrom);
    },

    /** Descuenta stock de forma atómica; si falla una fila, se revierte todo. */
    async reserveStock(items, context) {
      await db.transaction(async (client: any) => {
        for (const item of items) {
          const result = await client.query(
            `UPDATE presentaciones
                SET stock = stock - $1
              WHERE id = $2 AND activa = TRUE AND stock >= $1`,
            [item.quantity, item.presentationId],
          );

          if (result.rowCount !== 1) {
            throw new AppError(
              'OUT_OF_STOCK',
              'Una presentación ya no tiene stock disponible.',
              409,
            );
          }
        }

        await writeAudit(client, {
          actorId: context.actorId,
          action: 'STOCK_RESERVED',
          entity: 'order',
          entityId: context.orderId,
          summary: `Stock reservado para el pedido ${context.orderId}.`,
        });
      });
    },

    /** Compensa una reserva cuando la creación del pedido falla después. */
    async releaseStock(items, context) {
      await db.transaction(async (client: any) => {
        for (const item of items) {
          await client.query(
            `UPDATE presentaciones SET stock = stock + $1 WHERE id = $2`,
            [item.quantity, item.presentationId],
          );
        }

        await writeAudit(client, {
          actorId: context.actorId,
          action: 'STOCK_RELEASED',
          entity: 'order',
          entityId: context.orderId,
          summary: `Stock liberado por fallo del pedido ${context.orderId}.`,
        });
      });
    },

    /** Lista productos para administración, incluidos los inactivos. */
    async listAdminProducts(filters) {
      const where = whereFor(filters, true);
      const count = await (db.query as any)(
        `SELECT COUNT(*)::int AS total
           FROM productos p
           JOIN marcas m ON m.id = p.marca_id
           JOIN familias_olfativas f ON f.id = p.familia_olfativa_id
          WHERE 1 = 1${where.sql}`,
        where.values,
      );
      const values = [...where.values, (filters as any).pageSize, offsetOf(filters)];
      const rows = await (db.query as any)(
        `SELECT p.id, p.nombre, p.slug, p.descripcion, p.genero, p.url_imagen, p.activo,
                m.id AS brand_id, m.nombre AS brand_name, m.slug AS brand_slug,
                f.id AS category_id, f.nombre AS category_name,
                COALESCE(MIN(pr.precio_cop), 0)::text AS min_price_cop,
                COALESCE(SUM(pr.stock), 0)::int AS stock_total
           FROM productos p
           JOIN marcas m ON m.id = p.marca_id
           JOIN familias_olfativas f ON f.id = p.familia_olfativa_id
           LEFT JOIN presentaciones pr ON pr.producto_id = p.id
          WHERE 1 = 1${where.sql}
          GROUP BY p.id, m.id, m.nombre, m.slug, f.id, f.nombre
          ORDER BY p.creado_en DESC
          LIMIT $${values.length - 1} OFFSET $${values.length}`,
        values,
      );

      const data = await Promise.all(
        rows.rows.map(async (row: any) => {
          const presentations = await (db.query as any)(
            `SELECT id, sku, tamano_ml, precio_cop, stock, activa
               FROM presentaciones WHERE producto_id = $1 ORDER BY tamano_ml`,
            [row.id],
          );
          return {
            ...summaryFrom(row),
            active: row.activo ?? true,
            presentations: presentations.rows.map(presentationFrom),
          };
        }),
      );

      return {
        data,
        pagination: paginationOf(count.rows[0]?.total ?? 0, filters),
      };
    },

    /** Crea un producto, sus presentaciones y su evento de auditoría. */
    async createProduct(input, actor) {
      const id = await db.transaction(async (client: any) => {
        const product = await (client.query as any)(
          `INSERT INTO productos
             (id, marca_id, familia_olfativa_id, nombre, slug, descripcion,
              genero, url_imagen, activo)
           VALUES (gen_random_uuid(), $1, $2, $3, $4, $5, $6, $7, TRUE)
           RETURNING id`,
          [
            input.brandId,
            input.categoryId,
            input.name,
            input.slug,
            input.description ?? null,
            toDbGender(input.gender),
            input.imageUrl ?? null,
          ],
        );
        const productId = product.rows[0]?.id;

        if (!productId) {
          throw new AppError('INTERNAL_ERROR', 'No se pudo crear el producto.', 500);
        }

        for (const presentation of input.presentations) {
          await client.query(
            `INSERT INTO presentaciones
               (id, producto_id, sku, tamano_ml, precio_cop, stock, activa)
             VALUES (gen_random_uuid(), $1, $2, $3, $4, $5, $6)`,
            [
              productId,
              presentation.sku,
              presentation.sizeMl,
              presentation.priceCop,
              presentation.stock,
              presentation.active ?? true,
            ],
          );
        }

        await writeAudit(client, {
          actorId: actor.id,
          action: 'PRODUCT_CREATED',
          entity: 'product',
          entityId: productId,
          summary: `Producto ${input.name} creado.`,
          ip: actor.ip,
          userAgent: actor.userAgent,
        });

        return productId;
      });

      const detail = await loadProduct(db, id, true);
      if (!detail) {
        throw new AppError('NOT_FOUND', 'El producto no existe.', 404);
      }
      return detail;
    },

    /** Aplica una actualización parcial y registra el cambio en auditoría. */
    async updateProduct(id, input, actor) {
      await db.transaction(async (client: any) => {
        const sets: string[] = [];
        const values: unknown[] = [];

        const add = (column: string, value: unknown): void => {
          values.push(value);
          sets.push(`${column} = $${values.length}`);
        };

        if (input.name !== undefined) add('nombre', input.name);
        if (input.slug !== undefined) add('slug', input.slug);
        if (input.description !== undefined) add('descripcion', input.description);
        if (input.imageUrl !== undefined) add('url_imagen', input.imageUrl);
        if (input.brandId !== undefined) add('marca_id', input.brandId);
        if (input.categoryId !== undefined) {
          add('familia_olfativa_id', input.categoryId);
        }
        if (input.gender !== undefined) add('genero', toDbGender(input.gender));
        if (input.active !== undefined) add('activo', input.active);

        if (sets.length > 0) {
          values.push(id);
          const result = await client.query(
            `UPDATE productos SET ${sets.join(', ')}, actualizado_en = now()
              WHERE id = $${values.length}`,
            values,
          );
          if (result.rowCount !== 1) {
            throw new AppError('NOT_FOUND', 'El producto no existe.', 404);
          }
        }

        for (const presentation of input.presentations ?? []) {
          const result = await client.query(
            `UPDATE presentaciones
                SET sku = $1, tamano_ml = $2, precio_cop = $3, stock = $4, activa = $5
              WHERE id = $6 AND producto_id = $7`,
            [
              presentation.sku,
              presentation.sizeMl,
              presentation.priceCop,
              presentation.stock,
              presentation.active ?? true,
              presentation.id,
              id,
            ],
          );
          if (result.rowCount !== 1) {
            throw new AppError(
              'NOT_FOUND',
              'La presentación no pertenece al producto.',
              404,
            );
          }
        }

        await writeAudit(client, {
          actorId: actor.id,
          action: 'PRODUCT_UPDATED',
          entity: 'product',
          entityId: id,
          summary: 'Producto actualizado por administración.',
          ip: actor.ip,
          userAgent: actor.userAgent,
        });
      });

      const detail = await loadProduct(db, id, true);
      if (!detail) {
        throw new AppError('NOT_FOUND', 'El producto no existe.', 404);
      }
      return detail;
    },

    /** Crea una marca y deja constancia de la acción administrativa. */
    async createBrand(input, actor) {
      if (!input.name) {
        throw new AppError('VALIDATION_ERROR', 'El nombre es obligatorio.', 400);
      }
      const name = input.name;
      const slug = input.slug ?? slugify(name);
      const id = await db.transaction(async (client: any) => {
        const result = await (client.query as any)(
          `INSERT INTO marcas (id, nombre, slug, activa)
           VALUES (gen_random_uuid(), $1, $2, $3) RETURNING id`,
          [name, slug, input.active ?? true],
        );
        const brandId = result.rows[0]?.id;
        if (!brandId) {
          throw new AppError('INTERNAL_ERROR', 'No se pudo crear la marca.', 500);
        }
        await writeAudit(client, {
          actorId: actor.id,
          action: 'BRAND_CREATED',
          entity: 'brand',
          entityId: brandId,
          summary: `Marca ${name} creada.`,
          ip: actor.ip,
          userAgent: actor.userAgent,
        });
        return brandId;
      });
      return { id, name, slug, active: input.active ?? true };
    },

    /** Actualiza una marca existente sin permitir borrado físico. */
    async updateBrand(id, input, actor) {
      let updated: Brand | null = null;

      await db.transaction(async (client: any) => {
        const sets: string[] = [];
        const values: unknown[] = [];
        const add = (column: string, value: unknown): void => {
          values.push(value);
          sets.push(`${column} = $${values.length}`);
        };

        if (input.name !== undefined) add('nombre', input.name);
        if (input.slug !== undefined) {
          add('slug', input.slug);
        } else if (input.name !== undefined) {
          add('slug', slugify(input.name));
        }
        if (input.active !== undefined) add('activa', input.active);

        if (sets.length === 0) {
          throw new AppError('VALIDATION_ERROR', 'No hay cambios para aplicar.', 400);
        }

        values.push(id);
        const result = await (client.query as any)(
          `UPDATE marcas SET ${sets.join(', ')}
            WHERE id = $${values.length} RETURNING id, nombre, slug, activa`,
          values,
        );
        const row = result.rows[0];
        if (!row) {
          throw new AppError('NOT_FOUND', 'La marca no existe.', 404);
        }

        updated = brandFrom(row);
        await writeAudit(client, {
          actorId: actor.id,
          action: 'BRAND_UPDATED',
          entity: 'brand',
          entityId: id,
          summary: 'Marca actualizada por administración.',
          ip: actor.ip,
          userAgent: actor.userAgent,
        });
      });

      if (!updated) {
        throw new AppError('NOT_FOUND', 'La marca no existe.', 404);
      }
      return updated;
    },

    /** Crea una familia olfativa expuesta como categoría pública. */
    async createCategory(input, actor) {
      if (!input.name) {
        throw new AppError('VALIDATION_ERROR', 'El nombre es obligatorio.', 400);
      }
      const name = input.name;
      const slug = input.slug ?? slugify(name);
      const id = await db.transaction(async (client: any) => {
        const result = await (client.query as any)(
          `INSERT INTO familias_olfativas (id, nombre, slug, activa)
           VALUES (gen_random_uuid(), $1, $2, $3) RETURNING id`,
          [name, slug, input.active ?? true],
        );
        const categoryId = result.rows[0]?.id;
        if (!categoryId) {
          throw new AppError('INTERNAL_ERROR', 'No se pudo crear la categoría.', 500);
        }
        await writeAudit(client, {
          actorId: actor.id,
          action: 'CATEGORY_CREATED',
          entity: 'category',
          entityId: categoryId,
          summary: `Categoría ${name} creada.`,
          ip: actor.ip,
          userAgent: actor.userAgent,
        });
        return categoryId;
      });
      return { id, name, slug, active: input.active ?? true };
    },

    /** Actualiza una categoría; no se elimina para conservar referencias. */
    async updateCategory(id, input, actor) {
      let updated: Category | null = null;

      await db.transaction(async (client: any) => {
        const sets: string[] = [];
        const values: unknown[] = [];
        const add = (column: string, value: unknown): void => {
          values.push(value);
          sets.push(`${column} = $${values.length}`);
        };

        if (input.name !== undefined) add('nombre', input.name);
        if (input.slug !== undefined) {
          add('slug', input.slug);
        } else if (input.name !== undefined) {
          add('slug', slugify(input.name));
        }
        if (input.active !== undefined) add('activa', input.active);

        if (sets.length === 0) {
          throw new AppError('VALIDATION_ERROR', 'No hay cambios para aplicar.', 400);
        }

        values.push(id);
        const result = await (client.query as any)(
          `UPDATE familias_olfativas SET ${sets.join(', ')}
            WHERE id = $${values.length} RETURNING id, nombre, slug, activa`,
          values,
        );
        const row = result.rows[0];
        if (!row) {
          throw new AppError('NOT_FOUND', 'La categoría no existe.', 404);
        }

        updated = categoryFrom(row);
        await writeAudit(client, {
          actorId: actor.id,
          action: 'CATEGORY_UPDATED',
          entity: 'category',
          entityId: id,
          summary: 'Categoría actualizada por administración.',
          ip: actor.ip,
          userAgent: actor.userAgent,
        });
      });

      if (!updated) {
        throw new AppError('NOT_FOUND', 'La categoría no existe.', 404);
      }
      return updated;
    },

    /** Consulta la auditoría local con filtros y paginación. */
    async listAudit(filters) {
      const clauses: string[] = [];
      const values: unknown[] = [];
      const add = (clause: string, value: unknown): void => {
        values.push(value);
        clauses.push(clause.replace('?', `$${values.length}`));
      };

      if (filters.actor) add('actor_id = ?', filters.actor);
      if (filters.entity) add('entity = ?', filters.entity);
      if (filters.action) add('action = ?', filters.action);
      if (filters.from) add('created_at >= ?', filters.from);
      if (filters.to) add('created_at <= ?', filters.to);

      const where = clauses.length > 0 ? ` WHERE ${clauses.join(' AND ')}` : '';
      const count = await (db.query as any)(
        `SELECT COUNT(*)::int AS total FROM audit_events${where}`,
        values,
      );
      const paged = [...values, (filters as any).pageSize, offsetOf(filters)];
      const rows = await (db.query as any)(
        `SELECT id, actor_id, action, entity, entity_id, summary, ip, user_agent, created_at
           FROM audit_events${where}
          ORDER BY created_at DESC
          LIMIT $${paged.length - 1} OFFSET $${paged.length}`,
        paged,
      );

      return {
        data: rows.rows.map(auditFrom),
        pagination: paginationOf(count.rows[0]?.total ?? 0, filters),
      };
    },
  };
}

/**
 * Genera un slug básico cuando el cliente no lo envía.
 * Se mantiene simple y se valida en el esquema antes de llegar aquí.
 */
function slugify(value: string): string {
  return value
    .normalize('NFD')
    .replace(/\p{Diacritic}/gu, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '');
}

