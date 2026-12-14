import { useContext } from 'react'
import { CartContext } from './CartContext'

/** Hace accesible el estado del carrito desde navegación, catálogo y checkout. */
export function useCart() {
  const context = useContext(CartContext)
  if (!context) {
    throw new Error('useCart debe usarse dentro de CartProvider.')
  }
  return context
}
