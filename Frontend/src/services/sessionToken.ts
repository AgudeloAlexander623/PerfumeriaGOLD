let accessToken: string | null = null

/** Mantiene el JWT de acceso solo en memoria para no exponerlo al almacenamiento web. */
export function setAccessToken(token: string): void {
  accessToken = token
}

/** Lee el JWT vigente para adjuntarlo únicamente a peticiones autenticadas. */
export function getAccessToken(): string | null {
  return accessToken
}

/** Elimina la credencial en memoria al cerrar o perder la sesión. */
export function clearAccessToken(): void {
  accessToken = null
}
