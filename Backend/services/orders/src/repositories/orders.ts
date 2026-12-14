import { createHash, randomUUID } from 'node:crypto';
import {
  AppError,
  offsetOf,
  paginationOf,
  type Db,
  type DbQueryable,
  type Paginated,
} from '@perfumesgold/shared';
import type {
  Actor,
  Address,
  AddressInput,
  CartItemRecord,
  OrderDetail,
  OrderFilters,
  OrderItem,
  OrderLineInput,
  OrderStatus,
  OrderSummary,
  OrdersAuditEvent,
  StatusChange,
} from '../domain/orders.js';

type AddressRow = {
  id: string;
  nombre_destinatario: string;
  telefono: string;
  departamento: string;
  ciudad: string;
  direccion: string;
  referencias: string | null;
  es_principal: boolean;
  creado_en: Date;
};
type CartRow = {
  id: string;
  items: Array<{ id: string; presentation_id: string; cantidad: number }>;
};
type CartItemRow = { id: string; presentation_id: string; cantidad: number };
type CountRow = { total: number };
type OrderRow = {
  id: string;
  numero_pedido: string;
  estado: string;
  total_cop: string;
  creado_en: Date;
  item_count: number;
  cliente_email?: string | null;
};
type OrderItemRow = {
  id: string;
  presentacion_id: string;
  nombre_producto: string;
  nombre_marca: string;
  tamano_ml: number;
  precio_unitario_cop: string;
  cantidad: number;
};
type PaymentRow = { metodo: string; estado: string };
type StatusRow = { estado: string; creado_en: Date };
type IdempotencyRow = {
  id: string;
  body_hash: string;
  status: string;
  response_json: unknown;
};
type AuditRow = {
  id: string;
  actor_id: string;
  action: string;
  entity: string;
  entity_id: string;
  summary: string;
  created_at: Date;
};

/** Datos necesarios para convertir el carrito en pedido. */
export interface CreateOrderInput {
  orderId: string;
  userId: string;
  addressId: string;
  lines: OrderLineInput[];
  idempotencyKey: string;
  bodyHash: string;
  actor: Actor;
  /** Reserva y compensación viven en `catalog`, pero se ejecutan en esta tx. */
  reserveStock(lines: OrderLineInput[]): Promise<void>;
  releaseStock(lines: OrderLineInput[]): Promise<void>;
}

/** Repositorio de `orders_db`; ninguna ruta escribe SQL directamente. */
export interface OrdersRepository {
  getCart(userId: string): Promise<CartItemRecord[]>;
  addItem(userId: string, presentationId: string, quantity: number): Promise<void>;
  updateItem(userId: string, itemId: string, quantity: number): Promise<void>;
  removeItem(userId: string, itemId: string): Promise<void>;
  listAddresses(userId: string): Promise<Address[]>;
  getAddress(userId: string, addressId: string): Promise<Address | null>;
  createAddress(userId: string, input: AddressInput, actor: Actor): Promise<Address>;
  updateAddress(
    userId: string,
    addressId: string,
    input: AddressInput,
    actor: Actor,
  ): Promise<Address>;
  deleteAddress(userId: string, addressId: string): Promise<void>;
  mergeCart(
    userId: string,
    items: Array<{ presentationId: string; quantity: number }>,
    idempotencyKey: string,
    bodyHash: string,
  ): Promise<CartItemRecord[]>;
  findOrderReplay(
    userId: string,
    idempotencyKey: string,
    bodyHash: string,
  ): Promise<OrderDetail | null>;
  createOrder(input: CreateOrderInput): Promise<OrderDetail>;
  listOrders(userId: string, page: number, pageSize: number): Promise<Paginated<OrderSummary>>;
  getOrder(userId: string, orderId: string): Promise<OrderDetail | null>;
  adminListOrders(filters: OrderFilters): Promise<Paginated<OrderSummary>>;
  adminGetOrder(orderId: string): Promise<OrderDetail | null>;
  updateStatus(
    orderId: string,
    expected: OrderStatus,
    next: OrderStatus,
    actor: Actor,
  ): Promise<OrderDetail>;
  listAudit(filters: OrderFilters): Promise<Paginated<OrdersAuditEvent>>;
}

