import { Pool, type PoolClient, type QueryResult, type QueryResultRow } from 'pg';
import { AppError } from './errors.js';

/** Cliente mínimo de base de datos que pueden usar los repositorios. */
export interface DbQueryable {
  query<T extends QueryResultRow = QueryResultRow>(
    sql: string,
    values?: readonly unknown[],
  ): Promise<QueryResult<T>>;
}

/** Pool con transacciones explícitas para mantener la integridad del negocio. */
export interface Db extends DbQueryable {
  transaction<T>(work: (client: DbQueryable) => Promise<T>): Promise<T>;
  close(): Promise<void>;
}

/**
 * Adapta un `PoolClient` a la interfaz del repositorio para no filtrar `pg`.
 * Se crea por transacción y solo existe mientras la conexión está tomada.
 */
function asQueryable(client: PoolClient): DbQueryable {
  return {
    async query<T extends QueryResultRow = QueryResultRow>(
      sql: string,
      values?: readonly unknown[],
    ): Promise<QueryResult<T>> {
      return client.query<T>(sql, values as unknown[]);
    },
  };
}

/**
 * Traduce errores de PostgreSQL a errores de API sin exponer SQL ni detalles.
 * Los códigos de restricción son reglas de negocio; los de conexión son 503.
 */
function translateDbError(error: unknown): AppError {
  const code =
    typeof error === 'object' && error !== null && 'code' in error
      ? String((error as { code: unknown }).code)
      : '';

  if (code === '23505') {
    return new AppError(
      'CONFLICT',
      'El registro ya existe o entró en conflicto.',
      409,
    );
  }

  if (code === '23503' || code === '23514' || code === '22001') {
    return new AppError(
      'BUSINESS_RULE',
      'El cambio incumple una regla de negocio.',
      422,
    );
  }

  if (code.startsWith('08') || code === '57P01') {
    return new AppError(
      'DATABASE_UNAVAILABLE',
      'La base de datos no está disponible.',
      503,
    );
  }

  return new AppError(
    'INTERNAL_ERROR',
    'Ocurrió un error interno.',
    500,
  );
}

/**
 * Crea el pool compartido por un servicio.
 * El límite de conexiones evita que picos de tráfico agoten PostgreSQL.
 */
export function createDb(connectionString: string): Db {
  const pool = new Pool({
    connectionString,
    max: 10,
    idleTimeoutMillis: 30_000,
    connectionTimeoutMillis: 5_000,
  });

  return {
    async query<T extends QueryResultRow = QueryResultRow>(
      sql: string,
      values?: readonly unknown[],
    ): Promise<QueryResult<T>> {
      try {
        return await pool.query<T>(sql, values as unknown[]);
      } catch (error) {
        throw translateDbError(error);
      }
    },

    async transaction<T>(work: (client: DbQueryable) => Promise<T>): Promise<T> {
      let client: PoolClient;

      try {
        client = await pool.connect();
      } catch (error) {
        throw translateDbError(error);
      }

      try {
        await client.query('BEGIN');
        const result = await work(asQueryable(client));
        await client.query('COMMIT');
        return result;
      } catch (error) {
        await client.query('ROLLBACK');
        throw error instanceof AppError ? error : translateDbError(error);
      } finally {
        client.release();
      }
    },

    async close(): Promise<void> {
      await pool.end();
    },
  };
}
