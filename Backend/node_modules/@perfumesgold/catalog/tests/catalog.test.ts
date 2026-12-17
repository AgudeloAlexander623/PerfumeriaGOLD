import { exportSPKI, generateKeyPair, SignJWT, type CryptoKey } from 'jose';
import type { FastifyInstance } from 'fastify';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { configureJwtAuth, createApp } from '@perfumesgold/shared';
import type { ProductDetail } from '../src/domain/catalog.js';
import type { CatalogRepository } from '../src/repositories/catalog.js';
import { registerCatalogRoutes } from '../src/routes/catalog.js';

const ISSUER = 'perfumesgold-security';
const AUDIENCE = 'perfumesgold-api';
const SUBJECT = '11111111-1111-4111-8111-111111111111';
const INTERNAL_TOKEN = 'test-internal-token';
const PRODUCT_ID = '22222222-2222-4222-8222-222222222222';

const BRAND = {
  id: '33333333-3333-4333-8333-333333333333',
  name: 'GOLD',
  slug: 'gold',
  active: true,
};

const CATEGORY = {
  id: '44444444-4444-4444-8444-444444444444',
  name: 'Amaderada',
  slug: 'amaderada',
  active: true,
};

const PRODUCT: ProductDetail = {
  id: PRODUCT_ID,
  name: 'Noir Absolu',
  slug: 'noir-absolu',
  description: null,
  gender: 'unisex',
  imageUrl: null,
  brand: { id: BRAND.id, name: BRAND.name, slug: BRAND.slug },
  category: { id: CATEGORY.id, name: CATEGORY.name },
  minPriceCop: 250_000,
  stockTotal: 5,
  active: true,
  presentations: [
    {
      id: '55555555-5555-4555-8555-555555555555',
      sku: 'GOLD-NOIR-100',
      sizeMl: 100,
      priceCop: 250_000,
      stock: 5,
      active: true,
    },
  ],
};

let privateKey: CryptoKey;
let publicKeyPem: string;
let app: FastifyInstance;
let repository: CatalogRepository;
let releaseStock: ReturnType<typeof vi.fn>;

function token(roles: string[] = ['customer']): Promise<string> {
  const now = Math.floor(Date.now() / 1000);

  return new SignJWT({ roles, typ: 'access' })
    .setProtectedHeader({ alg: 'RS256' })
    .setSubject(SUBJECT)
    .setIssuer(ISSUER)
    .setAudience(AUDIENCE)
    .setIssuedAt(now)
    .setExpirationTime(now + 900)
    .setJti('66666666-6666-4666-8666-666666666666')
    .sign(privateKey);
}

function authorization(bearer: string): Record<string, string> {
  return { authorization: `Bearer ${bearer}` };
}

/** Repositorio falso: las pruebas de rutas no dependen de PostgreSQL. */
function fakeRepository(): CatalogRepository {
  releaseStock = vi.fn(async () => undefined);

  return {
    listProducts: async () => ({
      data: [PRODUCT],
      pagination: { page: 1, pageSize: 20, total: 1, totalPages: 1 },
    }),
    getProduct: async (id) => (id === PRODUCT_ID ? PRODUCT : null),
    listBrands: async () => [BRAND],
    listCategories: async () => [CATEGORY],
    listAdminBrands: async () => [BRAND],
    listAdminCategories: async () => [CATEGORY],
    getAvailablePresentations: async () => [
      {
        ...PRODUCT.presentations[0]!,
        productId: PRODUCT_ID,
        productName: PRODUCT.name,
        brandName: PRODUCT.brand.name,
      },
    ],
    reserveStock: async () => undefined,
    releaseStock,
    listAdminProducts: async () => ({
      data: [PRODUCT],
      pagination: { page: 1, pageSize: 20, total: 1, totalPages: 1 },
    }),
    createProduct: async () => PRODUCT,
    updateProduct: async () => PRODUCT,
    createBrand: async () => BRAND,
    updateBrand: async () => BRAND,
    createCategory: async () => CATEGORY,
    updateCategory: async () => CATEGORY,
    listAudit: async () => ({
      data: [],
      pagination: { page: 1, pageSize: 20, total: 0, totalPages: 1 },
    }),
  };
}

