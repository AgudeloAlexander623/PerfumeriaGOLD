import { useState } from 'react'
import { Link, NavLink, Outlet, useNavigate } from 'react-router-dom'
import { useTheme } from '../hooks'
import { useAuth } from '../store'

const NAV_ITEMS = [
  { to: '/admin/productos', label: 'Productos', icon: 'inventory_2' },
  { to: '/admin/inventario', label: 'Inventario', icon: 'warehouse' },
  { to: '/admin/logs', label: 'Logs del sistema', icon: 'receipt_long' },
]

/** Layout exclusivo del panel administrativo, sin navegación de tienda ni carrito. */
export function AdminLayout() {
  const { isLight, toggle } = useTheme()
  const { logout } = useAuth()
  const navigate = useNavigate()
  const [loggingOut, setLoggingOut] = useState(false)

  async function handleLogout() {
    setLoggingOut(true)
    try {
      await logout()
    } catch {
      // La sesión local ya se limpió en AuthProvider; continuamos al login.
    } finally {
      setLoggingOut(false)
      navigate('/admin/login', { replace: true })
    }
  }

  return (
    <div className="flex min-h-screen flex-col bg-surface font-body text-on-surface antialiased">
      <header className="sticky top-0 z-30 border-b border-outline-variant bg-surface-dim">
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-4 px-6 md:px-8">
          <Link to="/admin/productos" className="flex items-center gap-2 text-on-surface">
            <span className="material-symbols-outlined text-[18px]" aria-hidden="true">diamond</span>
            <span className="font-headline text-base tracking-wide uppercase">PERFUMERÍA GOLD</span>
            <span className="hidden rounded border border-primary/40 px-2 py-0.5 font-label text-[10px] font-semibold uppercase tracking-wider text-primary sm:inline">
              Admin
            </span>
          </Link>

          <div className="flex items-center gap-2">
            <button
              id="theme-toggle-btn"
              type="button"
              aria-label="Cambiar tema"
              aria-pressed={isLight}
              onClick={toggle}
              className="inline-flex h-9 w-9 items-center justify-center rounded-full border border-outline-variant bg-surface-container text-on-surface-variant transition-colors hover:border-primary hover:text-primary"
            >
              <span className="material-symbols-outlined text-base" aria-hidden="true">
                {isLight ? 'light_mode' : 'dark_mode'}
              </span>
            </button>

            <button
              type="button"
              disabled={loggingOut}
              onClick={() => void handleLogout()}
              className="inline-flex items-center gap-1.5 rounded-full border border-outline-variant bg-surface-container px-3 py-1.5 font-label text-xs uppercase tracking-wider text-on-surface transition-colors hover:border-primary hover:text-primary disabled:opacity-60"
            >
              <span className="material-symbols-outlined text-base" aria-hidden="true">logout</span>
              <span>{loggingOut ? 'Cerrando…' : 'Cerrar sesión'}</span>
            </button>
          </div>
        </div>
      </header>

      <main className="mx-auto w-full max-w-6xl flex-1 px-6 py-8 md:px-8">
        <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-[240px_1fr]">
          <aside
            aria-label="Panel de administración"
            className="flex flex-col gap-2 rounded-lg border border-outline-variant bg-surface-container-low p-4"
          >
            <span className="px-2 pt-1 font-label text-[11px] font-semibold uppercase tracking-widest text-on-surface-variant">
              Panel de control
            </span>
            <nav className="flex flex-row flex-wrap gap-1 lg:flex-col" aria-label="Secciones administrativas">
              {NAV_ITEMS.map((item) => (
                <NavLink
                  key={item.to}
                  to={item.to}
                  className={({ isActive }) =>
                    `flex items-center gap-2 rounded border px-3 py-2 text-sm transition-colors ${
                      isActive
                        ? 'sidebar-active-item border-primary/30 bg-secondary-container/40 font-semibold text-primary'
                        : 'border-transparent text-on-surface-variant hover:bg-surface-container hover:text-on-surface'
                    }`
                  }
                >
                  <span className="material-symbols-outlined text-base" aria-hidden="true">{item.icon}</span>
                  {item.label}
                </NavLink>
              ))}
            </nav>
          </aside>

          <div className="min-w-0">
            <Outlet />
          </div>
        </div>
      </main>

      <footer className="mt-auto border-t border-outline-variant bg-surface-dim">
        <div className="mx-auto flex max-w-6xl flex-col gap-1 px-6 py-8 md:px-8">
          <h2 className="font-headline text-sm font-semibold uppercase tracking-wide text-primary">
            PERFUMERÍA GOLD
          </h2>
          <p className="max-w-2xl text-xs text-on-surface-variant">
            Este sistema es de uso restringido para los administradores; no permitas su acceso ni compartas información sensible procedente de aquí.
          </p>
        </div>
      </footer>
    </div>
  )
}
