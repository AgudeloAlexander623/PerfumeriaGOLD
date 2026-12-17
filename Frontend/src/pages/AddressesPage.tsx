import { useEffect, useState, type FormEvent } from 'react'
import { createAddress, deleteAddress, fetchAddresses, updateAddress } from '../features/profile/profileApi'
import { getHttpErrorMessage } from '../services/http'
import type { Address, AddressInput } from '../types/customer'

const EMPTY_ADDRESS: AddressInput = {
  recipientName: '',
  phone: '',
  department: '',
  city: '',
  street: '',
  references: '',
  primary: false,
}

/** Gestiona direcciones propias con el contrato completo exigido por el backend. */
export function AddressesPage() {
  const [addressState, setAddressState] = useState<{
    key: number
    addresses: Address[]
    error: string | null
  }>({ key: -1, addresses: [], error: null })
  const [reloadKey, setReloadKey] = useState(0)
  const [form, setForm] = useState<AddressInput>(EMPTY_ADDRESS)
  const [editingId, setEditingId] = useState<string | null>(null)
  const [saving, setSaving] = useState(false)
  const [actionError, setActionError] = useState<string | null>(null)
  const loading = addressState.key !== reloadKey
  const addresses = loading ? [] : addressState.addresses
  const error = actionError ?? (loading ? null : addressState.error)

  useEffect(() => {
    let active = true
    void fetchAddresses()
      .then((result) => {
        if (active) setAddressState({ key: reloadKey, addresses: result, error: null })
      })
      .catch((requestError: unknown) => {
        if (active) {
          setAddressState({
            key: reloadKey,
            addresses: [],
            error: getHttpErrorMessage(requestError),
          })
        }
      })
    return () => {
      active = false
    }
  }, [reloadKey])

  function editAddress(address: Address) {
    setEditingId(address.id)
    setForm({
      recipientName: address.recipientName,
      phone: address.phone,
      department: address.department,
      city: address.city,
      street: address.street,
      references: address.references ?? '',
      primary: address.primary,
    })
  }

  function resetForm() {
    setEditingId(null)
    setForm(EMPTY_ADDRESS)
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setSaving(true)
    setActionError(null)
    try {
      if (editingId) {
        await updateAddress(editingId, form)
      } else {
        await createAddress(form)
      }
      resetForm()
      setReloadKey((key) => key + 1)
    } catch (requestError) {
      setActionError(getHttpErrorMessage(requestError))
    } finally {
      setSaving(false)
    }
  }

  async function handleDelete(addressId: string) {
    setActionError(null)
    try {
      await deleteAddress(addressId)
      setReloadKey((key) => key + 1)
    } catch (requestError) {
      setActionError(getHttpErrorMessage(requestError))
    }
  }

  return (
    <section className="mx-auto grid max-w-5xl gap-8 px-6 py-10 lg:grid-cols-[1fr_22rem]">
      <div>
        <p className="font-label text-xs uppercase tracking-widest text-primary">Mi cuenta</p>
        <h1 className="mb-6 font-headline text-3xl font-bold">Direcciones de envío</h1>
        {error && (
          <div className="mb-4 flex items-center justify-between gap-3 rounded border border-error p-3 text-sm" role="alert">
            <span>{error}</span>
            <button type="button" className="shrink-0 text-primary underline" onClick={() => setReloadKey((key) => key + 1)}>
              Recargar
            </button>
          </div>
        )}
        {loading ? (
          <p role="status">Cargando direcciones…</p>
        ) : addresses.length === 0 ? (
          <p className="rounded border border-outline-variant p-5">Todavía no tienes direcciones guardadas.</p>
        ) : (
          <ul className="flex flex-col gap-3">
            {addresses.map((address) => (
              <li key={address.id} className="rounded border border-outline-variant bg-surface-container-low p-4">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <p className="font-semibold">
                      {address.recipientName}{address.primary ? ' · Principal' : ''}
                    </p>
                    <p className="text-sm">{address.street}, {address.city}, {address.department}</p>
                    <p className="text-sm text-on-surface-variant">{address.phone}</p>
                    {address.references && <p className="text-sm text-on-surface-variant">{address.references}</p>}
                  </div>
                  <div className="flex gap-3 text-sm">
                    <button type="button" className="text-primary underline" onClick={() => editAddress(address)}>
                      Editar
                    </button>
                    <button type="button" className="text-error underline" onClick={() => void handleDelete(address.id)}>
                      Eliminar
                    </button>
                  </div>
                </div>
              </li>
            ))}
          </ul>
        )}
      </div>

      <form onSubmit={handleSubmit} className="h-fit rounded border border-outline-variant bg-surface-container-low p-5">
        <h2 className="mb-4 font-headline text-xl font-bold">
          {editingId ? 'Editar dirección' : 'Agregar dirección'}
        </h2>
        <div className="flex flex-col gap-3">
          <AddressField label="Nombre de quien recibe" name="recipientName" value={form.recipientName} onChange={(value) => setForm({ ...form, recipientName: value })} required />
          <AddressField label="Teléfono" name="phone" value={form.phone} onChange={(value) => setForm({ ...form, phone: value })} required />
          <AddressField label="Departamento" name="department" value={form.department} onChange={(value) => setForm({ ...form, department: value })} required />
          <AddressField label="Ciudad" name="city" value={form.city} onChange={(value) => setForm({ ...form, city: value })} required />
          <AddressField label="Dirección" name="street" value={form.street} onChange={(value) => setForm({ ...form, street: value })} required />
          <AddressField label="Referencias (opcional)" name="references" value={form.references ?? ''} onChange={(value) => setForm({ ...form, references: value })} />
          <label className="flex items-center gap-2 text-sm">
            <input
              type="checkbox"
              checked={Boolean(form.primary)}
              onChange={(event) => setForm({ ...form, primary: event.target.checked })}
            />
            Usar como dirección principal
          </label>
          <button
            type="submit"
            disabled={saving}
            className="mt-2 rounded bg-primary px-4 py-2 text-sm text-on-primary disabled:opacity-60"
          >
            {saving ? 'Guardando…' : editingId ? 'Guardar cambios' : 'Guardar dirección'}
          </button>
          {editingId && (
            <button type="button" onClick={resetForm} className="text-sm text-on-surface-variant underline">
              Cancelar edición
            </button>
          )}
        </div>
      </form>
    </section>
  )
}

/** Mantiene campos de dirección con etiquetas accesibles y controles consistentes. */
function AddressField({
  label,
  name,
  value,
  onChange,
  required = false,
}: {
  label: string
  name: string
  value: string
  onChange: (value: string) => void
  required?: boolean
}) {
  return (
    <label className="flex flex-col gap-1 text-sm">
      {label}
      <input
        name={name}
        value={value}
        required={required}
        onChange={(event) => onChange(event.target.value)}
        className="rounded border border-outline-variant bg-surface-container-lowest px-3 py-2"
      />
    </label>
  )
}
