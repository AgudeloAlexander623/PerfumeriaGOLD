import { randomUUID } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { createDb, type Db } from '@perfumesgold/shared';
import type { CatalogClient } from '../../services/orders/src/clients/catalog.js';
import type { OrderLineInput } from '../../services/orders/src/domain/orders.js';
import { createCatalogRepository } from '../../services/catalog/src/repositories/catalog.js';
import {
  bodyHashOf,
  createOrdersRepository,
} from '../../services/orders/src/repositories/orders.js';
import {
  checkout,
  mergeGuestCart,
} from '../../services/orders/src/services/orders.js';

const ACTOR_NAME = 'Integration test customer';
const TEST_EMAIL = 'integration@example.invalid';

/** Agrupa identificadores de catálogo generados para aislar y limpiar cada escenario. */
interface ProductFixture {
  brandId: string;
  categoryId: string;
  productId: string;
  presentationIds: string[];
  skus: string[];
}

/** Reúne entidades por cliente para mantener cada flujo separado en PostgreSQL real. */
interface FixtureContext {
  userId: string;
  actorId: string;
  addressId: string;
  product: ProductFixture;
}

let postgresUrl: URL;
let adminDb: Db;
let catalogDb: Db;
let ordersDb: Db;
let catalogRepository: ReturnType<typeof createCatalogRepository>;
let ordersRepository: ReturnType<typeof createOrdersRepository>;
const fixtures: FixtureContext[] = [];
let connectionsReady = false;

/** Abre conexiones aisladas por base y aplica otra vez SQL canónico para probar idempotencia. */
beforeAll(async () => {
  const configuredUrl = process.env.TEST_POSTGRES_URL;
  if (!configuredUrl) {
    throw new Error('Define TEST_POSTGRES_URL para ejecutar la suite PostgreSQL real.');
  }
  postgresUrl = new URL(configuredUrl);
  adminDb = createDb(postgresUrl.toString());
  catalogDb = createDb(databaseUrl(postgresUrl, 'catalog_db'));
  ordersDb = createDb(databaseUrl(postgresUrl, 'orders_db'));
  catalogRepository = createCatalogRepository(catalogDb);
  ordersRepository = createOrdersRepository(ordersDb);
  connectionsReady = true;

  await runSqlFile(ordersDb, '../../../Databases/migrations/006_orders_codigo_schema.sql');
  await runSqlFile(catalogDb, '../../../Databases/migrations/007_catalogo_backend.sql');
  await runSqlFile(catalogDb, '../../../Databases/seeds/002_catalogo.sql');
  await runSqlFile(ordersDb, '../../../Databases/migrations/006_orders_codigo_schema.sql');
  await runSqlFile(catalogDb, '../../../Databases/migrations/007_catalogo_backend.sql');
  await runSqlFile(catalogDb, '../../../Databases/seeds/002_catalogo.sql');
});

/** Elimina únicamente filas con IDs generados por esta ejecución y cierra sus pools. */
afterAll(async () => {
  if (!connectionsReady) return;
  try {
    for (const fixture of fixtures) {
      await ordersDb.query(
        `DELETE FROM idempotency_keys
          WHERE scope IN ($1, $2)`,
        [`orders:create:${fixture.userId}`, `cart:merge:${fixture.userId}`],
      );
      await ordersDb.query('DELETE FROM pedidos WHERE usuario_id = $1', [fixture.userId]);
      await ordersDb.query('DELETE FROM carritos WHERE usuario_id = $1', [fixture.userId]);
      await ordersDb.query('DELETE FROM direcciones WHERE usuario_id = $1', [fixture.userId]);
      await ordersDb.query('DELETE FROM audit_events WHERE actor_id = $1', [fixture.actorId]);
      await catalogDb.query('DELETE FROM audit_events WHERE actor_id = $1', [fixture.actorId]);
      await catalogDb.query('DELETE FROM productos WHERE id = $1', [fixture.product.productId]);
      await catalogDb.query('DELETE FROM marcas WHERE id = $1', [fixture.product.brandId]);
      await catalogDb.query('DELETE FROM familias_olfativas WHERE id = $1', [
        fixture.product.categoryId,
      ]);
    }
  } finally {
    await Promise.all([adminDb.close(), catalogDb.close(), ordersDb.close()]);
  }
});

