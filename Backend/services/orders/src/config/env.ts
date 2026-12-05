import { z } from 'zod';
import {
  baseEnvSchema,
  jwtEnvSchema,
  portSchema,
  type JwtEnv,
  type ServiceEnv,
} from '@perfumesgold/shared';

export type OrdersEnv = ServiceEnv &
  JwtEnv & {
    DATABASE_URL: string;
    CATALOG_SERVICE_URL: string;
    INTERNAL_SERVICE_TOKEN: string;
    CATALOG_TIMEOUT_MS: number;
  };

export const envSchema: z.ZodType<OrdersEnv> = baseEnvSchema
  .extend(jwtEnvSchema.shape)
  .extend({
    PORT: portSchema(3002),
    /** URL de `orders_db`; el backend no crea ni migra el esquema. */
    DATABASE_URL: z
      .string()
      .min(1)
      .default('postgresql://orders:orders@localhost:5432/orders_db'),
    /** Catálogo interno para precio, stock y reserva (ADR-0005). */
    CATALOG_SERVICE_URL: z.url().default('http://localhost:3001'),
    /** Secreto compartido con `catalog` para las rutas internas. */
    INTERNAL_SERVICE_TOKEN: z
      .string()
      .min(16)
      .default('development-internal-token'),
    /** Timeout corto: el checkout no debe quedar colgado si el catálogo falla. */
    CATALOG_TIMEOUT_MS: z.coerce.number().int().positive().default(3000),
  })
  .refine(
    (env) =>
      env.NODE_ENV !== 'production' ||
      env.INTERNAL_SERVICE_TOKEN !== 'development-internal-token',
    {
      path: ['INTERNAL_SERVICE_TOKEN'],
      message: 'Define un secreto interno propio en producción.',
    },
  );
