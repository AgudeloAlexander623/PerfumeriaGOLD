import { describe, expect, it, vi } from 'vitest';
import { AppError } from '@perfumesgold/shared';
import type {
  CatalogClient,
  CatalogPresentation,
  StockReservation,
} from '../src/clients/catalog.js';
import type {
  Actor,
  Address,
  CartItemRecord,
  OrderDetail,
  OrderLineInput,
} from '../src/domain/orders.js';
import type { OrdersRepository } from '../src/repositories/orders.js';
import {
  addToCart,
  cartWithPrices,
  checkout,
  mergeGuestCart,
  updateCartQuantity,
} from '../src/services/orders.js';

const PRESENTATION: CatalogPresentation = {
  id: '11111111-1111-4111-8111-111111111111',
  productId: '22222222-2222-4222-8222-222222222222',
  productName: 'Noir Absolu',
  brandName: 'GOLD',
  sku: 'GOLD-NOIR-100',
  sizeMl: 100,
  priceCop: 250_000,
  stock: 5,
  active: true,
};

const ADDRESS: Address = {
  id: '33333333-3333-4333-8333-333333333333',
  recipientName: 'Ana Pérez',
  phone: '3001234567',
  department: 'Antioquia',
  city: 'Medellín',
  street: 'Calle 1 # 2-3',
  references: null,
  primary: true,
  createdAt: '2026-01-01T00:00:00.000Z',
};

const ACTOR: Actor = { id: '44444444-4444-4444-8444-444444444444' };

/** Cliente de catálogo falso que registra reservas y liberaciones. */
function fakeCatalog(
  presentations: CatalogPresentation[] = [PRESENTATION],
): CatalogClient & { reservations: StockReservation[]; releases: StockReservation[] } {
  const reservations: StockReservation[] = [];
  const releases: StockReservation[] = [];

  return {
    reservations,
    releases,
    async getPresentations(ids) {
      return presentations.filter((item) => ids.includes(item.id));
    },
    async reserveStock(input) {
      reservations.push(input);
    },
    async releaseStock(input) {
      releases.push(input);
    },
  };
}

/** Repositorio falso con valores por defecto para probar solo la capa de servicio. */
function fakeRepository(
  overrides: Partial<OrdersRepository> = {},
): OrdersRepository {
  const base: OrdersRepository = {
    getCart: async () => [],
    addItem: async () => undefined,
    updateItem: async () => undefined,
    removeItem: async () => undefined,
    listAddresses: async () => [],
    getAddress: async () => ADDRESS,
    createAddress: async () => ADDRESS,
    updateAddress: async () => ADDRESS,
    deleteAddress: async () => undefined,
    mergeCart: async () => [],
    findOrderReplay: async () => null,
    createOrder: async () => {
      throw new Error('createOrder no configurado');
    },
    listOrders: async () => ({
      data: [],
      pagination: { page: 1, pageSize: 20, total: 0, totalPages: 1 },
    }),
    getOrder: async () => null,
    adminListOrders: async () => ({
      data: [],
      pagination: { page: 1, pageSize: 20, total: 0, totalPages: 1 },
    }),
    adminGetOrder: async () => null,
    updateStatus: async () => {
      throw new Error('updateStatus no configurado');
    },
    listAudit: async () => ({
      data: [],
      pagination: { page: 1, pageSize: 20, total: 0, totalPages: 1 },
    }),
  };

  return { ...base, ...overrides };
}

function cartItem(quantity: number): CartItemRecord {
  return { id: 'item-1', presentationId: PRESENTATION.id, quantity };
}

function orderDetail(): OrderDetail {
  return {
    id: '55555555-5555-4555-8555-555555555555',
    number: 'PPD-20260101-ABC123',
    status: 'paid',
    totalCop: 250_000,
    itemCount: 1,
    createdAt: '2026-01-01T00:00:00.000Z',
    items: [],
    shipping: {
      recipientName: ADDRESS.recipientName,
      phone: ADDRESS.phone,
      department: ADDRESS.department,
      city: ADDRESS.city,
      street: ADDRESS.street,
      references: null,
    },
    subtotalCop: 250_000,
    shippingCop: 0,
    payment: { method: 'simulado', status: 'aprobado_simulado' },
    statusHistory: [{ status: 'paid', createdAt: '2026-01-01T00:00:00.000Z' }],
  };
}

