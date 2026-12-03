import { configureJwtAuth, createDb, startService } from '@perfumesgold/shared';
import { envSchema } from './config/env.js';
import { createCatalogRepository } from './repositories/catalog.js';
import { registerCatalogRoutes } from './routes/catalog.js';
await startService({
    name: 'catalog',
    envSchema,
    setup: async (app, env) => {
        await configureJwtAuth(app, env);
        const db = createDb(env.DATABASE_URL);
        const repository = createCatalogRepository(db);
        await registerCatalogRoutes(app, repository, env.INTERNAL_SERVICE_TOKEN);
        // Cerrar el pool evita dejar conexiones abiertas al detener el contenedor.
        app.addHook('onClose', async () => {
            await db.close();
        });
    },
});
//# sourceMappingURL=server.js.map