describe('esquema y datos base en PostgreSQL', () => {
  /** Verifica el resultado de la instalación limpia y la repetición de migraciones y seed. */
  it('conserva columnas y conteos tras repetir migraciones y seed canónicos', async () => {
    const schema = await Promise.all([
      catalogDb.query<{ total: string }>(
        `SELECT (SELECT count(*) FROM marcas) +
                (SELECT count(*) FROM familias_olfativas) +
                (SELECT count(*) FROM productos) +
                (SELECT count(*) FROM presentaciones) AS total`,
      ),
      ordersDb.query<{ present: boolean }>(
        `SELECT to_regclass('public.idempotency_keys') IS NOT NULL
           AND to_regclass('public.order_status_history') IS NOT NULL AS present`,
      ),
      catalogDb.query<{ ready: boolean }>(
        `SELECT EXISTS (
                 SELECT 1 FROM information_schema.columns
                  WHERE table_name = 'presentaciones' AND column_name = 'stock'
               )
               AND EXISTS (
                 SELECT 1 FROM information_schema.columns
                  WHERE table_name = 'familias_olfativas' AND column_name = 'slug'
               ) AS ready`,
      ),
      catalogDb.query<{ products: number; stock: string }>(
        `SELECT (SELECT count(*)::int FROM productos) AS products,
                (SELECT sum(stock) FROM presentaciones) AS stock`,
      ),
    ]);

    expect(Number(schema[0].rows[0]?.total)).toBe(132);
    expect(schema[1].rows[0]?.present).toBe(true);
    expect(schema[2].rows[0]?.ready).toBe(true);
    expect(schema[3].rows[0]?.products).toBe(30);
    expect(Number(schema[3].rows[0]?.stock)).toBe(900);
  });
});

describe('reservas de inventario PostgreSQL', () => {
  /** Crea datos únicos para probar concurrencia sin mutar el seed compartido. */
  it('serializa reservas concurrentes para no descontar más stock del disponible', async () => {
    const fixture = await createFixture([1]);
    const presentationId = fixture.product.presentationIds[0]!;
    const results = await Promise.allSettled([
      catalogRepository.reserveStock(
        [{ presentationId, quantity: 1 }],
        { orderId: randomUUID(), actorId: fixture.actorId },
      ),
      catalogRepository.reserveStock(
        [{ presentationId, quantity: 1 }],
        { orderId: randomUUID(), actorId: fixture.actorId },
      ),
    ]);
    const stock = await stockOf(presentationId);
    const audit = await catalogDb.query<{ total: number }>(
      `SELECT count(*)::int AS total
         FROM audit_events
        WHERE actor_id = $1 AND action = 'STOCK_RESERVED'`,
      [fixture.actorId],
    );

    expect(results.filter((result) => result.status === 'fulfilled')).toHaveLength(1);
    expect(results.filter((result) => result.status === 'rejected')).toHaveLength(1);
    expect(stock).toBe(0);
    expect(audit.rows[0]?.total).toBe(1);
  });

  /** Comprueba que una fila insuficiente revierte también descuentos previos de la reserva. */
  it('revierte todas las líneas cuando una reserva múltiple no tiene stock suficiente', async () => {
    const fixture = await createFixture([5, 0]);
    const [availableId, emptyId] = fixture.product.presentationIds;

    await expect(
      catalogRepository.reserveStock(
        [
          { presentationId: availableId!, quantity: 2 },
          { presentationId: emptyId!, quantity: 1 },
        ],
        { orderId: randomUUID(), actorId: fixture.actorId },
      ),
    ).rejects.toMatchObject({ code: 'OUT_OF_STOCK', statusCode: 409 });

    expect(await stockOf(availableId!)).toBe(5);
    expect(await stockOf(emptyId!)).toBe(0);
  });
});

