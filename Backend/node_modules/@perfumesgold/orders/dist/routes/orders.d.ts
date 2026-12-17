import type { FastifyInstance } from 'fastify';
import type { CatalogClient } from '../clients/catalog.js';
import type { OrdersRepository } from '../repositories/orders.js';
/**
 * Registra las rutas de pedidos dentro de un plugin encapsulado.
 * El hook de autenticaciÃ³n no debe alcanzar `/health` ni las rutas pÃºblicas
 * del servicio, por eso se aÃ­sla en un contexto propio.
 */
export declare function registerOrdersRoutes(app: FastifyInstance, repository: OrdersRepository, catalog: CatalogClient): Promise<void>;
