import { useCallback, useEffect, useMemo, useState, type ReactNode } from 'react'
import { FavoritesContext } from './FavoritesContext'

const FAVORITES_KEY = 'pg_favorites'

interface FavoritesState {
  ids: string[]
  error: string | null
}

/** Guarda en el navegador los productos favoritos del visitante o cliente. */
export function FavoritesProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState<FavoritesState>(readFavorites)

  useEffect(() => {
    const syncFavorites = () => setState(readFavorites())
    window.addEventListener('storage', syncFavorites)
    return () => window.removeEventListener('storage', syncFavorites)
  }, [])

  const toggleFavorite = useCallback((productId: string) => {
    setState((current) => {
      const exists = current.ids.includes(productId)
      const ids = exists
        ? current.ids.filter((id) => id !== productId)
        : [...current.ids, productId]
      let error: string | null = null
      try {
        localStorage.setItem(FAVORITES_KEY, JSON.stringify(ids))
      } catch {
        error = 'No se pudieron guardar los favoritos en este navegador.'
      }
      return { ids, error }
    })
  }, [])

  const removeFavorite = useCallback((productId: string) => {
    setState((current) => {
      if (!current.ids.includes(productId)) return current
      const ids = current.ids.filter((id) => id !== productId)
      let error: string | null = null
      try {
        localStorage.setItem(FAVORITES_KEY, JSON.stringify(ids))
      } catch {
        error = 'No se pudieron guardar los favoritos en este navegador.'
      }
      return { ids, error }
    })
  }, [])

  const isFavorite = useCallback(
    (productId: string) => state.ids.includes(productId),
    [state.ids],
  )

  const value = useMemo(
    () => ({
      favoriteIds: state.ids,
      count: state.ids.length,
      error: state.error,
      isFavorite,
      toggleFavorite,
      removeFavorite,
    }),
    [state, isFavorite, toggleFavorite, removeFavorite],
  )

  return (
    <FavoritesContext.Provider value={value}>
      {children}
    </FavoritesContext.Provider>
  )
}

function readFavorites(): FavoritesState {
  try {
    const stored = localStorage.getItem(FAVORITES_KEY)
    if (!stored) return { ids: [], error: null }
    const parsed: unknown = JSON.parse(stored)
    if (!Array.isArray(parsed) || !parsed.every((item) => typeof item === 'string' && item.length > 0)) {
      return {
        ids: [],
        error: 'Los favoritos guardados tienen un formato inválido; vuelve a marcarlos.',
      }
    }
    return { ids: [...new Set(parsed)], error: null }
  } catch {
    return {
      ids: [],
      error: 'No se pudieron leer los favoritos guardados en este navegador.',
    }
  }
}
