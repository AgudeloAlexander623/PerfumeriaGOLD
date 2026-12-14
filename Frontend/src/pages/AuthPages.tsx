import { useState, type FormEvent, type ReactNode } from 'react'
import { Link, useLocation, useNavigate } from 'react-router-dom'
import { getHttpErrorMessage } from '../services/http'
import { useAuth } from '../store'
import type { LoginInput, RegisterInput } from '../types/customer'

type RouteState = { from?: { pathname?: string } }

/** Comparte estructura y estados de formulario para entrar o crear una cuenta. */
function AuthFormShell({ children, title }: { children: ReactNode; title: string }) {
  return (
    <section className="mx-auto max-w-md px-6 py-12">
      <div className="rounded-lg border border-outline-variant bg-surface-container-low p-6">
        <h1 className="mb-6 font-headline text-2xl font-bold text-on-surface">{title}</h1>
        {children}
      </div>
    </section>
  )
}

/** Permite iniciar sesión y regresa a la ruta privada solicitada inicialmente. */
export function LoginPage() {
  const { login } = useAuth()
  const navigate = useNavigate()
  const location = useLocation()
  const [values, setValues] = useState<LoginInput>({ email: '', password: '' })
  const [error, setError] = useState<string | null>(null)
  const [submitting, setSubmitting] = useState(false)
  const destination = (location.state as RouteState | null)?.from?.pathname ?? '/'

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setSubmitting(true)
    setError(null)
    try {
      await login(values)
      navigate(destination, { replace: true })
    } catch (requestError) {
      setError(getHttpErrorMessage(requestError))
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <AuthFormShell title="Iniciar sesión">
      <form className="flex flex-col gap-4" onSubmit={handleSubmit}>
        <label className="flex flex-col gap-1 text-sm">
          Correo electrónico
          <input
            required
            autoComplete="email"
            type="email"
            value={values.email}
            onChange={(event) => setValues({ ...values, email: event.target.value })}
            className="rounded border border-outline-variant bg-surface-container-lowest px-3 py-2"
          />
        </label>
        <label className="flex flex-col gap-1 text-sm">
          Contraseña
          <input
            required
            autoComplete="current-password"
            type="password"
            value={values.password}
            onChange={(event) => setValues({ ...values, password: event.target.value })}
            className="rounded border border-outline-variant bg-surface-container-lowest px-3 py-2"
          />
        </label>
        {error && <p role="alert" className="text-sm text-error">{error}</p>}
        <button
          disabled={submitting}
          type="submit"
          className="rounded bg-primary px-4 py-2 font-label text-sm text-on-primary disabled:opacity-60"
        >
          {submitting ? 'Ingresando…' : 'Iniciar sesión'}
        </button>
      </form>
      <p className="mt-5 text-sm text-on-surface-variant">
        ¿Aún no tienes cuenta? <Link className="text-primary underline" to="/register" state={location.state}>Regístrate</Link>
      </p>
    </AuthFormShell>
  )
}

/** Registra una cuenta cliente y completa el login requerido por el backend. */
export function RegisterPage() {
  const { register } = useAuth()
  const navigate = useNavigate()
  const location = useLocation()
  const [values, setValues] = useState<RegisterInput>({ name: '', email: '', password: '' })
  const [confirmation, setConfirmation] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [submitting, setSubmitting] = useState(false)
  const destination = (location.state as RouteState | null)?.from?.pathname ?? '/'

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (values.password !== confirmation) {
      setError('Las contraseñas no coinciden.')
      return
    }
    setSubmitting(true)
    setError(null)
    try {
      await register(values)
      navigate(destination, { replace: true })
    } catch (requestError) {
      setError(getHttpErrorMessage(requestError))
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <AuthFormShell title="Crear cuenta">
      <form className="flex flex-col gap-4" onSubmit={handleSubmit}>
        <label className="flex flex-col gap-1 text-sm">
          Nombre
          <input
            required
            maxLength={120}
            autoComplete="name"
            value={values.name}
            onChange={(event) => setValues({ ...values, name: event.target.value })}
            className="rounded border border-outline-variant bg-surface-container-lowest px-3 py-2"
          />
        </label>
        <label className="flex flex-col gap-1 text-sm">
          Correo electrónico
          <input
            required
            autoComplete="email"
            type="email"
            value={values.email}
            onChange={(event) => setValues({ ...values, email: event.target.value })}
            className="rounded border border-outline-variant bg-surface-container-lowest px-3 py-2"
          />
        </label>
        <label className="flex flex-col gap-1 text-sm">
          Contraseña (mínimo 12 caracteres)
          <input
            required
            minLength={12}
            maxLength={128}
            autoComplete="new-password"
            type="password"
            value={values.password}
            onChange={(event) => setValues({ ...values, password: event.target.value })}
            className="rounded border border-outline-variant bg-surface-container-lowest px-3 py-2"
          />
        </label>
        <label className="flex flex-col gap-1 text-sm">
          Confirmar contraseña
          <input
            required
            minLength={12}
            maxLength={128}
            autoComplete="new-password"
            type="password"
            value={confirmation}
            onChange={(event) => setConfirmation(event.target.value)}
            className="rounded border border-outline-variant bg-surface-container-lowest px-3 py-2"
          />
        </label>
        {error && <p role="alert" className="text-sm text-error">{error}</p>}
        <button
          disabled={submitting}
          type="submit"
          className="rounded bg-primary px-4 py-2 font-label text-sm text-on-primary disabled:opacity-60"
        >
          {submitting ? 'Creando cuenta…' : 'Crear cuenta'}
        </button>
      </form>
      <p className="mt-5 text-sm text-on-surface-variant">
        ¿Ya tienes cuenta? <Link className="text-primary underline" to="/login">Inicia sesión</Link>
      </p>
    </AuthFormShell>
  )
}
