import { z } from 'zod';
import { type JwtEnv, type ServiceEnv } from '@perfumesgold/shared';
export type CatalogEnv = ServiceEnv & JwtEnv & {
    DATABASE_URL: string;
    INTERNAL_SERVICE_TOKEN: string;
};
export declare const envSchema: z.ZodType<CatalogEnv>;
