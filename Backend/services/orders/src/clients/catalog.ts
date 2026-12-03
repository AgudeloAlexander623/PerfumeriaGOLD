import { AppError, type ErrorDetail } from '@perfumesgold/shared';

/** Datos de catálogo que `orders` necesita para mostrar y validar el carrito. */
export interface CatalogPresentation {
  id: string;
  productId: string;
  productName: string;
  brandName: string;
  sku: string;
  sizeMl: number;
  priceCop: number;
  stock: number;
  active: boolean;
}

/** Cliente HTTP interno hacia `catalog-service` (ADR-0005, opción A). */
export interface CatalogClient {
  getPresentations(ids: string[]): Promise<CatalogPresentation[]>;
  reserveStock(input: StockReservation): Promise<void>;
  releaseStock(input: StockReservation): Promise<void>;
}

/** Datos compartidos por reserva y compensación de stock. */
export interface StockReservation {
  orderId: string;
  actorId: string;
  items: Array<{ presentationId: string; quantity: number }>;
}

/** Error del envelope de catálogo traducido sin filtrar detalles internos. */
interface UpstreamErrorBody {
  error?: { code?: string; message?: string; details?: ErrorDetail[] };
}

/**
 * Convierte fallos HTTP del catálogo a errores de la API pública.
 * Un 503 conserva el carrito; un 409 bloquea la operación con reglas de negocio.
 */
function translateUpstream(status: number, body: UpstreamErrorBody): AppError {
  const code = body.error?.code;
  const message = body.error?.message;

  if (status === 404) {
    return new AppError('NOT_FOUND', message ?? 'El producto no existe.', 404);
  }

  if (status === 409) {
    return new AppError(
      code ?? 'CATALOG_CONFLICT',
      message ?? 'El catálogo cambió durante la operación.',
      409,
      body.error?.details,
    );
  }

  if (status === 401 || status === 403) {
    return new AppError('FORBIDDEN', 'Llamada interna no autorizada.', 403);
  }

  return new AppError(
    'CATALOG_UNAVAILABLE',
    'El catálogo no está disponible.',
    503,
  );
}

/**
 * Crea el cliente con timeout y secreto interno.
 * No se reintentan escrituras para no descontar stock dos veces.
 */
export function createCatalogClient(
  baseUrl: string,
  internalToken: string,
  timeoutMs: number,
): CatalogClient {
  const root = baseUrl.replace(/\/$/, '');

  /** Ejecuta una petición interna y normaliza errores de transporte. */
  async function request(path: string, init: RequestInit = {}): Promise<Response> {
    let response: Response;

    try {
      response = await fetch(`${root}${path}`, {
        ...init,
        signal: AbortSignal.timeout(timeoutMs),
        headers: {
          'content-type': 'application/json',
          'x-internal-token': internalToken,
        },
      });
    } catch {
      throw new AppError(
        'CATALOG_UNAVAILABLE',
        'El catálogo no está disponible.',
        503,
      );
    }

    if (!response.ok) {
      const body = (await response.json().catch(() => ({}))) as UpstreamErrorBody;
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

      const response = await request(
        `/internal/v1/presentations?ids=${encodeURIComponent(ids.join(','))}`,
      );
      const body = (await response.json()) as { data: CatalogPresentation[] };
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