describe('carrito', () => {
  it('calcula subtotal y disponibilidad con precios del catálogo', async () => {
    const inactive: CatalogPresentation = {
      ...PRESENTATION,
      id: '66666666-6666-4666-8666-666666666666',
      active: false,
      stock: 0,
    };
    const cart: CartItemRecord[] = [
      cartItem(2),
      { id: 'item-2', presentationId: inactive.id, quantity: 1 },
    ];

    const result = await cartWithPrices(cart, fakeCatalog([PRESENTATION, inactive]));

    expect(result.subtotalCop).toBe(750_000);
    expect(result.totalCop).toBe(750_000);
    expect(result.available).toBe(false);
    expect(result.items[0]).toMatchObject({
      productName: 'Noir Absolu',
      unitPriceCop: 250_000,
      subtotalCop: 500_000,
      available: true,
    });
    expect(result.items[1]).toMatchObject({
      productName: 'Noir Absolu',
      available: false,
    });
  });

  it('suma cantidades y rechaza superar el stock', async () => {
    let quantity = 2;
    const addItem = vi.fn(async () => {
      quantity += 3;
    });
    const repository = fakeRepository({
      getCart: async () => [cartItem(quantity)],
      addItem,
    });

    const added = await addToCart(
      repository,
      fakeCatalog(),
      'user',
      PRESENTATION.id,
      3,
    );

    expect(addItem).toHaveBeenCalledWith('user', PRESENTATION.id, 3);
    expect(added.items[0]?.quantity).toBe(5);

    await expect(
      addToCart(repository, fakeCatalog(), 'user', PRESENTATION.id, 1),
    ).rejects.toMatchObject({ code: 'STOCK_LIMIT_EXCEEDED', statusCode: 409 });
  });

  it('delega en la eliminación cuando la cantidad es cero', async () => {
    const updateItem = vi.fn(async () => undefined);
    const repository = fakeRepository({
      getCart: async () => [cartItem(1)],
      updateItem,
    });

    await updateCartQuantity(repository, fakeCatalog(), 'user', 'item-1', 0);

    expect(updateItem).toHaveBeenCalledWith('user', 'item-1', 0);
  });

  it('recorta la cantidad de invitado al stock real', async () => {
    const mergeCart = vi.fn(async () => [cartItem(5)]);
    const repository = fakeRepository({
      getCart: async () => [cartItem(1)],
      mergeCart,
    });

    await mergeGuestCart(
      repository,
      fakeCatalog(),
      'user',
      [{ presentationId: PRESENTATION.id, quantity: 10 }],
      '77777777-7777-4777-8777-777777777777',
      'hash',
    );

    expect(mergeCart).toHaveBeenCalledWith(
      'user',
      [{ presentationId: PRESENTATION.id, quantity: 4 }],
      '77777777-7777-4777-8777-777777777777',
      'hash',
    );
  });

  it('registra la idempotencia aunque no haya cambios que fusionar', async () => {
    const mergeCart = vi.fn(async () => [cartItem(5)]);
    const repository = fakeRepository({
      getCart: async () => [cartItem(5)],
      mergeCart,
    });

    await mergeGuestCart(
      repository,
      fakeCatalog(),
      'user',
      [{ presentationId: PRESENTATION.id, quantity: 1 }],
      '88888888-8888-4888-8888-888888888888',
      'hash',
    );

    expect(mergeCart).toHaveBeenCalledWith(
      'user',
      [],
      '88888888-8888-4888-8888-888888888888',
      'hash',
    );
  });
});

describe('checkout', () => {
  it('devuelve el pedido original antes de mirar el carrito', async () => {
    const original = orderDetail();
    const getCart = vi.fn(async () => {
      throw new Error('no debe leer el carrito');
    });
    const repository = fakeRepository({
      findOrderReplay: async () => original,
      getCart,
    });

    const result = await checkout(
      repository,
      fakeCatalog(),
      'user',
      ADDRESS.id,
      '99999999-9999-4999-8999-999999999999',
      'hash',
      ACTOR,
    );

    expect(result).toEqual(original);
    expect(getCart).not.toHaveBeenCalled();
  });

  it('rechaza carrito vacío y direcciones inexistentes', async () => {
    const empty = fakeRepository();

    await expect(
      checkout(
        empty,
        fakeCatalog(),
        'user',
        ADDRESS.id,
        '99999999-9999-4999-8999-999999999999',
        'hash',
        ACTOR,
      ),
    ).rejects.toMatchObject({ code: 'CART_EMPTY', statusCode: 409 });

    const noAddress = fakeRepository({
      getCart: async () => [cartItem(1)],
      getAddress: async () => null,
    });

    await expect(
      checkout(
        noAddress,
        fakeCatalog(),
        'user',
        ADDRESS.id,
        '99999999-9999-4999-8999-999999999999',
        'hash',
        ACTOR,
      ),
    ).rejects.toMatchObject({ code: 'NOT_FOUND', statusCode: 404 });
  });

  it('bloquea el checkout si el stock cambió desde que se agregó al carrito', async () => {
    const repository = fakeRepository({
      getCart: async () => [cartItem(3)],
    });

    await expect(
      checkout(
        repository,
        fakeCatalog([{ ...PRESENTATION, stock: 2 }]),
        'user',
        ADDRESS.id,
        '99999999-9999-4999-8999-999999999999',
        'hash',
        ACTOR,
      ),
    ).rejects.toMatchObject({ code: 'OUT_OF_STOCK', statusCode: 409 });
  });

  it('construye las líneas y delega la reserva en el repositorio', async () => {
    const catalog = fakeCatalog();
    const original = orderDetail();
    let lines: OrderLineInput[] = [];
    const repository = fakeRepository({
      getCart: async () => [cartItem(2)],
      createOrder: async (input) => {
        lines = input.lines;
        await input.reserveStock(input.lines);
        return original;
      },
    });

    const result = await checkout(
      repository,
      catalog,
      'user',
      ADDRESS.id,
      '99999999-9999-4999-8999-999999999999',
      'hash',
      ACTOR,
    );

    expect(result).toEqual(original);
    expect(lines).toEqual([
      {
        presentationId: PRESENTATION.id,
        productName: PRESENTATION.productName,
        brandName: PRESENTATION.brandName,
        sizeMl: PRESENTATION.sizeMl,
        unitPriceCop: PRESENTATION.priceCop,
        quantity: 2,
      },
    ]);
    expect(catalog.reservations).toHaveLength(1);
    expect(catalog.reservations[0]?.items).toEqual([
      { presentationId: PRESENTATION.id, quantity: 2 },
    ]);
  });

  it('conserva el envelope de error de negocio', async () => {
    const repository = fakeRepository({
      getCart: async () => [cartItem(1)],
      createOrder: async () => {
        throw new AppError('OUT_OF_STOCK', 'Sin stock.', 409);
      },
    });

    await expect(
      checkout(
        repository,
        fakeCatalog(),
        'user',
        ADDRESS.id,
        '99999999-9999-4999-8999-999999999999',
        'hash',
        ACTOR,
      ),
    ).rejects.toBeInstanceOf(AppError);
  });
});
