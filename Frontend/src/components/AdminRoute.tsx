import { useState } from 'react'
import { Navigate, Outlet, useLocation, useNavigate } from 'react-router-dom'
import { useAuth } from '../store'

/** Protege el panel administrativo y exige el rol `admin` validado en servidor. */
export function AdminRoute() {
  const { status, user, error, retrySession, logout } = useAuth()
  const location = useLocation()
  const navigate = useNavigate()
  const [leaving, setLeaving] = useState(false)

  if (status === 'loading') {
    return (
      <div className="flex min-h-screen items-center justify-center bg-surface text-on-surface">
        <p className="p-8 text-center" role="status">Verificando la sesión…</p>
      </div>
    )
  }

  if (status === 'error') {
    return (
      <section className="mx-auto max-w-xl p-8 text-center text-on-surface" role="alert">
        <p>{error}</p>
        <button
          type="button"
          onClick={() => void retrySession()}
          className="mt-4 rounded bg-primary px-4 py-2 text-on-primary"
        >
          Reintentar
        </button>
      </section>
    )
  }

  if (!user) {
    return <Navigate to="/admin/login" replace state={{ from: location }} />
  }

  if (user.role !== 'admin') {
    return (
      <section className="mx-auto flex min-h-screen max-w-xl flex-col items-center justify-center gap-4 p-8 text-center text-on-surface" role="alert">
        <span className="material-symbols-outlined text-4xl text-error" aria-hidden="true">lock</span>
        <h1 className="font-headline text-xl font-bold">Acceso restringido</h1>
        <p className="text-sm text-on-surface-variant">
          Esta sección está disponible únicamente para cuentas de administrador.
        </p>
        <div className="flex flex-wrap items-center justify-center gap-3">
          <button
            type="button"
            disabled={leaving}
            onClick={() => {
              setLeaving(true)
              void logout()
                .catch(() => undefined)
                .finally(() => navigate('/admin/login', { replace: true }))
            }}
            className="rounded bg-primary px-4 py-2 text-sm font-semibold text-on-primary disabled:opacity-60"
          >
            {leaving ? 'Cerrando sesión…' : 'Cerrar sesión e ingresar como administrador'}
          </button>
        </div>
      </section>
    )
  }

  return <Outlet />
}
