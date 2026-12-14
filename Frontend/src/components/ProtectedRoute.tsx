import { Navigate, Outlet, useLocation } from 'react-router-dom'
import { useAuth } from '../store'

/** Limita las rutas transaccionales a clientes con sesión y rol permitido. */
export function ProtectedRoute() {
  const { status, user, error, retrySession } = useAuth()
  const location = useLocation()

  if (status === 'loading') {
    return <p className="p-8 text-center" role="status">Verificando la sesión…</p>
  }

  if (status === 'error') {
    return (
      <section className="mx-auto max-w-xl p-8 text-center" role="alert">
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
    return <Navigate to="/login" replace state={{ from: location }} />
  }

  if (user.role !== 'customer') {
    return (
      <section className="mx-auto max-w-xl p-8 text-center" role="alert">
        Esta sección está disponible únicamente para cuentas de cliente.
      </section>
    )
  }

  return <Outlet />
}
