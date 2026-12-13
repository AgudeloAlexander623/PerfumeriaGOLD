import { useState } from 'react'
import { useHeaderSearch, useTheme, useUserMenu } from '../hooks'

type Props = {
  onSearch?: (searchTerm: string) => void
}

export const Navbar = ({ onSearch }: Props) => {
  const { isLight, toggle } = useTheme()
  const { open: searchOpen, setOpen: setSearchOpen, wrapperRef: searchWrapperRef, inputRef: searchInputRef } = useHeaderSearch()
  const { open: menuOpen, setOpen: setMenuOpen, wrapperRef: menuWrapperRef } = useUserMenu()
  const [searchTerm, setSearchTerm] = useState('')

  return (
    <header className="sticky top-0 z-30 bg-surface-dim border-b border-outline-variant">
      <div className="max-w-6xl mx-auto px-8 h-16 flex items-center justify-between gap-4">
        <a href="#inicio" className="flex items-center gap-2 text-on-surface">
          <span className="material-symbols-outlined text-[18px] text-on-surface" aria-hidden="true">diamond</span>
          <span className="font-headline text-base tracking-wide uppercase">PERFUMERÍA GOLD</span>
        </a>

        <nav aria-label="Navegación principal" className="hidden md:flex items-center gap-8">
          <a href="#inicio" className="font-label text-xs uppercase tracking-wider text-on-surface border-b-2 border-primary py-1">INICIO</a>
          <a href="#catalogo" className="font-label text-xs uppercase tracking-wider text-on-surface-variant hover:text-on-surface transition-colors duration-150 ease-out py-1">CATÁLOGO</a>
          <a href="#mis-pedidos" className="font-label text-xs uppercase tracking-wider text-on-surface-variant hover:text-on-surface transition-colors duration-150 ease-out py-1">MIS PEDIDOS</a>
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
                onSubmit={(e) => {
                  e.preventDefault()
                  onSearch?.(searchTerm.trim())
                  setSearchOpen(false)
                  document.getElementById('catalogo')?.scrollIntoView({ behavior: 'smooth' })
                }}
              >
                <input
                  ref={searchInputRef}
                  id="header-search-input"
                  name="q"
                  type="search"
                  placeholder="Buscar perfume o marca..."
                  aria-label="Buscar perfume o marca"
                  value={searchTerm}
                  onChange={(event) => setSearchTerm(event.target.value)}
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

          <button type="button" aria-label="Mis favoritos" className="inline-flex items-center justify-center w-9 h-9 rounded-full bg-surface-container border border-outline-variant text-on-surface-variant hover:text-primary hover:border-primary transition-colors duration-150 ease-out">
            <span className="material-symbols-outlined text-base" aria-hidden="true">favorite</span>
          </button>
          <button type="button" aria-label="Carrito de compras" className="inline-flex items-center justify-center w-9 h-9 rounded-full bg-surface-container border border-outline-variant text-on-surface-variant hover:text-primary hover:border-primary transition-colors duration-150 ease-out">
            <span className="material-symbols-outlined text-base" aria-hidden="true">shopping_bag</span>
          </button>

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
              {/* Estado invitado (por defecto). Conectar con sesión real cuando exista auth en frontend. */}
              <div id="user-menu-guest" className="p-4 flex flex-col gap-4">
                <p className="user-dropdown-item text-xs text-on-surface-variant text-pretty">
                  Por favor inicie sesión o cree una cuenta para ver su perfil
                </p>
                <a href="#iniciar-sesion" role="menuitem" className="user-dropdown-item w-full inline-flex items-center justify-center bg-primary text-on-primary hover:bg-primary-container transition-colors duration-150 ease-out px-4 py-2 rounded font-label text-xs uppercase tracking-wider">
                  Iniciar Sesión
                </a>
              </div>
            </div>
          </div>
        </div>
      </div>
    </header>
  )
}