const TRANSITIONS: Record<OrderStatus, OrderStatus[]> = {
  paid: ['preparing'],
  preparing: ['shipped'],
  shipped: ['delivered'],
  delivered: [],
  cancelled: [],
};

/**
 * Normaliza el estado legacy de la BD al contrato público.
 * Soporta lectura de datos legacy (`pagado_simulado`/`cancelado`) y del modelo canónico.
 */
function fromDbStatus(status: string): OrderStatus {
  if (status === 'pagado_simulado' || status === 'paid') return 'paid';
  if (status === 'preparing') return 'preparing';
  if (status === 'shipped') return 'shipped';
  if (status === 'cancelado' || status === 'cancelled') return 'cancelled';
  return 'delivered';
}

/**
 * Escribe el estado canónico del contrato de BD (`paid/preparing/shipped/delivered/cancelled`).
 * El init/migración 006 alinean el CHECK de `pedidos` a estos valores.
 */
function toDbStatus(status: OrderStatus): OrderStatus {
  return status;
}

/** Mapea una dirección a camelCase sin exponer el `usuario_id` interno. */
function addressFrom(row: AddressRow): Address {
  return {
    id: row.id,
    recipientName: row.nombre_destinatario,
    phone: row.telefono,
    department: row.departamento,
    city: row.ciudad,
    street: row.direccion,
    references: row.referencias,
    primary: row.es_principal,
    createdAt: row.creado_en.toISOString(),
  };
}

/** Convierte una fila de resumen de pedido al contrato público. */
function summaryFrom(row: OrderRow): OrderSummary {
  return {
    id: row.id,
    number: row.numero_pedido,
    status: fromDbStatus(row.estado),
    totalCop: Number(row.total_cop),
    itemCount: row.item_count,
    createdAt: row.creado_en.toISOString(),
    ...(row.cliente_email !== undefined ? { customerEmail: row.cliente_email } : {}),
  };
}

/** Convierte una fila de ítem guardado a la copia inmutable del pedido. */
function orderItemFrom(row: OrderItemRow): OrderItem {
  return {
    id: row.id,
    presentationId: row.presentacion_id,
    productName: row.nombre_producto,
    brandName: row.nombre_marca,
    sizeMl: row.tamano_ml,
    unitPriceCop: Number(row.precio_unitario_cop),
    quantity: row.cantidad,
    subtotalCop: Number(row.precio_unitario_cop) * row.cantidad,
  };
}

/** Mapea un evento de auditoría con fecha ISO 8601. */
function auditFrom(row: AuditRow): OrdersAuditEvent {
  return {
    id: row.id,
    actorId: row.actor_id,
    action: row.action,
    entity: row.entity,
    entityId: row.entity_id,
    summary: row.summary,
    createdAt: row.created_at.toISOString(),
  };
}

/** Calcula un hash estable del cuerpo para detectar reutilización de clave. */
export function bodyHashOf(value: unknown): string {
  return createHash('sha256').update(JSON.stringify(value)).digest('hex');
}

/** Genera un número de pedido legible y único dentro de la beta. */
function orderNumber(): string {
  const date = new Date().toISOString().slice(0, 10).replace(/-/g, '');
  return `PPD-${date}-${randomUUID().slice(0, 6).toUpperCase()}`;
}

/**
 * Reclama una clave de idempotencia dentro de la transacción.
 * Si la clave ya terminó, devuelve la respuesta guardada sin repetir la acción.
 */
