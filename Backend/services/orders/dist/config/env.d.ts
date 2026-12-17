import { z } from 'zod';
import { type JwtEnv, type ServiceEnv } from '@perfumesgold/shared';
export type OrdersEnv = ServiceEnv & JwtEnv & {
    DATABASE_URL: string;
    CATALOG_SERVICE_URL: string;
    INTERNAL_SERVICE_TOKEN: string;
    CATALOG_TIMEOUT_MS: number;
};
export declare const envSchema: z.ZodType<OrdersEnv>;
