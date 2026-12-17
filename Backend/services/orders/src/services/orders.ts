import { randomUUID } from 'node:crypto';
import { AppError } from '@perfumesgold/shared';
import type { CatalogClient, CatalogPresentation } from '../clients/catalog.js';
import type {
  Actor,
  Cart,
  CartItemRecord,
  CartLine,
  OrderDetail,
  OrderLineInput,
} from '../domain/orders.js';
import type { OrdersRepository } from '../repositories/orders.js';

const MAX_ITEM_QUANTITY = 100;

/**
 * Enriqueta los ítems del carrito con precio y stock actuales.
 * Un producto retirado se marca no disponible en vez de romper todo el carrito.
 */
export async function cartWithPrices(
  cart: CartItemRecord[],
  catalog: CatalogClient,
): Promise<Cart> {
  const presentations = await catalog.getPresentations(
    cart.map((item) => item.presentationId),
  );
  const byId = new Map(presentations.map((item) => [item.id, item]));

  const lines = cart.map((item): CartLine => {
    const presentation = byId.get(item.presentationId);
    const available = Boolean(
      presentation?.active && presentation.stock >= item.quantity,
    );
    const unitPriceCop = presentation?.priceCop ?? 0;

    return {
      id: item.id,
      presentationId: item.presentationId,
      quantity: item.quantity,
      productName: presentation?.productName ?? 'Producto no disponible',
      brandName: presentation?.brandName ?? '',
      sku: presentation?.sku ?? '',
      sizeMl: presentation?.sizeMl ?? 0,
      unitPriceCop,
      subtotalCop: unitPriceCop * item.quantity,
      stock: presentation?.stock ?? 0,
      available,
    };
  });

  const subtotalCop = lines.reduce((sum, line) => sum + line.subtotalCop, 0);

  return {
    items: lines,
    subtotalCop,
    totalCop: subtotalCop,
    available: lines.every((line) => line.available),
  };
}

/**
 * Valida una presentación antes de escribir en el carrito.
 * Así nunca se guarda una fila con precio o stock inventados por el cliente.
 */
async function presentationFor(
  catalog: CatalogClient,
  presentationId: string,
): Promise<CatalogPresentation> {
  const presentations = await catalog.getPresentations([presentationId]);
  const presentation = presentations[0];

  if (!presentation || !presentation.active) {
    throw new AppError(
      'PRESENTATION_NOT_FOUND',
      'La presentación no está disponible.',
      404,
    );
  }

  return presentation;
}

/**
 * Agrega una presentación sumando cantidades y respetando stock y tope.
 * El precio no se guarda: se recalcula al mostrar el carrito.
 */
export async function addToCart(
  repository: OrdersRepository,
  catalog: CatalogClient,
  userId: string,
  presentationId: string,
  quantity: number,
): Promise<Cart> {
  const presentation = await presentationFor(catalog, presentationId);
  const current = await repository.getCart(userId);
  const existing = current.find((item) => item.presentationId === presentationId);
  const nextQuantity = (existing?.quantity ?? 0) + quantity;
  const maxQuantity = Math.min(presentation.stock, MAX_ITEM_QUANTITY);

  if (nextQuantity > maxQuantity) {
    throw new AppError(
      'STOCK_LIMIT_EXCEEDED',
      'La cantidad supera el stock disponible.',
      409,
      [
        {
          field: 'quantity',
          code: 'STOCK_LIMIT',
          message: `La cantidad máxima disponible es ${maxQuantity}.`,
        },
      ],
    );
  }

  await repository.addItem(userId, presentationId, quantity);
  return cartWithPrices(await repository.getCart(userId), catalog);
}

/**
 * Actualiza una cantidad propia; cero delega en la eliminación de CU-14.
 * Se responde 404 para no confirmar la existencia de ítems ajenos.
 */
export async function updateCartQuantity(
  repository: OrdersRepository,
  catalog: CatalogClient,
  userId: string,
  itemId: string,
  quantity: number,
): Promise<Cart> {
  const cart = await repository.getCart(userId);
  const item = cart.find((entry) => entry.id === itemId);

  if (!item) {
    throw new AppError('NOT_FOUND', 'El ítem no existe.', 404);
  }

  if (quantity > 0) {
    const presentation = await presentationFor(catalog, item.presentationId);
    const maxQuantity = Math.min(presentation.stock, MAX_ITEM_QUANTITY);

    if (quantity > maxQuantity) {
      throw new AppError(
        'STOCK_LIMIT_EXCEEDED',
        'La cantidad supera el stock disponible.',
        409,
        [
          {
            field: 'quantity',
            code: 'STOCK_LIMIT',
            message: `La cantidad máxima disponible es ${maxQuantity}.`,
          },
        ],
      );
    }
  }

  await repository.updateItem(userId, itemId, quantity);
  return cartWithPrices(await repository.getCart(userId), catalog);
}

