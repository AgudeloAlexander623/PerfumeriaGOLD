/// <reference types="vite/client" />

/** Declara la URL opcional del Gateway para tipar la configuración sin casts. */
interface ImportMetaEnv {
  readonly VITE_API_URL?: string
}