/** Valida el mapeo SQL y la persistencia que necesita la fusión de carritos invitados. */
describe('fusión de carrito PostgreSQL', () => {
  /** Conserva la referencia de presentación al insertar y volver a leer el carrito. */
  it('fusiona ítems invitados y devuelve sus identificadores reales', async () => {
    const fixture = await createFixture([5]);
    const presentationId = fixture.product.presentationIds[0]!;
    const items = [{ presentationId, quantity: 2 }];

    const merged = await mergeGuestCart(
      ordersRepository,
      createPostgresCatalogClient(),
      fixture.userId,
      items,
      randomUUID(),
      bodyHashOf({ items }),
    );
    const persisted = await ordersRepository.getCart(fixture.userId);

    expect(merged.items).toMatchObject([{ presentationId, quantity: 2 }]);
    expect(persisted).toMatchObject([{ presentationId, quantity: 2 }]);
  });
});

describe('checkout e historial PostgreSQL', () => {
  /** Repite una compra con la misma clave y verifica snapshot, stock y transición persistida. */
  it('hace checkout idempotente y persiste el historial del pedido', async () => {
    const fixture = await createFixture([8]);
    const presentationId = fixture.product.presentationIds[0]!;
    const address = await createAddress(fixture);
    await ordersRepository.addItem(fixture.userId, presentationId, 2);
    const client = createPostgresCatalogClient();
    const idempotencyKey = randomUUID();
    const hash = bodyHashOf({ addressId: address });

    const first = await checkout(
      ordersRepository,
      client,
      fixture.userId,
      address,
      idempotencyKey,
      hash,
      { id: fixture.actorId, email: TEST_EMAIL },
    );
    const replay = await checkout(
      ordersRepository,
      client,
      fixture.userId,
      address,
      idempotencyKey,
      hash,
      { id: fixture.actorId, email: TEST_EMAIL },
    );

    expect(replay.id).toBe(first.id);
    expect(first.items).toHaveLength(1);
    expect(first.items[0]).toMatchObject({ presentationId, quantity: 2 });
    expect(await stockOf(presentationId)).toBe(6);
    expect((await ordersRepository.listOrders(fixture.userId, 1, 10)).data).toHaveLength(1);

    const updated = await ordersRepository.updateStatus(
      first.id,
      'paid',
      'preparing',
      { id: fixture.actorId },
    );
    const persisted = await ordersRepository.getOrder(fixture.userId, first.id);

    expect(updated.status).toBe('preparing');
    expect(persisted?.statusHistory.map((entry) => entry.status)).toEqual([
      'paid',
      'preparing',
    ]);
    expect(await ordersRepository.getOrder(randomUUID(), first.id)).toBeNull();
  });

  /** Fuerza una colisión SQL después de reservar y verifica rollback más compensación real. */
  it('libera el stock si la transacción del pedido falla después de reservar', async () => {
    const fixture = await createFixture([5]);
    const presentationId = fixture.product.presentationIds[0]!;
    const addressId = await createAddress(fixture);
    await ordersRepository.addItem(fixture.userId, presentationId, 1);
    const client = createPostgresCatalogClient();
    const original = await checkout(
      ordersRepository,
      client,
      fixture.userId,
      addressId,
      randomUUID(),
      bodyHashOf({ addressId }),
      { id: fixture.actorId },
    );
    const lines: OrderLineInput[] = [{
      presentationId,
      productName: 'Integration fragrance',
      brandName: 'Integration brand',
      sizeMl: 30,
      unitPriceCop: 50000,
      quantity: 2,
    }];
    const key = randomUUID();

    await expect(ordersRepository.createOrder({
      orderId: original.id,
      userId: fixture.userId,
      addressId,
      lines,
      idempotencyKey: key,
      bodyHash: 'f'.repeat(64),
      actor: { id: fixture.actorId },
      reserveStock: async (items) => client.reserveStock({
        orderId: original.id,
        actorId: fixture.actorId,
        items: items.map((item) => ({
          presentationId: item.presentationId,
          quantity: item.quantity,
        })),
      }),
      releaseStock: async (items) => client.releaseStock({
        orderId: original.id,
        actorId: fixture.actorId,
        items: items.map((item) => ({
          presentationId: item.presentationId,
          quantity: item.quantity,
        })),
      }),
    })).rejects.toMatchObject({ statusCode: 409 });

    expect(await stockOf(presentationId)).toBe(4);
    expect(await ordersRepository.getOrder(fixture.userId, original.id)).not.toBeNull();
    const failedClaim = await ordersDb.query<{ total: number }>(
      `SELECT count(*)::int AS total
         FROM idempotency_keys
        WHERE scope = $1 AND key = $2`,
      [`orders:create:${fixture.userId}`, key],
    );
    expect(failedClaim.rows[0]?.total).toBe(0);
  });
});