/**
 * Fusiona el carrito de invitado sin perder ítems útiles.
 * Los ítems inválidos se omiten y las cantidades se recortan al stock real.
 */
export async function mergeGuestCart(
  repository: OrdersRepository,
  catalog: CatalogClient,
  userId: string,
  items: Array<{ presentationId: string; quantity: number }>,
  idempotencyKey: string,
  bodyHash: string,
): Promise<Cart> {
  const current = await repository.getCart(userId);
  const currentByPresentation = new Map(
    current.map((item) => [item.presentationId, item.quantity]),
  );
  const presentations = await catalog.getPresentations(
    items.map((item) => item.presentationId),
  );
  const byId = new Map(presentations.map((item) => [item.id, item]));
  const adjusted: Array<{ presentationId: string; quantity: number }> = [];

  for (const item of items) {
    const presentation = byId.get(item.presentationId);
    if (!presentation?.active) {
      continue;
    }

    const existing = currentByPresentation.get(item.presentationId) ?? 0;
    const target = Math.min(
      existing + item.quantity,
      presentation.stock,
      MAX_ITEM_QUANTITY,
    );
    const increment = target - existing;

    if (increment > 0) {
      adjusted.push({ presentationId: item.presentationId, quantity: increment });
    }
  }

  // Se registra la clave incluso sin cambios para que el reintento sea estable.
  const merged = await repository.mergeCart(
    userId,
    adjusted,
    idempotencyKey,
    bodyHash,
  );
  return cartWithPrices(merged, catalog);
}

/**
 * Convierte el carrito en pedido con precios y stock vigentes.
 * La reserva se compensa si la transacción de pedidos falla.
 */
export async function checkout(
  repository: OrdersRepository,
  catalog: CatalogClient,
  userId: string,
  addressId: string,
  idempotencyKey: string,
  bodyHash: string,
  actor: Actor,
): Promise<OrderDetail> {
  // Un reintento del mismo checkout devuelve el pedido original aunque el
  // carrito ya se haya vaciado; así la idempotencia no depende del estado actual.
  const replay = await repository.findOrderReplay(
    userId,
    idempotencyKey,
    bodyHash,
  );
  if (replay) {
    return replay;
  }

  const cart = await repository.getCart(userId);

  if (cart.length === 0) {
    throw new AppError('CART_EMPTY', 'El carrito está vacío.', 409);
  }

  const address = await repository.getAddress(userId, addressId);
  if (!address) {
    throw new AppError('NOT_FOUND', 'La dirección no existe.', 404);
  }

  const presentations = await catalog.getPresentations(
    cart.map((item) => item.presentationId),
  );
  const byId = new Map(presentations.map((item) => [item.id, item]));
  const lines: OrderLineInput[] = [];

  for (const item of cart) {
    const presentation = byId.get(item.presentationId);

    if (!presentation?.active) {
      throw new AppError(
        'ITEM_UNAVAILABLE',
        'Un producto del carrito ya no está disponible.',
        409,
      );
    }

    if (presentation.stock < item.quantity) {
      throw new AppError(
        'OUT_OF_STOCK',
        'Un producto del carrito no tiene stock suficiente.',
        409,
        [
          {
            field: 'items',
            code: 'STOCK_LIMIT',
            message: `${presentation.productName}: disponible ${presentation.stock}.`,
          },
        ],
      );
    }

    lines.push({
      presentationId: presentation.id,
      productName: presentation.productName,
      brandName: presentation.brandName,
      sizeMl: presentation.sizeMl,
      unitPriceCop: presentation.priceCop,
      quantity: item.quantity,
    });
  }

  const orderId = randomUUID();
  const reservation = lines.map((line) => ({
    presentationId: line.presentationId,
    quantity: line.quantity,
  }));

  return repository.createOrder({
    orderId,
    userId,
    addressId,
    lines,
    idempotencyKey,
    bodyHash,
    actor,
    reserveStock: () =>
      catalog.reserveStock({ orderId, actorId: userId, items: reservation }),
    releaseStock: () =>
      catalog.releaseStock({ orderId, actorId: userId, items: reservation }),
  });
}
