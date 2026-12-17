import { fileURLToPath } from 'node:url';
import { defineConfig } from 'vitest/config';

/** Limita esta configuración a suites que requieren una instancia PostgreSQL real. */
export default defineConfig({
  resolve: {
    alias: {
      '@perfumesgold/shared': fileURLToPath(
        new URL('./packages/shared/src/index.ts', import.meta.url),
      ),
    },
  },
  test: {
    environment: 'node',
    include: ['tests/integration/**/*.integration.ts'],
    testTimeout: 20_000,
    hookTimeout: 30_000,
    fileParallelism: false,
  },
});
