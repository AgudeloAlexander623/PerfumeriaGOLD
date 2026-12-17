import { createJwtVerifier } from '../../packages/shared/src/auth/verify.js';
import { AppError } from '../../packages/shared/src/errors.js';

class UnexpectedError extends Error {
  readonly code = 'UNEXPECTED_ERROR';
  readonly statusCode = 500;

  constructor(cause: unknown) {
    super('Unexpected failure.', { cause });
    this.name = 'UnexpectedError';
  }
}

/**
 * Puente de prueba: valida con el verificador Node un token emitido por Python.
 * Imprime un único JSON en stdout para que el test pytest pueda compararlo.
 */
async function main(): Promise<void> {
  const [token, jwksUrl, issuer, audience] = process.argv.slice(2);

  if (!token || !jwksUrl || !issuer || !audience) {
    throw new Error(
      'Uso: verify_jwt.ts <token> <jwksUrl> <issuer> <audience>',
    );
  }

  try {
    const verifier = await createJwtVerifier({ jwksUrl, issuer, audience });
    const claims = await verifier.verify(token);
    process.stdout.write(JSON.stringify({ ok: true, claims }));
  } catch (error) {
    // Los errores desconocidos se exponen como 500, nunca como fallos de autenticación.
    const formattedError =
      error instanceof AppError
        ? error
        : new UnexpectedError(error);

    process.stdout.write(
      JSON.stringify({
        ok: false,
        error: {
          code: formattedError.code,
          statusCode: formattedError.statusCode,
        },
      }),
    );
    process.exitCode = 2;
  }
}

await main();
