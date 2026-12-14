import { env } from '../lib/env'
import { clearAccessToken, getAccessToken, setAccessToken } from './sessionToken'

export type HttpError = {
  status: number
  message: string
}

type RequestOptions = RequestInit & {
  auth?: 'none' | 'optional' | 'required'
  retryOnUnauthorized?: boolean
}

let refreshRequest: Promise<void> | null = null

/** Ejecuta peticiones tipadas, renueva una sesión expirada y limita el reintento a uno. */
export async function apiRequest<T>(
  path: string,
  options: RequestOptions = {},
): Promise<T> {
  const { auth = 'optional', retryOnUnauthorized = true, ...init } = options
  const response = await sendRequest(path, init, auth)

  if (
    response.status === 401 &&
    auth !== 'none' &&
    retryOnUnauthorized
  ) {
    try {
      await refreshAccessToken()
    } catch {
      clearAccessToken()
      window.dispatchEvent(new Event('session-expired'))
      throw await errorFrom(response)
    }

    return apiRequest<T>(path, {
      ...init,
      auth,
      retryOnUnauthorized: false,
    })
  }

  if (!response.ok) {
    throw await errorFrom(response)
  }

  if (response.status === 204) {
    return undefined as T
  }

  return (await response.json()) as T
}

/** Conserva la firma usada por el catálogo y el manejo común de autenticación. */
export function apiGet<T>(path: string, init?: RequestInit): Promise<T> {
  return apiRequest<T>(path, init)
}

/** Renueva el JWT una sola vez aunque varias peticiones expiren simultáneamente. */
export async function refreshAccessToken(): Promise<void> {
  if (!refreshRequest) {
    refreshRequest = (async () => {
      const response = await sendRequest(
        '/api/v1/auth/refresh',
        { method: 'POST' },
        'none',
      )

      if (!response.ok) {
        throw await errorFrom(response)
      }

      const result = (await response.json()) as { accessToken: string }
      setAccessToken(result.accessToken)
    })()
  }

  try {
    await refreshRequest
  } finally {
    refreshRequest = null
  }
}

/** Convierte errores desconocidos en mensajes seguros para presentar en la interfaz. */
export function getHttpErrorMessage(error: unknown): string {
  if (error instanceof TypeError) {
    return 'No se pudo conectar con el Gateway. Verifica la conexión e inténtalo de nuevo.'
  }

  if (
    typeof error === 'object' &&
    error !== null &&
    'message' in error &&
    typeof error.message === 'string'
  ) {
    return error.message
  }

  return 'No fue posible comunicarse con el servicio. Inténtalo de nuevo.'
}

/** Construye la petición común y agrega el JWT solo desde memoria. */
async function sendRequest(
  path: string,
  init: RequestInit,
  auth: RequestOptions['auth'],
): Promise<Response> {
  const headers = new Headers(init.headers)
  headers.set('Accept', 'application/json')

  if (init.body && !headers.has('Content-Type') && !(init.body instanceof FormData)) {
    headers.set('Content-Type', 'application/json')
  }

  const token = auth === 'none' ? null : getAccessToken()
  if (token) {
    headers.set('Authorization', `Bearer ${token}`)
  }

  const normalizedPath = path.startsWith('/') ? path : `/${path}`
  return fetch(`${env.apiUrl}${normalizedPath}`, {
    ...init,
    credentials: 'include',
    headers,
  })
}

/** Extrae el mensaje documentado del envelope sin ocultar códigos HTTP. */
async function errorFrom(response: Response): Promise<HttpError> {
  let message = `El Gateway respondió con un error (${response.status}).`

  try {
    const body = (await response.json()) as {
      error?: { message?: unknown }
      message?: unknown
    }
    if (typeof body.error?.message === 'string') {
      message = body.error.message
    } else if (typeof body.message === 'string') {
      message = body.message
    }
  } catch {
    // Algunas respuestas de infraestructura no incluyen un cuerpo JSON.
  }

  return { status: response.status, message }
}
