import { z } from 'zod';
/** Filtro de paginación por offset compartido por todos los listados. */
export const paginationQuerySchema = z.object({
    page: z.coerce.number().int().min(1).default(1),
    pageSize: z.coerce.number().int().min(1).max(100).default(20),
});
/**
 * Calcula el desplazamiento SQL a partir de la página solicitada.
 * Se aísla para que ningún repositorio repita la aritmética.
 */
export function offsetOf({ page, pageSize }) {
    return (page - 1) * pageSize;
}
/**
 * Construye el bloque de paginación de la respuesta.
 * `totalPages` nunca es cero para que el frontend pueda mostrar el estado vacío.
 */
export function paginationOf(total, { page, pageSize }) {
    return {
        page,
        pageSize,
        total,
        totalPages: Math.max(1, Math.ceil(total / pageSize)),
    };
}
//# sourceMappingURL=pagination.js.map