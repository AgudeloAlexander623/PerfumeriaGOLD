import { useHeaderSearch, useTheme, useUserMenu } from '../hooks'
import { Link } from 'react-router-dom'
import { useState } from 'react'
import { getHttpErrorMessage } from '../services/http'
import { useAuth, useCart, useFavorites } from '../store'

type Props = {
  onSearch: (query: string) => void
}

/** Conecta navegación, cuenta y carrito conservando el comportamiento accesible existente. */
export const Navbar = ({ onSearch }: Props) => {
  const { isLight, toggle } = useTheme()
  const { open: searchOpen, setOpen: setSearchOpen, wrapperRef: searchWrapperRef, inputRef: searchInputRef } = useHeaderSearch()
  const { open: menuOpen, setOpen: setMenuOpen, wrapperRef: menuWrapperRef } = useUserMenu()
  const { user, status: authStatus, logout } = useAuth()
  const { itemCount } = useCart()
  const { count: favoritesCount } = useFavorites()
  const [logoutError, setLogoutError] = useState<string | null>(null)

  return (
    <header className="sticky top-0 z-30 bg-surface-dim border-b border-outline-variant">
      <div className="max-w-6xl mx-auto px-8 h-16 flex items-center justify-between gap-4">
        <Link to="/" className="flex items-center gap-2 text-on-surface">
          <span className="material-symbols-outlined text-[18px] text-on-surface" aria-hidden="true">diamond</span>
          <span className="font-headline text-base tracking-wide uppercase">PERFUMERÍA GOLD</span>
        </Link>

        <nav aria-label="Navegación principal" className="hidden md:flex items-center gap-8">
          <Link to="/" className="font-label text-xs uppercase tracking-wider text-on-surface border-b-2 border-primary py-1">INICIO</Link>
          <Link to="/#catalogo" className="font-label text-xs uppercase tracking-wider text-on-surface-variant hover:text-on-surface transition-colors duration-150 ease-out py-1">CATÁLOGO</Link>
          <Link to="/orders" className="font-label text-xs uppercase tracking-wider text-on-surface-variant hover:text-on-surface transition-colors duration-150 ease-out py-1">MIS PEDIDOS</Link>
        </nav>

        <div className="flex items-center gap-2">
          <button
            id="theme-toggle-btn"
            type="button"
            aria-label="Cambiar tema"
            aria-pressed={isLight}
            onClick={toggle}
            className="inline-flex items-center justify-center w-9 h-9 rounded-full bg-surface-container border border-outline-variant text-on-surface-variant hover:text-primary hover:border-primary transition-colors duration-150 ease-out"
          >
            <span className="material-symbols-outlined text-base" aria-hidden="true">{isLight ? 'light_mode' : 'dark_mode'}</span>
          </button>

          <div id="header-search-wrapper" ref={searchWrapperRef} className="flex items-center gap-1">
            <div id="header-search-panel" className={`header-search-panel ${searchOpen ? 'is-open' : ''}`}>
              <form
                id="header-search-form"
                className="flex items-center"
                onSubmit={(event) => {
                  event.preventDefault()
                  const formData = new FormData(event.currentTarget)
                  onSearch(String(formData.get('q') ?? '').trim())
                  setSearchOpen(false)
                }}
              >
                <input
                  ref={searchInputRef}
                  id="header-search-input"
                  name="q"
                  type="search"
                  placeholder="Buscar perfume..."
                  aria-label="Buscar fragancia por nombre"
                  className="w-56 bg-surface-container-lowest border border-outline-variant text-on-surface placeholder:text-on-surface-variant rounded-full px-4 py-1 text-xs focus:border-primary focus:ring-0 focus:outline-none"
                />
              </form>
            </div>
            <button
              id="header-search-trigger"
              type="button"
              aria-label="Buscar fragancias"
              aria-expanded={searchOpen}
              aria-controls="header-search-panel"
              onClick={(e) => { e.stopPropagation(); setSearchOpen((v) => !v) }}
              className={`inline-flex items-center justify-center w-9 h-9 rounded-full bg-surface-container border text-on-surface-variant hover:text-primary hover:border-primary transition-colors duration-150 ease-out shrink-0 ${searchOpen ? 'border-primary text-primary' : 'border-outline-variant'}`}
            >
              <span className="material-symbols-outlined text-base" aria-hidden="true">search</span>
            </button>
          </div>

          <Link
            to="/favorites"
            aria-label={favoritesCount > 0 ? `Mis favoritos (${favoritesCount})` : 'Mis favoritos'}
            className="relative inline-flex items-center justify-center w-9 h-9 rounded-full bg-surface-container border border-outline-variant text-on-surface-variant hover:text-primary hover:border-primary transition-colors duration-150 ease-out"
          >
            <span className="material-symbols-outlined text-base" style={favoritesCount > 0 ? { fontVariationSettings: "'FILL' 1" } : undefined} aria-hidden="true">favorite</span>
            {favoritesCount > 0 && <span className="absolute -right-1 -top-1 min-w-4 rounded-full bg-primary px-1 text-[10px] leading-4 text-on-primary">{favoritesCount}</span>}
          </Link>

          <Link to="/cart" aria-label={`Carrito de compras (${itemCount} artículos)`} className="relative inline-flex items-center justify-center w-9 h-9 rounded-full bg-surface-container border border-outline-variant text-on-surface-variant hover:text-primary hover:border-primary transition-colors duration-150 ease-out">
            <span className="material-symbols-outlined text-base" aria-hidden="true">shopping_bag</span>
            {itemCount > 0 && <span className="absolute -right-1 -top-1 min-w-4 rounded-full bg-primary px-1 text-[10px] leading-4 text-on-primary">{itemCount}</span>}
          </Link>

          <div id="user-menu-wrapper" ref={menuWrapperRef} className="relative">
            <button
              id="user-menu-trigger"
              type="button"
              aria-label="Mi cuenta"
              aria-haspopup="menu"
              aria-expanded={menuOpen}
              aria-controls="user-menu-dropdown"
              onClick={(e) => { e.stopPropagation(); setMenuOpen((v) => !v) }}
              className={`inline-flex items-center justify-center w-9 h-9 rounded-full bg-surface-container border text-on-surface-variant hover:text-primary hover:border-primary transition-colors duration-150 ease-out ${menuOpen ? 'border-primary text-primary' : 'border-outline-variant'}`}
            >
              <span className="material-symbols-outlined text-base" aria-hidden="true">person</span>
            </button>

            <div
              id="user-menu-dropdown"
              role="menu"
              aria-labelledby="user-menu-trigger"
              className={`user-dropdown-panel absolute right-0 mt-2 w-60 bg-surface-container-low border border-outline-variant rounded-md z-50 overflow-hidden ${menuOpen ? 'is-open' : ''}`}
            >
              {user ? (
                <div id="user-menu-account" className="p-4 flex flex-col gap-3">
                  <p className="text-sm font-semibold text-on-surface">{user.name}</p>
                  <p className="text-xs text-on-surface-variant">{user.email}</p>
                  <Link to="/account/addresses" role="menuitem" onClick={() => setMenuOpen(false)} className="text-sm text-on-surface-variant hover:text-primary">
                    Mis direcciones
                  </Link>
                  <Link to="/orders" role="menuitem" onClick={() => setMenuOpen(false)} className="text-sm text-on-surface-variant hover:text-primary">
                    Mis pedidos
                  </Link>
                  <button
                    type="button"
                    role="menuitem"
                    className="text-left text-sm text-error"
                    onClick={() => {
                      setLogoutError(null)
                      void logout().catch((error: unknown) => setLogoutError(getHttpErrorMessage(error)))
                    }}
                  >
                    Cerrar sesión
                  </button>
                  {logoutError && <p role="alert" className="text-xs text-error">{logoutError}</p>}
                </div>
              ) : (
                <div id="user-menu-guest" className="p-4 flex flex-col gap-4">
                  <p className="user-dropdown-item text-xs text-on-surface-variant text-pretty">
                    {authStatus === 'loading'
                      ? 'Verificando la sesión…'
                      : 'Inicia sesión o crea una cuenta para acceder a tus pedidos y direcciones.'}
                  </p>
                  <Link to="/login" role="menuitem" onClick={() => setMenuOpen(false)} className="user-dropdown-item w-full inline-flex items-center justify-center bg-primary text-on-primary hover:bg-primary-container transition-colors duration-150 ease-out px-4 py-2 rounded font-label text-xs uppercase tracking-wider">
                    Iniciar sesión
                  </Link>
                  <Link to="/register" role="menuitem" onClick={() => setMenuOpen(false)} className="text-center text-xs text-primary underline">
                    Crear cuenta
                  </Link>
                  {logoutError && <p role="alert" className="text-xs text-error">{logoutError}</p>}
                </div>
              )}
            </div>
          </div>
        </div>
      </div>
    </header>
  )
}
