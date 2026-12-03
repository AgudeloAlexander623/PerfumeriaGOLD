import { configureJwtAuth, createDb, startService } from '@perfumesgold/shared';
import { createCatalogClient } from './clients/catalog.js';
import { envSchema } from './config/env.js';
import { createOrdersRepository } from './repositories/orders.js';
import { registerOrdersRoutes } from './routes/orders.js';
await startService({
    name: 'orders',
    envSchema,
    setup: async (app, env) => {
        await configureJwtAuth(app, env);
        const db = createDb(env.DATABASE_URL);
        const repository = createOrdersRepository(db);
        const catalog = createCatalogClient(env.CATALOG_SERVICE_URL, env.INTERNAL_SERVICE_TOKEN, env.CATALOG_TIMEOUT_MS);
        await registerOrdersRoutes(app, repository, catalog);
        // Cerrar el pool evita dejar conexiones abiertas al detener el contenedor.
        app.addHook('onClose', async () => {
            await db.close();
        });
    },
});
//# sourceMappingURL=server.js.map