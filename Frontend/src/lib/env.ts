/** Variables de entorno del frontend (Vite). Centralizadas para evitar leer import.meta.env en toda la app. */
export const env = {
  apiUrl: import.meta.env.DEV
    ? ''
    : (import.meta.env.VITE_API_URL as string | undefined) ?? 'http://localhost:3000',
}
