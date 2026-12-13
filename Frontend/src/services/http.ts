import { env } from '../lib/env'

export class HttpError extends Error {
  readonly status: number

  constructor(status: number, message: string) {
    super(message)
    this.status = status
    this.name = 'HttpError'
  }
}

function errorMessage(body: string, fallback: string): string {
  if (!body) return fallback

  try {
    const payload: unknown = JSON.parse(body)
    if (
      typeof payload === 'object' &&
      payload !== null &&
      'error' in payload &&
      typeof payload.error === 'object' &&
      payload.error !== null &&
      'message' in payload.error &&
      typeof payload.error.message === 'string'
    ) {
      return payload.error.message
    }
  } catch (error) {
    if (!(error instanceof SyntaxError)) throw error
  }

  return fallback
}

export async function apiGet<T>(path: string, init?: RequestInit): Promise<T> {
  const headers = new Headers(init?.headers)
  headers.set('Accept', 'application/json')

  const res = await fetch(`${env.apiUrl}${path}`, {
    ...init,
    headers,
  })

  if (!res.ok) {
    const fallback = res.statusText || `La solicitud falló (${res.status}).`
    throw new HttpError(res.status, errorMessage(await res.text(), fallback))
  }

  return (await res.json()) as T
}
