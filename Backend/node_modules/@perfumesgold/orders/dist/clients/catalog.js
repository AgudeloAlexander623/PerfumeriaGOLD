import { AppError } from '@perfumesgold/shared';
/**
 * Convierte fallos HTTP del catálogo a errores de la API pública.
 * Un 503 conserva el carrito; un 409 bloquea la operación con reglas de negocio.
 */
function translateUpstream(status, body) {
    const code = body.error?.code;
    const message = body.error?.message;
    if (status === 404) {
        return new AppError('NOT_FOUND', message ?? 'El producto no existe.', 404);
    }
    if (status === 409) {
        return new AppError(code ?? 'CATALOG_CONFLICT', message ?? 'El catálogo cambió durante la operación.', 409, body.error?.details);
    }
    if (status === 401 || status === 403) {
        return new AppError('FORBIDDEN', 'Llamada interna no autorizada.', 403);
    }
    return new AppError('CATALOG_UNAVAILABLE', 'El catálogo no está disponible.', 503);
}
/**
 * Crea el cliente con timeout y secreto interno.
 * No se reintentan escrituras para no descontar stock dos veces.
 */
export function createCatalogClient(baseUrl, internalToken, timeoutMs) {
    const root = baseUrl.replace(/\/$/, '');
    /** Ejecuta una petición interna y normaliza errores de transporte. */
    async function request(path, init = {}) {
        let response;
        try {
            response = await fetch(`${root}${path}`, {
                ...init,
                signal: AbortSignal.timeout(timeoutMs),
                headers: {
                    'content-type': 'application/json',
                    'x-internal-token': internalToken,
                },
            });
        }
        catch {
            throw new AppError('CATALOG_UNAVAILABLE', 'El catálogo no está disponible.', 503);
        }
        if (!response.ok) {
            const body = (await response.json().catch(() => ({})));
            throw translateUpstream(response.status, body);
        }
        return response;
    }
    return {
        /** Obtiene precio, stock y estado de las presentaciones del carrito. */
        async getPresentations(ids) {
            if (ids.length === 0) {
                return [];
            }
            const response = await request(`/internal/v1/presentations?ids=${encodeURIComponent(ids.join(','))}`);
            const body = (await response.json());
            return body.data;
        },
        /** Reserva stock en `catalog_db` dentro de la transacción del checkout. */
        async reserveStock(input) {
            await request('/internal/v1/stock/reservations', {
                method: 'POST',
                body: JSON.stringify(input),
            });
        },
        /** Compensa la reserva si el pedido no se puede confirmar. */
        async releaseStock(input) {
            await request('/internal/v1/stock/releases', {
                method: 'POST',
                body: JSON.stringify(input),
            });
        },
    };
}
//# sourceMappingURL=catalog.js.map