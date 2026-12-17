import { useState, type FormEvent } from 'react'
import { Link, Navigate, useLocation, useNavigate } from 'react-router-dom'
import { getHttpErrorMessage } from '../services/http'
import { useAuth } from '../store'

type RouteState = { from?: { pathname?: string } }

const inputClass =
  'w-full rounded border border-outline-variant bg-surface-container-lowest px-4 py-2 text-sm text-on-surface placeholder:text-on-surface-variant focus:border-primary focus:outline-none'

/** Acceso exclusivo de administradores con el diseño de AdminLogin.html. */
export function AdminLoginPage() {
  const { login, logout, status, user } = useAuth()
  const navigate = useNavigate()
  const location = useLocation()
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [showPassword, setShowPassword] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [submitting, setSubmitting] = useState(false)

  const fromPath = (location.state as RouteState | null)?.from?.pathname
  const destination =
    fromPath && fromPath.startsWith('/admin') && fromPath !== '/admin/login'
      ? fromPath
      : '/admin/productos'

  if (status === 'authenticated' && user?.role === 'admin') {
    return <Navigate to={destination} replace />
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setError(null)

    if (!email.trim() || !password) {
      setError('Ingresa tu correo electrónico y contraseña.')
      return
    }

    setSubmitting(true)
    try {
      const loggedUser = await login({ email: email.trim(), password })
      if (loggedUser.role !== 'admin') {
        await logout().catch(() => undefined)
        setError('Esta cuenta no tiene permisos de administrador.')
        return
      }
      navigate(destination, { replace: true })
    } catch (requestError) {
      setError(getHttpErrorMessage(requestError))
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <div className="flex min-h-screen flex-col bg-surface font-body text-on-surface antialiased">
      <header className="sticky top-0 z-30 border-b border-outline-variant bg-surface-dim">
        <div className="relative mx-auto flex h-16 max-w-6xl items-center justify-center px-6 md:px-8">
          <Link
            to="/"
            aria-label="Volver al inicio"
            className="absolute left-6 inline-flex h-9 w-9 items-center justify-center rounded-full border border-outline-variant bg-surface-container text-on-surface-variant transition-colors hover:border-primary hover:text-primary md:left-8"
          >
            <span className="material-symbols-outlined text-base" aria-hidden="true">arrow_back</span>
          </Link>
          <Link to="/" className="flex items-center gap-2 text-on-surface transition-colors hover:text-primary">
            <span className="material-symbols-outlined text-lg" aria-hidden="true">diamond</span>
            <span className="font-headline text-sm font-semibold uppercase tracking-wide">PERFUMERÍA GOLD</span>
          </Link>
        </div>
      </header>

      <main className="flex flex-1 items-center justify-center px-6 py-12">
        {status === 'loading' ? (
          <p role="status" className="text-sm text-on-surface-variant">Verificando la sesión…</p>
        ) : (
          <section
            aria-labelledby="admin-login-title"
            className="flex w-full max-w-md flex-col gap-6 rounded-lg border border-outline-variant bg-surface-container-low p-8"
          >
            <div className="flex flex-col items-center gap-1 text-center">
              <span className="material-symbols-outlined mb-1 text-[32px] text-on-surface" aria-hidden="true">diamond</span>
              <h1 id="admin-login-title" className="font-headline text-2xl font-bold text-on-surface">
                Iniciar sesión
              </h1>
              <p className="text-sm text-on-surface-variant">
                Ingresa con tu cuenta de administrador de Perfumería Gold
              </p>
            </div>

            <form className="flex flex-col gap-4" onSubmit={handleSubmit} noValidate>
              <label className="flex flex-col gap-1">
                <span className="font-label text-xs font-semibold text-on-surface">Correo electrónico</span>
                <input
                  id="admin-login-email"
                  name="email"
                  type="email"
                  autoComplete="email"
                  required
                  value={email}
                  onChange={(event) => setEmail(event.currentTarget.value)}
                  placeholder="correo@ejemplo.com"
                  className={inputClass}
                />
              </label>

              <div className="flex flex-col gap-1">
                <label htmlFor="admin-login-password" className="font-label text-xs font-semibold text-on-surface">
                  Contraseña
                </label>
                <div className="relative flex items-center">
                  <input
                    id="admin-login-password"
                    name="password"
                    type={showPassword ? 'text' : 'password'}
                    autoComplete="current-password"
                    required
                    value={password}
                    onChange={(event) => setPassword(event.currentTarget.value)}
                    placeholder="••••••••••••"
                    className={`${inputClass} pr-24`}
                  />
                  <button
                    type="button"
                    aria-label={showPassword ? 'Ocultar contraseña' : 'Mostrar contraseña'}
                    onClick={() => setShowPassword((current) => !current)}
                    className="absolute right-3 font-label text-[11px] font-semibold uppercase tracking-wider text-on-surface-variant transition-colors hover:text-primary"
                  >
                    {showPassword ? 'OCULTAR' : 'MOSTRAR'}
                  </button>
                </div>
              </div>

              {error && (
                <div
                  role="alert"
                  aria-live="polite"
                  className="rounded border border-error bg-surface-container-lowest px-4 py-2 text-center text-xs text-error"
                >
                  {error}
                </div>
              )}

              <button
                type="submit"
                disabled={submitting}
                className="mt-1 inline-flex w-full items-center justify-center rounded bg-primary px-6 py-2.5 font-label text-sm font-semibold uppercase tracking-wider text-on-primary transition-colors hover:bg-primary-container disabled:cursor-not-allowed disabled:opacity-60"
              >
                {submitting ? 'Ingresando…' : 'Iniciar sesión'}
              </button>
            </form>
          </section>
        )}
      </main>
    </div>
  )
}