async function claimIdempotency(
  client: DbQueryable,
  scope: string,
  key: string,
  hash: string,
): Promise<{ id: string; replay: unknown } | { id: string; replay?: undefined }> {
  const inserted = await client.query<{ id: string }>(
    `INSERT INTO idempotency_keys
       (id, scope, key, body_hash, status, created_at)
     VALUES (gen_random_uuid(), $1, $2, $3, 'pending', now())
     ON CONFLICT (scope, key) DO NOTHING
     RETURNING id`,
    [scope, key, hash],
  );

  const created = inserted.rows[0];
  if (created) {
    return { id: created.id };
  }

  const existing = await client.query<IdempotencyRow>(
    `SELECT id, body_hash, status, response_json
       FROM idempotency_keys
      WHERE scope = $1 AND key = $2
      FOR UPDATE`,
    [scope, key],
  );
  const row = existing.rows[0];

  if (!row || row.body_hash !== hash) {
    throw new AppError(
      'IDEMPOTENCY_CONFLICT',
      'La clave de idempotencia ya se usó con otro cuerpo.',
      409,
    );
  }

  if (row.status === 'pending') {
    throw new AppError(
      'IDEMPOTENCY_CONFLICT',
      'La operación con esta clave todavía está en curso.',
      409,
    );
  }

  return { id: row.id, replay: row.response_json };
}

/** Marca la clave como terminada y guarda la respuesta para reutilizarla. */
async function completeIdempotency(
  client: DbQueryable,
  id: string,
  response: unknown,
): Promise<void> {
  await client.query(
    `UPDATE idempotency_keys
        SET status = 'completed', response_json = $2, completed_at = now()
      WHERE id = $1`,
    [id, JSON.stringify(response)],
  );
}

/** Escribe un evento de auditoría en la misma transacción de la acción. */
async function writeAudit(
  client: DbQueryable,
  event: {
    actorId: string;
    action: string;
    entity: string;
    entityId: string;
    summary: string;
  },
): Promise<void> {
  await client.query(
    `INSERT INTO audit_events
       (id, actor_id, action, entity, entity_id, summary, created_at)
     VALUES (gen_random_uuid(), $1, $2, $3, $4, $5, now())`,
    [
      event.actorId,
      event.action,
      event.entity,
      event.entityId,
      event.summary,
    ],
  );
}

/** Carga un pedido completo; si se da usuario, filtra por propietario en SQL. */
async function loadOrder(
  db: DbQueryable,
  orderId: string,
  userId?: string,
): Promise<OrderDetail | null> {
  const order = await db.query<OrderRow>(
    `SELECT id, numero_pedido, estado, total_cop, creado_en,
            (SELECT COUNT(*)::int FROM items_pedido ip WHERE ip.pedido_id = p.id) AS item_count
       FROM pedidos p
      WHERE p.id = $1${userId ? ' AND p.usuario_id = $2' : ''}`,
    userId ? [orderId, userId] : [orderId],
  );
  const row = order.rows[0];

  if (!row) {
    return null;
  }

  const [items, payment, history] = await Promise.all([
    db.query<OrderItemRow>(
      `SELECT id, presentacion_id, nombre_producto, nombre_marca, tamano_ml,
              precio_unitario_cop, cantidad
         FROM items_pedido WHERE pedido_id = $1 ORDER BY nombre_producto`,
      [orderId],
    ),
    db.query<PaymentRow>(
      `SELECT metodo, estado FROM pagos WHERE pedido_id = $1`,
      [orderId],
    ),
    db.query<StatusRow>(
      `SELECT estado, creado_en FROM order_status_history
        WHERE pedido_id = $1 ORDER BY creado_en ASC`,
      [orderId],
    ),
  ]);

  const statusChanges: StatusChange[] = history.rows.map((entry) => ({
    status: fromDbStatus(entry.estado),
    createdAt: entry.creado_en.toISOString(),
  }));
  if (statusChanges.length === 0) {
    statusChanges.push({
      status: fromDbStatus(row.estado),
      createdAt: row.creado_en.toISOString(),
    });
  }

  const shipping = await db.query<AddressRow>(
    `SELECT envio_nombre_destinatario AS nombre_destinatario,
            envio_telefono AS telefono, envio_departamento AS departamento,
            envio_ciudad AS ciudad, envio_direccion AS direccion,
            envio_referencias AS referencias, creado_en
       FROM pedidos WHERE id = $1`,
    [orderId],
  );
  const shippingRow = shipping.rows[0];
  const orderItems = items.rows.map(orderItemFrom);
  const subtotalCop = orderItems.reduce((sum, item) => sum + item.subtotalCop, 0);
  const totalCop = Number(row.total_cop);

  return {
    ...summaryFrom(row),
    items: orderItems,
    shipping: {
      recipientName: shippingRow?.nombre_destinatario ?? '',
      phone: shippingRow?.telefono ?? '',
      department: shippingRow?.departamento ?? '',
      city: shippingRow?.ciudad ?? '',
      street: shippingRow?.direccion ?? '',
      references: shippingRow?.referencias ?? null,
    },
    subtotalCop,
    shippingCop: Math.max(0, totalCop - subtotalCop),
    payment: {
      method: payment.rows[0]?.metodo ?? 'simulado',
      status: payment.rows[0]?.estado ?? 'aprobado_simulado',
    },
    statusHistory: statusChanges,
  };
}

