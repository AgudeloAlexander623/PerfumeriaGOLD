const STORAGE_KEY = 'pg_checkout_attempt'
const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i

/** Reutiliza una clave UUID del mismo intento para evitar pedidos duplicados al reintentar. */
export function checkoutIdempotencyKey(signature: string): string {
  try {
    const stored = sessionStorage.getItem(STORAGE_KEY)
    if (stored) {
      const attempt = JSON.parse(stored) as { signature?: unknown; key?: unknown }
      if (attempt.signature === signature && typeof attempt.key === 'string' &&
        UUID_PATTERN.test(attempt.key)) {
        return attempt.key
      }
    }

    const key = crypto.randomUUID()
    sessionStorage.setItem(STORAGE_KEY, JSON.stringify({ signature, key }))
    return key
  } catch {
    throw new Error('No se pudo guardar la clave idempotente del checkout; inténtalo de nuevo.')
  }
}

/** Limpia la clave cuando el servidor confirma la creación del pedido. */
export function clearCheckoutAttempt(): void {
  sessionStorage.removeItem(STORAGE_KEY)
}
