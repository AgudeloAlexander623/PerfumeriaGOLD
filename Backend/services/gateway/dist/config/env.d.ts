import { z } from 'zod';
declare const gatewayEnvSchema: z.ZodObject<{
    NODE_ENV: z.ZodDefault<z.ZodEnum<{
        development: "development";
        production: "production";
        test: "test";
    }>>;
    HOST: z.ZodDefault<z.ZodString>;
    LOG_LEVEL: z.ZodDefault<z.ZodEnum<{
        debug: "debug";
        error: "error";
        fatal: "fatal";
        info: "info";
        silent: "silent";
        trace: "trace";
        warn: "warn";
    }>>;
    JWT_PUBLIC_KEY: z.ZodOptional<z.ZodString>;
    JWT_JWKS_URL: z.ZodOptional<z.ZodString>;
    JWT_ISSUER: z.ZodDefault<z.ZodString>;
    JWT_AUDIENCE: z.ZodDefault<z.ZodString>;
    PORT: z.ZodDefault<z.ZodCoercedNumber<unknown>>;
    CORS_ORIGINS: z.ZodDefault<z.ZodString>;
    RATE_LIMIT_MAX: z.ZodDefault<z.ZodCoercedNumber<unknown>>;
    RATE_LIMIT_WINDOW: z.ZodDefault<z.ZodString>;
    AUTH_RATE_LIMIT_MAX: z.ZodDefault<z.ZodCoercedNumber<unknown>>;
    PROXY_TIMEOUT_MS: z.ZodDefault<z.ZodCoercedNumber<unknown>>;
    SECURITY_SERVICE_URL: z.ZodDefault<z.ZodURL>;
    CATALOG_SERVICE_URL: z.ZodDefault<z.ZodURL>;
    ORDERS_SERVICE_URL: z.ZodDefault<z.ZodURL>;
}, z.core.$strip>;
export type GatewayEnv = z.infer<typeof gatewayEnvSchema>;
export declare const envSchema: z.ZodType<GatewayEnv>;
export {};
