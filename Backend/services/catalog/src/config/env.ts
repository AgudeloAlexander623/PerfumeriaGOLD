import { z } from 'zod';
import {
  baseEnvSchema,
  jwtEnvSchema,
  portSchema,
  type JwtEnv,
  type ServiceEnv,
} from '@perfumesgold/shared';

export type CatalogEnv = ServiceEnv & JwtEnv & {
  DATABASE_URL: string;
  INTERNAL_SERVICE_TOKEN: string;
};

export const envSchema: z.ZodType<CatalogEnv> = baseEnvSchema
  .extend(jwtEnvSchema.shape)
  .extend({
    PORT: portSchema(3001),
    /** URL de `catalog_db`; la BD sigue siendo propiedad del equipo de datos. */
    DATABASE_URL: z
      .string()
      .min(1)
      .default('postgresql://catalog:catalog@localhost:5432/catalog_db'),
    /** Secreto compartido con `orders` para las rutas internas (ADR-0005). */
    INTERNAL_SERVICE_TOKEN: z
      .string()
      .min(16)
      .default('development-internal-token'),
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
