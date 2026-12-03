import { z } from 'zod';

/** Filtro de paginación por offset compartido por todos los listados. */
export const paginationQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  pageSize: z.coerce.number().int().min(1).max(100).default(20),
});

export type PaginationQuery = z.infer<typeof paginationQuerySchema>;

/** Envelope de paginación definido en ADR-0006. */
export interface Pagination {
  page: number;
  pageSize: number;
  total: number;
  totalPages: number;
}

/** Lista paginada con el mismo envelope para catálogo, pedidos y auditoría. */
export interface Paginated<T> {
  data: T[];
  pagination: Pagination;
}

/**
 * Calcula el desplazamiento SQL a partir de la página solicitada.
 * Se aísla para que ningún repositorio repita la aritmética.
 */
export function offsetOf({ page, pageSize }: PaginationQuery): number {
  return (page - 1) * pageSize;
}

/**
 * Construye el bloque de paginación de la respuesta.
 * `totalPages` nunca es cero para que el frontend pueda mostrar el estado vacío.
 */
export function paginationOf(
  total: number,
  { page, pageSize }: PaginationQuery,
): Pagination {
  return {
    page,
    pageSize,
    total,
    totalPages: Math.max(1, Math.ceil(total / pageSize)),
  };
}
