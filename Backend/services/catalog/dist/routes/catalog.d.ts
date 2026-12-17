import type { FastifyInstance } from 'fastify';
import type { CatalogRepository } from '../repositories/catalog.js';
/**
 * Registra las rutas pÃºblicas, administrativas e internas del catÃ¡logo.
 * La separaciÃ³n de scopes evita repetir guards en cada handler.
 */
export declare function registerCatalogRoutes(app: FastifyInstance, repository: CatalogRepository, internalToken: string): Promise<void>;