/**
 * Construye el repositorio PostgreSQL de pedidos.
 * El pool se inyecta para poder usar repositorios falsos en pruebas.
 */
export function createOrdersRepository(db: Db): OrdersRepository {
  return {
    /** Devuelve los ítems crudos del carrito del usuario del token. */
    async getCart(userId) {
      const result = await db.query<CartRow>(
        `SELECT c.id,
                COALESCE(
                  json_agg(
                    json_build_object(
                      'id', i.id,
                      'presentation_id', i.presentacion_id,
                      'cantidad', i.cantidad
                    )
                  ) FILTER (WHERE i.id IS NOT NULL),
                  '[]'
                ) AS items
           FROM carritos c
           LEFT JOIN items_carrito i ON i.carrito_id = c.id
          WHERE c.usuario_id = $1
          GROUP BY c.id`,
        [userId],
      );
      const cart = result.rows[0];

      if (!cart) {
        return [];
      }

      return cart.items.map((item) => ({
        id: item.id,
        presentationId: item.presentation_id,
        quantity: item.cantidad,
      }));
    },

    /** Crea el carrito si no existe y suma la cantidad sin duplicar filas. */
    async addItem(userId, presentationId, quantity) {
      await db.transaction(async (client) => {
        await client.query(
          `INSERT INTO carritos (id, usuario_id, actualizado_en)
           VALUES (gen_random_uuid(), $1, now())
           ON CONFLICT (usuario_id) DO UPDATE SET actualizado_en = now()`,
          [userId],
        );
        await client.query(
          `INSERT INTO items_carrito
             (id, carrito_id, presentacion_id, cantidad)
           SELECT gen_random_uuid(), c.id, $2, $3
             FROM carritos c WHERE c.usuario_id = $1
           ON CONFLICT (carrito_id, presentacion_id)
           DO UPDATE SET cantidad = items_carrito.cantidad + EXCLUDED.cantidad`,
          [userId, presentationId, quantity],
        );
      });
    },

    /** Cambia la cantidad de un ítem propio; cero se traduce en eliminación. */
    async updateItem(userId, itemId, quantity) {
      await db.transaction(async (client) => {
        const owned = await client.query(
          `SELECT i.id
             FROM items_carrito i
             JOIN carritos c ON c.id = i.carrito_id
            WHERE i.id = $1 AND c.usuario_id = $2`,
          [itemId, userId],
        );

        if (owned.rowCount !== 1) {
          throw new AppError('NOT_FOUND', 'El ítem no existe.', 404);
        }

        if (quantity === 0) {
          await client.query(`DELETE FROM items_carrito WHERE id = $1`, [itemId]);
          return;
        }

        await client.query(
          `UPDATE items_carrito SET cantidad = $2 WHERE id = $1`,
          [itemId, quantity],
        );
      });
    },

    /** Elimina un ítem propio; si ya no existe, la operación es idempotente. */
    async removeItem(userId, itemId) {
      await db.transaction(async (client) => {
        const result = await client.query(
          `DELETE FROM items_carrito i
            USING carritos c
            WHERE i.id = $1 AND i.carrito_id = c.id AND c.usuario_id = $2`,
          [itemId, userId],
        );

        if (result.rowCount === 1) {
          return;
        }

        const foreign = await client.query(
          `SELECT i.id FROM items_carrito i WHERE i.id = $1`,
          [itemId],
        );
        if (foreign.rowCount === 1) {
          throw new AppError('NOT_FOUND', 'El ítem no existe.', 404);
        }
      });
    },

    /** Lista las direcciones propias, primero la predeterminada. */
    async listAddresses(userId) {
      const result = await db.query<AddressRow>(
        `SELECT id, nombre_destinatario, telefono, departamento, ciudad,
                direccion, referencias, es_principal, creado_en
           FROM direcciones
          WHERE usuario_id = $1
          ORDER BY es_principal DESC, creado_en DESC`,
        [userId],
      );
      return result.rows.map(addressFrom);
    },

    /** Busca una dirección propia o devuelve `null` sin revelar ajenas. */
    async getAddress(userId, addressId) {
      const result = await db.query<AddressRow>(
        `SELECT id, nombre_destinatario, telefono, departamento, ciudad,
                direccion, referencias, es_principal, creado_en
           FROM direcciones
          WHERE id = $1 AND usuario_id = $2`,
        [addressId, userId],
      );
      const row = result.rows[0];
      return row ? addressFrom(row) : null;
    },

    /** Crea una dirección y, si es principal, desmarca las demás. */
    async createAddress(userId, input, actor) {
      const id = await db.transaction(async (client) => {
        if (input.primary) {
          await client.query(
            `UPDATE direcciones SET es_principal = FALSE WHERE usuario_id = $1`,
            [userId],
          );
        }

        const result = await client.query<{ id: string }>(
          `INSERT INTO direcciones
             (id, usuario_id, nombre_destinatario, telefono, departamento,
              ciudad, direccion, referencias, es_principal)
           VALUES (gen_random_uuid(), $1, $2, $3, $4, $5, $6, $7, $8)
           RETURNING id`,
          [
            userId,
            input.recipientName,
            input.phone,
            input.department,
            input.city,
            input.street,
            input.references ?? null,
            input.primary ?? false,
          ],
        );
        const addressId = result.rows[0]?.id;
        if (!addressId) {
          throw new AppError('INTERNAL_ERROR', 'No se pudo crear la dirección.', 500);
        }

        await writeAudit(client, {
          actorId: actor.id,
          action: 'ADDRESS_CREATED',
          entity: 'address',
          entityId: addressId,
          summary: 'Dirección de envío creada.',
        });
        return addressId;
      });

      const address = await this.getAddress(userId, id);
      if (!address) {
        throw new AppError('NOT_FOUND', 'La dirección no existe.', 404);
      }
      return address;
    },

    /** Edita una dirección propia sin permitir cambiar el propietario. */
    async updateAddress(userId, addressId, input, actor) {
      await db.transaction(async (client) => {
        if (input.primary) {
          await client.query(
            `UPDATE direcciones SET es_principal = FALSE WHERE usuario_id = $1`,
            [userId],
          );
        }

        const result = await client.query<AddressRow>(
          `UPDATE direcciones
              SET nombre_destinatario = $1, telefono = $2, departamento = $3,
                  ciudad = $4, direccion = $5, referencias = $6, es_principal = $7
            WHERE id = $8 AND usuario_id = $9
           RETURNING id, nombre_destinatario, telefono, departamento, ciudad,
                     direccion, referencias, es_principal, creado_en`,
          [
            input.recipientName,
            input.phone,
            input.department,
            input.city,
            input.street,
            input.references ?? null,
            input.primary ?? false,
            addressId,
            userId,
          ],
        );
        if (!result.rows[0]) {
          throw new AppError('NOT_FOUND', 'La dirección no existe.', 404);
        }

        await writeAudit(client, {
          actorId: actor.id,
          action: 'ADDRESS_UPDATED',
          entity: 'address',
          entityId: addressId,
          summary: 'Dirección de envío actualizada.',
        });
      });

      const address = await this.getAddress(userId, addressId);
      if (!address) {
        throw new AppError('NOT_FOUND', 'La dirección no existe.', 404);
      }
      return address;
    },

    /** Elimina una dirección propia; no afecta copias ya usadas en pedidos. */
    async deleteAddress(userId, addressId) {
      await db.transaction(async (client) => {
        const result = await client.query(
          `DELETE FROM direcciones WHERE id = $1 AND usuario_id = $2`,
          [addressId, userId],
        );
        if (result.rowCount !== 1) {
          throw new AppError('NOT_FOUND', 'La dirección no existe.', 404);
        }
      });
    },

    /** Fusiona el carrito de invitado de forma idempotente. */
    async mergeCart(userId, items, idempotencyKey, bodyHash) {
      return db.transaction(async (client) => {
        const claim = await claimIdempotency(
          client,
          `cart:merge:${userId}`,
          idempotencyKey,
          bodyHash,
        );
        if ('replay' in claim && claim.replay !== undefined) {
          return claim.replay as CartItemRecord[];
        }

        await client.query(
          `INSERT INTO carritos (id, usuario_id, actualizado_en)
           VALUES (gen_random_uuid(), $1, now())
           ON CONFLICT (usuario_id) DO UPDATE SET actualizado_en = now()`,
          [userId],
        );

        for (const item of items) {
          await client.query(
            `INSERT INTO items_carrito
               (id, carrito_id, presentacion_id, cantidad)
             SELECT gen_random_uuid(), c.id, $2, $3
               FROM carritos c WHERE c.usuario_id = $1
             ON CONFLICT (carrito_id, presentacion_id)
             DO UPDATE SET cantidad = items_carrito.cantidad + EXCLUDED.cantidad`,
            [userId, item.presentationId, item.quantity],
          );
        }

        // El alias traduce el nombre SQL al contrato TypeScript y conserva el ID real.
        const rows = await client.query<CartItemRow>(
          `SELECT i.id, i.presentacion_id AS presentation_id, i.cantidad
             FROM items_carrito i
             JOIN carritos c ON c.id = i.carrito_id
            WHERE c.usuario_id = $1
            ORDER BY i.id`,
          [userId],
        );
        const cart = rows.rows.map((row) => ({
          id: row.id,
          presentationId: row.presentation_id,
          quantity: row.cantidad,
        }));

        await completeIdempotency(client, claim.id, cart);
        return cart;
      });
    },

    /**
     * Devuelve la respuesta de un checkout ya confirmado con la misma clave.
     * Se consulta antes de leer el carrito para que un reintento no vea CART_EMPTY.
     */
    async findOrderReplay(userId, idempotencyKey, bodyHash) {
      const result = await db.query<IdempotencyRow>(
        `SELECT id, body_hash, status, response_json
           FROM idempotency_keys
          WHERE scope = $1 AND key = $2`,
        [`orders:create:${userId}`, idempotencyKey],
      );
      const row = result.rows[0];

      if (!row) {
        return null;
      }

      if (row.body_hash !== bodyHash) {
        throw new AppError(
          'IDEMPOTENCY_CONFLICT',
          'La clave de idempotencia ya se usó con otro cuerpo.',
          409,
        );
      }

      if (row.status !== 'completed') {
        return null;
      }

      return row.response_json as OrderDetail;
    },

    /** Crea pedido, copia de ítems, pago simulado y auditoría en una transacción. */
    async createOrder(input) {
      let reserved = false;

      try {
        return await db.transaction(async (client) => {
          const claim = await claimIdempotency(
            client,
            `orders:create:${input.userId}`,
            input.idempotencyKey,
            input.bodyHash,
          );
          if ('replay' in claim && claim.replay !== undefined) {
            return claim.replay as OrderDetail;
          }

          const address = await client.query<AddressRow>(
            `SELECT id, nombre_destinatario, telefono, departamento, ciudad,
                    direccion, referencias
               FROM direcciones
              WHERE id = $1 AND usuario_id = $2`,
            [input.addressId, input.userId],
          );
          const shipping = address.rows[0];
          if (!shipping) {
            throw new AppError('NOT_FOUND', 'La dirección no existe.', 404);
          }

          // La reserva ocurre antes de insertar y se compensa si algo falla.
          await input.reserveStock(input.lines);
          reserved = true;

          const totalCop = input.lines.reduce(
            (sum, line) => sum + line.unitPriceCop * line.quantity,
            0,
          );
          const number = orderNumber();
          const order = await client.query<{ id: string }>(
            `INSERT INTO pedidos
               (id, usuario_id, numero_pedido, estado, total_cop, cliente_email,
                envio_nombre_destinatario, envio_telefono, envio_departamento,
                envio_ciudad, envio_direccion, envio_referencias)
             VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12)
             RETURNING id`,
            [
              input.orderId,
              input.userId,
              number,
              toDbStatus('paid'),
              totalCop,
              input.actor.email ?? null,
              shipping.nombre_destinatario,
              shipping.telefono,
              shipping.departamento,
              shipping.ciudad,
              shipping.direccion,
              shipping.referencias,
            ],
          );
          const orderId = order.rows[0]?.id;
          if (!orderId) {
            throw new AppError('INTERNAL_ERROR', 'No se pudo crear el pedido.', 500);
          }

          for (const line of input.lines) {
            await client.query(
              `INSERT INTO items_pedido
                 (id, pedido_id, presentacion_id, nombre_producto, nombre_marca,
                  tamano_ml, precio_unitario_cop, cantidad)
               VALUES (gen_random_uuid(), $1, $2, $3, $4, $5, $6, $7)`,
              [
                orderId,
                line.presentationId,
                line.productName,
                line.brandName,
                line.sizeMl,
                line.unitPriceCop,
                line.quantity,
              ],
            );
          }

          await client.query(
            `INSERT INTO pagos (id, pedido_id, metodo, estado, monto_cop)
             VALUES (gen_random_uuid(), $1, 'simulado', 'aprobado_simulado', $2)`,
            [orderId, totalCop],
          );
          await client.query(
            `INSERT INTO order_status_history (id, pedido_id, estado, creado_en)
             VALUES (gen_random_uuid(), $1, $2, now())`,
            [orderId, toDbStatus('paid')],
          );
          await client.query(
            `DELETE FROM items_carrito
              WHERE carrito_id IN (SELECT id FROM carritos WHERE usuario_id = $1)`,
            [input.userId],
          );
          await writeAudit(client, {
            actorId: input.actor.id,
            action: 'ORDER_CREATED',
            entity: 'order',
            entityId: orderId,
            summary: `Pedido ${number} creado por checkout simulado.`,
          });

          const detail = await loadOrder(client, orderId);
          if (!detail) {
            throw new AppError('INTERNAL_ERROR', 'No se pudo leer el pedido.', 500);
          }
          await completeIdempotency(client, claim.id, detail);
          return detail;
        });
      } catch (error) {
        if (reserved) {
          await input.releaseStock(input.lines).catch(() => undefined);
        }
        throw error;
      }
    },

    /** Historial propio paginado, del más reciente al más antiguo. */
    async listOrders(userId, page, pageSize) {
      const pagination = { page, pageSize };
      const count = await db.query<CountRow>(
        `SELECT COUNT(*)::int AS total FROM pedidos WHERE usuario_id = $1`,
        [userId],
      );
      const rows = await db.query<OrderRow>(
        `SELECT p.id, p.numero_pedido, p.estado, p.total_cop, p.creado_en,
                (SELECT COUNT(*)::int FROM items_pedido ip WHERE ip.pedido_id = p.id) AS item_count
           FROM pedidos p
          WHERE p.usuario_id = $1
          ORDER BY p.creado_en DESC
          LIMIT $2 OFFSET $3`,
        [userId, pageSize, offsetOf(pagination)],
      );
      return {
        data: rows.rows.map(summaryFrom),
        pagination: paginationOf(count.rows[0]?.total ?? 0, pagination),
      };
    },

    /** Detalle propio filtrando por identificador y usuario en la misma consulta. */
    async getOrder(userId, orderId) {
      return loadOrder(db, orderId, userId);
    },

    /** Listado administrativo con filtros combinados con AND. */
    async adminListOrders(filters) {
      const clauses: string[] = [];
      const values: unknown[] = [];
      const add = (clause: string, value: unknown): void => {
        values.push(value);
        clauses.push(clause.replace('?', `$${values.length}`));
      };

      if (filters.status) add('p.estado = ?', toDbStatus(filters.status));
      if (filters.from) add('p.creado_en >= ?', filters.from);
      if (filters.to) add('p.creado_en <= ?', filters.to);
      if (filters.orderNumber) {
        add('p.numero_pedido ILIKE ?', `%${filters.orderNumber}%`);
      }
      if (filters.customerEmail) {
        add('p.cliente_email ILIKE ?', `%${filters.customerEmail}%`);
      }
      const where = clauses.length > 0 ? ` AND ${clauses.join(' AND ')}` : '';

      const count = await db.query<CountRow>(
        `SELECT COUNT(*)::int AS total FROM pedidos p WHERE 1 = 1${where}`,
        values,
      );
      const paged = [...values, filters.pageSize, offsetOf(filters)];
      const rows = await db.query<OrderRow>(
        `SELECT p.id, p.numero_pedido, p.estado, p.total_cop, p.creado_en,
                p.cliente_email,
                (SELECT COUNT(*)::int FROM items_pedido ip WHERE ip.pedido_id = p.id) AS item_count
           FROM pedidos p
          WHERE 1 = 1${where}
          ORDER BY p.creado_en DESC
          LIMIT $${paged.length - 1} OFFSET $${paged.length}`,
        paged,
      );
      return {
        data: rows.rows.map(summaryFrom),
        pagination: paginationOf(count.rows[0]?.total ?? 0, filters),
      };
    },

    /** Detalle administrativo sin filtro de propietario. */
    async adminGetOrder(orderId) {
      return loadOrder(db, orderId);
    },

    /** Avanza el estado validando transición y concurrencia optimista. */
    async updateStatus(orderId, expected, next, actor) {
      await db.transaction(async (client) => {
        const current = await client.query<{ estado: string }>(
          `SELECT estado FROM pedidos WHERE id = $1 FOR UPDATE`,
          [orderId],
        );
        const currentStatus = current.rows[0] && fromDbStatus(current.rows[0].estado);

        if (!currentStatus) {
          throw new AppError('NOT_FOUND', 'El pedido no existe.', 404);
        }
        if (currentStatus !== expected) {
          throw new AppError(
            'STALE_STATE',
            'El pedido cambió; recárgalo antes de reintentar.',
            409,
          );
        }
        if (!TRANSITIONS[expected].includes(next)) {
          throw new AppError(
            'INVALID_TRANSITION',
            `Desde ${expected} solo se puede avanzar a ${TRANSITIONS[expected].join(', ')}.`,
            409,
          );
        }

        await client.query(
          `UPDATE pedidos SET estado = $2 WHERE id = $1`,
          [orderId, toDbStatus(next)],
        );
        await client.query(
          `INSERT INTO order_status_history (id, pedido_id, estado, creado_en)
           VALUES (gen_random_uuid(), $1, $2, now())`,
          [orderId, toDbStatus(next)],
        );
        await writeAudit(client, {
          actorId: actor.id,
          action: 'ORDER_STATUS_CHANGED',
          entity: 'order',
          entityId: orderId,
          summary: `Estado cambiado de ${expected} a ${next}.`,
        });
      });

      const detail = await loadOrder(db, orderId);
      if (!detail) {
        throw new AppError('NOT_FOUND', 'El pedido no existe.', 404);
      }
      return detail;
    },

    /** Consulta la auditoría local con filtros de CU-23. */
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
      const count = await db.query<CountRow>(
        `SELECT COUNT(*)::int AS total FROM audit_events${where}`,
        values,
      );
      const paged = [...values, filters.pageSize, offsetOf(filters)];
      const rows = await db.query<AuditRow>(
        `SELECT id, actor_id, action, entity, entity_id, summary, created_at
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