beforeAll(async () => {
  const pair = await generateKeyPair('RS256');
  privateKey = pair.privateKey;
  publicKeyPem = await exportSPKI(pair.publicKey);

  repository = fakeRepository();
  app = await createApp({ name: 'catalog-test', logLevel: 'silent' });
  await configureJwtAuth(app, {
    NODE_ENV: 'test',
    JWT_PUBLIC_KEY: publicKeyPem,
    JWT_ISSUER: ISSUER,
    JWT_AUDIENCE: AUDIENCE,
  });
  await registerCatalogRoutes(app, repository, INTERNAL_TOKEN);
});

afterAll(async () => {
  await app.close();
});

describe('rutas públicas de catálogo', () => {
  it('lista productos sin token y devuelve paginación', async () => {
    const response = await app.inject({ method: 'GET', url: '/api/v1/products' });

    expect(response.statusCode).toBe(200);
    expect(response.json()).toMatchObject({
      data: [{ id: PRODUCT_ID, name: 'Noir Absolu' }],
      pagination: { page: 1, total: 1 },
    });
  });

  it('responde 404 cuando el producto no existe', async () => {
    const response = await app.inject({
      method: 'GET',
      url: '/api/v1/products/77777777-7777-4777-8777-777777777777',
    });

    expect(response.statusCode).toBe(404);
    expect(response.json().error.code).toBe('NOT_FOUND');
  });
});

describe('rutas administrativas de catálogo', () => {
  it('exige token válido', async () => {
    const response = await app.inject({
      method: 'GET',
      url: '/api/v1/admin/products',
    });

    expect(response.statusCode).toBe(401);
  });

  it('rechaza a un cliente sin rol admin', async () => {
    const response = await app.inject({
      method: 'GET',
      url: '/api/v1/admin/products',
      headers: authorization(await token(['customer'])),
    });

    expect(response.statusCode).toBe(403);
    expect(response.json().error.code).toBe('FORBIDDEN');
  });

  it('permite listar productos inactivos a un administrador', async () => {
    const response = await app.inject({
      method: 'GET',
      url: '/api/v1/admin/products',
      headers: authorization(await token(['admin'])),
    });

    expect(response.statusCode).toBe(200);
    expect(response.json().data).toHaveLength(1);
  });

  it('crea un producto con imagen data URL y presentaciones de 30, 50 y 100 ml', async () => {
    const imageUrl = 'data:image/png;base64,iVBORw0KGgo=';
    const createProduct = vi
      .spyOn(repository, 'createProduct')
      .mockResolvedValueOnce({ ...PRODUCT, imageUrl });

    const response = await app.inject({
      method: 'POST',
      url: '/api/v1/admin/products',
      headers: authorization(await token(['admin'])),
      payload: {
        name: 'Noir Absolu',
        slug: 'noir-absolu',
        description: 'Fragancia de prueba con imagen cargada.',
        gender: 'unisex',
        imageUrl,
        brandId: BRAND.id,
        categoryId: CATEGORY.id,
        presentations: [
          { sku: 'GOLD-NOIR-30', sizeMl: 30, priceCop: 95_000, stock: 4 },
          { sku: 'GOLD-NOIR-50', sizeMl: 50, priceCop: 145_000, stock: 3 },
          { sku: 'GOLD-NOIR-100', sizeMl: 100, priceCop: 250_000, stock: 2 },
        ],
      },
    });

    expect(response.statusCode).toBe(201);
    expect(response.json()).toMatchObject({ imageUrl, active: true });
    expect(createProduct).toHaveBeenCalledWith(
      expect.objectContaining({
        imageUrl,
        presentations: expect.arrayContaining([
          expect.objectContaining({ sizeMl: 30 }),
          expect.objectContaining({ sizeMl: 50 }),
          expect.objectContaining({ sizeMl: 100 }),
        ]),
      }),
      expect.objectContaining({ id: SUBJECT }),
    );
    createProduct.mockRestore();
  });

  it('rechaza una URL de imagen que no sea válida', async () => {
    const response = await app.inject({
      method: 'POST',
      url: '/api/v1/admin/products',
      headers: authorization(await token(['admin'])),
      payload: {
        name: 'Noir Absolu',
        slug: 'noir-absolu',
        gender: 'unisex',
        imageUrl: 'javascript:alert(1)',
        brandId: BRAND.id,
        categoryId: CATEGORY.id,
        presentations: [
          { sku: 'GOLD-NOIR-30', sizeMl: 30, priceCop: 95_000, stock: 4 },
        ],
      },
    });

    expect(response.statusCode).toBe(400);
    expect(response.json().error.code).toBe('VALIDATION_ERROR');
  });

  it('expone la auditoría del catálogo solo a administradores', async () => {
    const forbidden = await app.inject({
      method: 'GET',
      url: '/api/v1/admin/audit',
      headers: authorization(await token(['customer'])),
    });
    expect(forbidden.statusCode).toBe(403);

    const listAudit = vi.spyOn(repository, 'listAudit');
    const response = await app.inject({
      method: 'GET',
      url: '/api/v1/admin/audit?entity=product&action=PRODUCT_CREATED&page=1&pageSize=10',
      headers: authorization(await token(['admin'])),
    });

    expect(response.statusCode).toBe(200);
    expect(response.json()).toMatchObject({
      data: [],
      pagination: { page: 1, total: 0, totalPages: 1 },
    });
    expect(listAudit).toHaveBeenCalledWith(
      expect.objectContaining({
        entity: 'product',
        action: 'PRODUCT_CREATED',
        page: 1,
        pageSize: 10,
      }),
    );
    listAudit.mockRestore();
  });

  it('reactiva un producto inactivo con PATCH active=true', async () => {
    const updateProduct = vi.spyOn(repository, 'updateProduct');
    const response = await app.inject({
      method: 'PATCH',
      url: `/api/v1/admin/products/${PRODUCT_ID}`,
      headers: authorization(await token(['admin'])),
      payload: { active: true },
    });

    expect(response.statusCode).toBe(200);
    expect(updateProduct).toHaveBeenCalledWith(
      PRODUCT_ID,
      { active: true },
      expect.objectContaining({ id: SUBJECT }),
    );
    updateProduct.mockRestore();
  });

  it('desactiva un producto con DELETE sin borrado físico', async () => {
    const updateProduct = vi.spyOn(repository, 'updateProduct');
    const response = await app.inject({
      method: 'DELETE',
      url: `/api/v1/admin/products/${PRODUCT_ID}`,
      headers: authorization(await token(['admin'])),
    });

    expect(response.statusCode).toBe(204);
    expect(updateProduct).toHaveBeenCalledWith(
      PRODUCT_ID,
      { active: false },
      expect.objectContaining({ id: SUBJECT }),
    );
    updateProduct.mockRestore();
  });
});