/** Crea una marca, familia y presentaciones con claves nuevas para cada prueba. */
async function createFixture(stockValues: number[]): Promise<FixtureContext> {
  const suffix = randomUUID();
  const userId = randomUUID();
  const actorId = randomUUID();
  const brandId = randomUUID();
  const categoryId = randomUUID();
  const productId = randomUUID();
  const presentationIds = stockValues.map(() => randomUUID());
  const skus = stockValues.map((_, index) => `IT-${suffix.slice(0, 8)}-${index}`);

  await catalogDb.query(
    `INSERT INTO marcas (id, nombre, slug) VALUES ($1, $2, $3)`,
    [brandId, `Integration ${suffix.slice(0, 8)}`, `integration-${suffix}`],
  );
  await catalogDb.query(
    `INSERT INTO familias_olfativas (id, nombre, slug) VALUES ($1, $2, $3)`,
    [categoryId, `Integration ${suffix.slice(0, 8)}`, `integration-${suffix}`],
  );
  await catalogDb.query(
    `INSERT INTO productos
       (id, marca_id, familia_olfativa_id, nombre, slug, genero)
     VALUES ($1, $2, $3, $4, $5, 'unisex')`,
    [productId, brandId, categoryId, `Integration product ${suffix.slice(0, 8)}`, `integration-${suffix}`],
  );

  for (const [index, stock] of stockValues.entries()) {
    await catalogDb.query(
      `INSERT INTO presentaciones
         (id, producto_id, sku, tamano_ml, precio_cop, stock)
       VALUES ($1, $2, $3, $4, 50000, $5)`,
      [presentationIds[index], productId, skus[index], 30 + index * 10, stock],
    );
  }

  const fixture = {
    userId,
    actorId,
    addressId: '',
    product: { brandId, categoryId, productId, presentationIds, skus },
  };
  fixtures.push(fixture);
  return fixture;
}

/** Crea una dirección ligada al usuario de prueba y registra su actor de auditoría. */
async function createAddress(fixture: FixtureContext): Promise<string> {
  const address = await ordersRepository.createAddress(
    fixture.userId,
    {
      recipientName: ACTOR_NAME,
      phone: '3001234567',
      department: 'Antioquia',
      city: 'Medellín',
      street: 'Calle de integración 123',
      references: 'Entrada principal',
      primary: true,
    },
    { id: fixture.actorId, email: TEST_EMAIL },
  );
  fixture.addressId = address.id;
  return address.id;
}

/** Conecta los métodos internos de stock a su repositorio PostgreSQL real. */
function createPostgresCatalogClient(): CatalogClient {
  return {
    getPresentations: (ids) => catalogRepository.getAvailablePresentations(ids),
    reserveStock: ({ items, orderId, actorId }) =>
      catalogRepository.reserveStock(items, { orderId, actorId }),
    releaseStock: ({ items, orderId, actorId }) =>
      catalogRepository.releaseStock(items, { orderId, actorId }),
  };
}

/** Lee el inventario confirmado desde catalog_db para comprobar concurrencia y compensación. */
async function stockOf(presentationId: string): Promise<number> {
  const result = await catalogDb.query<{ stock: number }>(
    'SELECT stock FROM presentaciones WHERE id = $1',
    [presentationId],
  );
  return result.rows[0]?.stock ?? -1;
}

/** Reaplica SQL real sin metacomando psql y ejecuta cada archivo contra su base destino. */
async function runSqlFile(db: Db, relativePath: string): Promise<void> {
  const sqlUrl = new URL(relativePath, import.meta.url);
  const sql = await readFile(fileURLToPath(sqlUrl), 'utf8');
  await db.query(sql.replace(/^\\connect\s+\S+\s*$/gm, ''));
}

/** Deriva la URL PostgreSQL para una base hermana conservando host y credenciales. */
function databaseUrl(baseUrl: URL, databaseName: string): string {
  const url = new URL(baseUrl);
  url.pathname = `/${databaseName}`;
  return url.toString();
}
