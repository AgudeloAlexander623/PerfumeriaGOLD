import { AppError } from '../errors.js';
import { hasRole } from './claims.js';
import { createJwtVerifier } from './verify.js';
function bearerToken(request) {
    const header = request.headers.authorization;
    if (!header) {
        throw new AppError('UNAUTHORIZED', 'Se requiere un token de acceso.', 401);
    }
    const [scheme, token, ...rest] = header.trim().split(/\s+/);
    if (scheme?.toLowerCase() !== 'bearer' || !token || rest.length > 0) {
        throw new AppError('UNAUTHORIZED', 'La cabecera Authorization debe usar el esquema Bearer.', 401);
    }
    return token;
}
/**
 * Registra `request.auth`, `app.authenticate` y `app.requireRole` con un verificador ya construido.
 * Debe llamarse antes de declarar las rutas que usan los guards.
 */
export function registerAuthWithVerifier(app, verifier) {
    app.decorateRequest('auth', null);
    const authenticate = async (request) => {
        request.auth = await verifier.verify(bearerToken(request));
    };
    const requireRole = (...roles) => {
        if (roles.length === 0) {
            throw new Error('requireRole necesita al menos un rol.');
        }
        return async (request, _reply) => {
            if (!request.auth) {
                throw new AppError('UNAUTHORIZED', 'Se requiere autenticación.', 401);
            }
            if (!hasRole(request.auth, ...roles)) {
                throw new AppError('FORBIDDEN', 'No tienes permisos para realizar esta operación.', 403);
            }
        };
    };
    app.decorate('authenticate', authenticate);
    app.decorate('requireRole', requireRole);
}
/**
 * Registra `request.auth`, `app.authenticate` y `app.requireRole`.
 * Debe llamarse antes de declarar las rutas que usan los guards.
 */
export async function registerAuth(app, options) {
    registerAuthWithVerifier(app, await createJwtVerifier(options));
}
/**
 * Configura la autenticación a partir del entorno de un servicio.
 * En desarrollo permite arrancar sin clave para no frenar el trabajo local;
 * en producción exige una fuente de clave.
 */
export async function configureJwtAuth(app, env) {
    if (!env.JWT_PUBLIC_KEY && !env.JWT_JWKS_URL) {
        if (env.NODE_ENV === 'production') {
            throw new Error('JWT_PUBLIC_KEY o JWT_JWKS_URL es obligatorio en producción.');
        }
        app.log.warn('Autenticación JWT sin clave: las rutas protegidas responderán 401. Configura JWT_PUBLIC_KEY o JWT_JWKS_URL.');
        registerAuthWithVerifier(app, {
            async verify() {
                throw new AppError('UNAUTHORIZED', 'La autenticación no está configurada.', 401);
            },
        });
        return;
    }
    await registerAuth(app, {
        ...(env.JWT_PUBLIC_KEY ? { publicKey: env.JWT_PUBLIC_KEY } : {}),
        ...(env.JWT_JWKS_URL ? { jwksUrl: env.JWT_JWKS_URL } : {}),
        issuer: env.JWT_ISSUER,
        audience: env.JWT_AUDIENCE,
    });
}
//# sourceMappingURL=plugin.js.map