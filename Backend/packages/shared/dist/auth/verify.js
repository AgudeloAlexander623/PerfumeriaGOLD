import { errors as joseErrors, jwtVerify } from 'jose';
import { AppError } from '../errors.js';
import { authClaimsSchema } from './claims.js';
import { createVerificationKey, JWKS_UNAVAILABLE_MESSAGE, } from './keys.js';
const UNAUTHORIZED_MESSAGE = 'Token de acceso inválido o expirado.';
const ALGORITHMS = ['RS256'];
function authFailure(error) {
    if (error instanceof AppError) {
        return error;
    }
    // Un timeout al buscar el JWKS es una dependencia caída, no un token malo.
    if (error instanceof joseErrors.JWKSTimeout) {
        return new AppError('UPSTREAM_UNAVAILABLE', JWKS_UNAVAILABLE_MESSAGE, 503);
    }
    return new AppError('UNAUTHORIZED', UNAUTHORIZED_MESSAGE, 401);
}
/**
 * Crea un verificador reutilizable. La clave se importa una sola vez;
 * el JWKS remoto cachea las claves según `jose`.
 */
export async function createJwtVerifier(options) {
    const key = await createVerificationKey(options);
    const verifyOptions = {
        algorithms: ALGORITHMS,
        issuer: options.issuer,
        audience: options.audience,
        clockTolerance: options.clockToleranceSeconds ?? 5,
    };
    const validate = async (token) => {
        const { payload } = await jwtVerify(token, key, verifyOptions);
        const claims = authClaimsSchema.safeParse(payload);
        if (!claims.success) {
            throw new AppError('UNAUTHORIZED', UNAUTHORIZED_MESSAGE, 401);
        }
        return claims.data;
    };
    return {
        async verify(token) {
            try {
                return await validate(token);
            }
            catch (error) {
                const reloadableKey = key;
                // jose espera 30 s antes de recargar por su cooldown; al rotar, ese
                // primer token con el kid nuevo debe refrescar el JWKS de inmediato.
                if (error instanceof joseErrors.JWKSNoMatchingKey &&
                    typeof reloadableKey.reload === 'function') {
                    try {
                        await reloadableKey.reload();
                        return await validate(token);
                    }
                    catch (retryError) {
                        throw authFailure(retryError);
                    }
                }
                throw authFailure(error);
            }
        },
    };
}
//# sourceMappingURL=verify.js.map