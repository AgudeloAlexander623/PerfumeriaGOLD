import { env } from '../lib/env'

export type HttpError = {
  status: number
  message: string
}

/** Cliente HTTP mínimo para la API (base). Se ampliará con auth/interceptores cuando se conecte el backend. */
export async function apiGet<T>(path: string, init?: RequestInit): Promise<T> {
  const res = await fetch(`${env.apiUrl}${path}`, {
    ...init,
    headers: { Accept: 'application/json', ...(init?.headers ?? {}) },
  })
  if (!res.ok) {
    const err: HttpError = { status: res.status, message: res.statusText }
    throw err
  }
  return (await res.json()) as T
}
