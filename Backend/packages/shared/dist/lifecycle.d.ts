import type { FastifyInstance } from 'fastify';
import type { z } from 'zod';
import { type ServiceEnv } from './env.js';
/** Arranca un servicio y registra el cierre ordenado ante SIGINT y SIGTERM. */
export declare function startServer(app: FastifyInstance, options: {
    host: string;
    port: number;
}): Promise<void>;
/** Opciones de arranque común a todos los servicios. */
export interface StartServiceOptions<T extends ServiceEnv = ServiceEnv> {
    name: string;
    envSchema: z.ZodType<T>;
    /**
     * Configura la app antes de escuchar: autenticación, plugins y rutas.
     * Se ejecuta después de `createApp` y antes de `listen`.
     */
    setup?: (app: FastifyInstance, env: T) => Promise<void> | void;
}
/** Punto de entrada común: valida el entorno, crea la app y la arranca. */
export declare function startService<T extends ServiceEnv>(options: StartServiceOptions<T>): Promise<void>;
//# sourceMappingURL=lifecycle.d.ts.map