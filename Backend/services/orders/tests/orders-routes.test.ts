import { exportSPKI, generateKeyPair, SignJWT, type CryptoKey } from 'jose';
import type { FastifyInstance } from 'fastify';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { configureJwtAuth, createApp } from '@perfumesgold/shared';
import type { CatalogClient } from '../src/clients/catalog.js';
import type { OrdersRepository } from '../src/repositories/orders.js';
import { registerOrdersRoutes } from '../src/routes/orders.js';

const ISSUER = 'perfumesgold-security';
const AUDIENCE = 'perfumesgold-api';
const SUBJECT = '11111111-1111-4111-8111-111111111111';

let privateKey: CryptoKey;
let publicKeyPem: string;
let app: FastifyInstance;
let repository: OrdersRepository;

function token(roles: string[] = ['customer']): Promise<string> {
  const now = Math.floor(Date.now() / 1000);

  return new SignJWT({ roles, typ: 'access' })
    .setProtectedHeader({ alg: 'RS256' })
    .setSubject(SUBJECT)
    .setIssuer(ISSUER)
    .setAudience(AUDIENCE)
    .setIssuedAt(now)
    .setExpirationTime(now + 900)
    .setJti('22222222-2222-4222-8222-222222222222')
    .sign(privateKey);
}

function authorization(bearer: string): Record<string, string> {
  return { authorization: `Bearer ${bearer}` };
}

/** Repositorio falso con respuestas mínimas para probar autenticación y rutas. */
function fakeRepository(): OrdersRepository {
  return {
    getCart: async () => [],
    addItem: async () => undefined,
    updateItem: async () => undefined,
    removeItem: async () => undefined,
    listAddresses: async () => [],
    getAddress: async () => null,
    createAddress: async () => {
      throw new Error('no usado');
    },
    updateAddress: async () => {
      throw new Error('no usado');
    },
    deleteAddress: async () => undefined,
    mergeCart: async () => [],
    findOrderReplay: async () => null,
    createOrder: async () => {
      throw new Error('no usado');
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
      throw new Error('no usado');
    },
    listAudit: async () => ({
      data: [],
      pagination: { page: 1, pageSize: 20, total: 0, totalPages: 1 },
    }),
  };
}

const catalog: CatalogClient = {
  getPresentations: async () => [],
  reserveStock: async () => undefined,
  releaseStock: async () => undefined,
};

beforeAll(async () => {
  const pair = await generateKeyPair('RS256');
  privateKey = pair.privateKey;
  publicKeyPem = await exportSPKI(pair.publicKey);

  repository = fakeRepository();
  app = await createApp({ name: 'orders-test', logLevel: 'silent' });
  await configureJwtAuth(app, {
    NODE_ENV: 'test',
    JWT_PUBLIC_KEY: publicKeyPem,
    JWT_ISSUER: ISSUER,
    JWT_AUDIENCE: AUDIENCE,
  });
  await registerOrdersRoutes(app, repository, catalog);
});

afterAll(async () => {
  await app.close();
});

describe('rutas de pedidos', () => {
  it('deja público el health del servicio', async () => {
    const response = await app.inject({ method: 'GET', url: '/health' });

    expect(response.statusCode).toBe(200);
  });

  it('exige token en el carrito', async () => {
    const response = await app.inject({ method: 'GET', url: '/api/v1/cart' });

    expect(response.statusCode).toBe(401);
  });

  it('devuelve el carrito del usuario autenticado', async () => {
    const response = await app.inject({
      method: 'GET',
      url: '/api/v1/cart',
      headers: authorization(await token()),
    });

    expect(response.statusCode).toBe(200);
    expect(response.json()).toEqual({
      items: [],
      subtotalCop: 0,
      totalCop: 0,
      available: true,
    });
  });

  it('exige la cabecera Idempotency-Key en el checkout', async () => {
    const response = await app.inject({
      method: 'POST',
      url: '/api/v1/orders',
      headers: authorization(await token()),
      payload: { addressId: '33333333-3333-4333-8333-333333333333' },
    });

    expect(response.statusCode).toBe(400);
    expect(response.json().error.code).toBe('IDEMPOTENCY_KEY_REQUIRED');
  });

  it('protege la administración con el rol admin', async () => {
    const customer = await app.inject({
      method: 'GET',
      url: '/api/v1/admin/orders',
      headers: authorization(await token(['customer'])),
    });
    const admin = await app.inject({
      method: 'GET',
      url: '/api/v1/admin/orders',
      headers: authorization(await token(['admin'])),
    });

    expect(customer.statusCode).toBe(403);
    expect(admin.statusCode).toBe(200);
  });

  it('no permite leer un pedido ajeno', async () => {
    const spy = vi.spyOn(repository, 'getOrder');
    const response = await app.inject({
      method: 'GET',
      url: '/api/v1/orders/44444444-4444-4444-8444-444444444444',
      headers: authorization(await token()),
    });

    expect(response.statusCode).toBe(404);
    expect(spy).toHaveBeenCalledWith(
      SUBJECT,
      '44444444-4444-4444-8444-444444444444',
    );
    spy.mockRestore();
  });
});
