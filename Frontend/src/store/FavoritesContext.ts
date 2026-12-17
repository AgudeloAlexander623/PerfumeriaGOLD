import { createContext } from 'react'

export interface FavoritesContextValue {
  favoriteIds: string[]
  count: number
  error: string | null
  isFavorite: (productId: string) => boolean
  toggleFavorite: (productId: string) => void
  removeFavorite: (productId: string) => void
}

export const FavoritesContext = createContext<FavoritesContextValue | null>(null)
