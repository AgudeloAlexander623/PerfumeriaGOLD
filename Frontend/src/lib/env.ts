/** Valida la URL base del Gateway para centralizar el destino de las peticiones del frontend. */
const configuredApiUrl = import.meta.env.VITE_API_URL?.trim()
const apiUrl = configuredApiUrl || 'http://localhost:3000'
const parsedApiUrl = new URL(apiUrl)

if (parsedApiUrl.protocol !== 'http:' && parsedApiUrl.protocol !== 'https:') {
  throw new Error('VITE_API_URL debe usar el protocolo HTTP o HTTPS.')
}

export const env = {
  apiUrl: parsedApiUrl.toString().replace(/\/$/, ''),
}