describe('rutas internas de catálogo', () => {
  it('rechaza llamadas sin el secreto interno', async () => {
    const response = await app.inject({
      method: 'GET',
      url: `/internal/v1/presentations?ids=${PRODUCT.presentations[0]!.id}`,
    });

    expect(response.statusCode).toBe(403);
  });

  it('entrega presentaciones a orders con el secreto interno', async () => {
    const response = await app.inject({
      method: 'GET',
      url: `/internal/v1/presentations?ids=${PRODUCT.presentations[0]!.id}`,
      headers: { 'x-internal-token': INTERNAL_TOKEN },
    });

    expect(response.statusCode).toBe(200);
    expect(response.json().data[0]).toMatchObject({
      id: PRODUCT.presentations[0]!.id,
      priceCop: 250_000,
      stock: 5,
    });
  });

  it('libera stock cuando orders compensa una reserva', async () => {
    const response = await app.inject({
      method: 'POST',
      url: '/internal/v1/stock/releases',
      headers: { 'x-internal-token': INTERNAL_TOKEN },
      payload: {
        orderId: '88888888-8888-4888-8888-888888888888',
        actorId: SUBJECT,
        items: [{ presentationId: PRODUCT.presentations[0]!.id, quantity: 2 }],
      },
    });

    expect(response.statusCode).toBe(204);
    expect(releaseStock).toHaveBeenCalledWith(
      [{ presentationId: PRODUCT.presentations[0]!.id, quantity: 2 }],
      {
        orderId: '88888888-8888-4888-8888-888888888888',
        actorId: SUBJECT,
      },
    );
  });
});
