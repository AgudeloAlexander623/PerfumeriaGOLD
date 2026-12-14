import { useContext } from 'react'
import { AuthContext } from './AuthContext'

/** Expone las acciones de sesión a las rutas y controles de cuenta. */
export function useAuth() {
  const context = useContext(AuthContext)
  if (!context) {
    throw new Error('useAuth debe usarse dentro de AuthProvider.')
  }
  return context
}
