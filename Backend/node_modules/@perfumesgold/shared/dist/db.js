import { Pool } from 'pg';
import { AppError } from './errors.js';
/**
 * Adapta un `PoolClient` a la interfaz del repositorio para no filtrar `pg`.
 * Se crea por transacción y solo existe mientras la conexión está tomada.
 */
function asQueryable(client) {
    return {
        async query(sql, values) {
            return client.query(sql, values);
        },
    };
}
/**
 * Traduce errores de PostgreSQL a errores de API sin exponer SQL ni detalles.
 * Los códigos de restricción son reglas de negocio; los de conexión son 503.
 */
function translateDbError(error) {
    const code = typeof error === 'object' && error !== null && 'code' in error
        ? String(error.code)
        : '';
    if (code === '23505') {
        return new AppError('CONFLICT', 'El registro ya existe o entró en conflicto.', 409);
    }
    if (code === '23503' || code === '23514' || code === '22001') {
        return new AppError('BUSINESS_RULE', 'El cambio incumple una regla de negocio.', 422);
    }
    if (code.startsWith('08') || code === '57P01') {
        return new AppError('DATABASE_UNAVAILABLE', 'La base de datos no está disponible.', 503);
    }
    return new AppError('INTERNAL_ERROR', 'Ocurrió un error interno.', 500);
}
/**
 * Crea el pool compartido por un servicio.
 * El límite de conexiones evita que picos de tráfico agoten PostgreSQL.
 */
export function createDb(connectionString) {
    const pool = new Pool({
        connectionString,
        max: 10,
        idleTimeoutMillis: 30_000,
        connectionTimeoutMillis: 5_000,
    });
    return {
        async query(sql, values) {
            try {
                return await pool.query(sql, values);
            }
            catch (error) {
                throw translateDbError(error);
            }
        },
        async transaction(work) {
            let client;
            try {
                client = await pool.connect();
            }
            catch (error) {
                throw translateDbError(error);
            }
            try {
                await client.query('BEGIN');
                const result = await work(asQueryable(client));
                await client.query('COMMIT');
                return result;
            }
            catch (error) {
                await client.query('ROLLBACK');
                throw error instanceof AppError ? error : translateDbError(error);
            }
            finally {
                client.release();
            }
        },
        async close() {
            await pool.end();
        },
    };
}
//# sourceMappingURL=db.js.map