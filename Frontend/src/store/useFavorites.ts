import { useContext } from 'react'
import { FavoritesContext } from './FavoritesContext'

/** Expone los favoritos guardados desde tarjetas, detalle y navegación. */
export function useFavorites() {
  const context = useContext(FavoritesContext)
  if (!context) {
    throw new Error('useFavorites debe usarse dentro de FavoritesProvider.')
  }
  return context
}
