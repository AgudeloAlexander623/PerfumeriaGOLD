import { useRef, useState, type ChangeEvent, type FormEvent } from 'react'
import { optimizeImageFile } from '../../features/admin/imageUpload'
import { createAdminProduct } from '../../features/admin/adminApi'
import { getHttpErrorMessage } from '../../services/http'
import type { AdminProduct, AdminProductInput, AdminPresentationInput } from '../../types/admin'
import type { Brand, Category, ProductGender } from '../../types/catalog'

type PresentationSize = 30 | 50 | 100

interface PresentationDraft {
  enabled: boolean
  sku: string
  priceCop: string
  stock: string
}

type PresentationDrafts = Record<PresentationSize, PresentationDraft>

type Props = {
  brands: Brand[]
  categories: Category[]
  onCancel: () => void
  onCreated: (product: AdminProduct) => void
}

const SIZES: PresentationSize[] = [30, 50, 100]

function emptyDrafts(): PresentationDrafts {
  return {
    30: { enabled: true, sku: '', priceCop: '', stock: '0' },
    50: { enabled: true, sku: '', priceCop: '', stock: '0' },
    100: { enabled: true, sku: '', priceCop: '', stock: '0' },
  }
}

function slugify(value: string): string {
  return value
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 170)
}

const SLUG_PATTERN = /^[a-z0-9]+(?:-[a-z0-9]+)*$/

const inputClass =
  'w-full rounded border border-outline-variant bg-surface-container-lowest px-3 py-2 text-sm text-on-surface placeholder:text-on-surface-variant focus:border-primary focus:outline-none'

/** Formulario de creación alineado con el contrato de productos y presentaciones. */
export function AdminProductForm({ brands, categories, onCancel, onCreated }: Props) {
  const [name, setName] = useState('')
  const [slug, setSlug] = useState('')
  const [slugEdited, setSlugEdited] = useState(false)
  const [description, setDescription] = useState('')
  const [gender, setGender] = useState<ProductGender>('unisex')
  const [brandId, setBrandId] = useState('')
  const [categoryId, setCategoryId] = useState('')
  const [drafts, setDrafts] = useState<PresentationDrafts>(emptyDrafts)
  const [imagePreview, setImagePreview] = useState<string | null>(null)
  const [imageError, setImageError] = useState<string | null>(null)
  const [imageProcessing, setImageProcessing] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [submitting, setSubmitting] = useState(false)
  const fileInputRef = useRef<HTMLInputElement>(null)

  // Si las taxonomías llegan después de abrir el formulario, se usa la primera
  // opción como valor efectivo sin necesidad de sincronizar estado con efectos.
  const selectedBrandId = brandId || brands[0]?.id || ''
  const selectedCategoryId = categoryId || categories[0]?.id || ''

  function handleNameChange(value: string) {
    setName(value)
    if (!slugEdited) {
      setSlug(slugify(value))
    }
  }

  function updateDraft(size: PresentationSize, patch: Partial<PresentationDraft>) {
    setDrafts((current) => ({
      ...current,
      [size]: { ...current[size], ...patch },
    }))
  }

  async function handleImageChange(event: ChangeEvent<HTMLInputElement>) {
    const input = event.currentTarget
    const file = input.files?.[0]
    if (!file) {
      return
    }

    setImageError(null)
    setImageProcessing(true)
    try {
      const dataUrl = await optimizeImageFile(file)
      setImagePreview(dataUrl)
    } catch (processError) {
      setImagePreview(null)
      setImageError(
        processError instanceof Error
          ? processError.message
          : 'No se pudo procesar la imagen seleccionada.',
      )
      input.value = ''
    } finally {
      setImageProcessing(false)
    }
  }

  function removeImage() {
    setImagePreview(null)
    setImageError(null)
    if (fileInputRef.current) {
      fileInputRef.current.value = ''
    }
  }

  function buildInput(): { input: AdminProductInput | null; validationError: string | null } {
    const trimmedName = name.trim()
    if (trimmedName.length < 2) {
      return { input: null, validationError: 'El nombre del producto debe tener al menos 2 caracteres.' }
    }

    const trimmedSlug = slug.trim()
    if (!SLUG_PATTERN.test(trimmedSlug)) {
      return { input: null, validationError: 'El slug solo admite minúsculas, números y guiones.' }
    }

    if (!selectedBrandId || !selectedCategoryId) {
      return { input: null, validationError: 'Selecciona una marca y una familia olfativa.' }
    }

    const enabledSizes = SIZES.filter((size) => drafts[size].enabled)
    if (enabledSizes.length === 0) {
      return { input: null, validationError: 'Selecciona al menos una presentación (30, 50 o 100 ml).' }
    }

    const presentations: AdminPresentationInput[] = []

    for (const size of enabledSizes) {
      const draft = drafts[size]
      const price = Number(draft.priceCop)
      if (draft.priceCop.trim() === '' || !Number.isFinite(price) || price < 0) {
        return { input: null, validationError: `Ingresa un precio válido para ${size} ml.` }
      }

      const stock = Number(draft.stock)
      if (draft.stock.trim() === '' || !Number.isInteger(stock) || stock < 0) {
        return { input: null, validationError: `Ingresa un stock entero válido para ${size} ml.` }
      }

      const sku =
        draft.sku.trim() ||
        `PG-${trimmedSlug.toUpperCase().replace(/-/g, '')}-${size}`.slice(0, 50)
      if (sku.length < 3 || sku.length > 50) {
        return { input: null, validationError: `El SKU de ${size} ml debe tener entre 3 y 50 caracteres.` }
      }

      presentations.push({
        sku,
        sizeMl: size,
        priceCop: price,
        stock,
      })
    }

    return {
      input: {
        name: trimmedName,
        slug: trimmedSlug,
        ...(description.trim() ? { description: description.trim() } : {}),
        gender,
        ...(imagePreview ? { imageUrl: imagePreview } : {}),
        brandId: selectedBrandId,
        categoryId: selectedCategoryId,
        presentations,
      },
      validationError: null,
    }
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setError(null)

    const { input, validationError } = buildInput()
    if (!input) {
      setError(validationError ?? 'Revisa los datos del producto.')
      return
    }

    setSubmitting(true)
    try {
      const created = await createAdminProduct(input)
      onCreated(created)
    } catch (requestError) {
      setError(getHttpErrorMessage(requestError))
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <section
      aria-labelledby="admin-product-form-title"
      className="rounded-lg border border-outline-variant bg-surface-container-low p-5"
    >
      <div className="mb-4 flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 id="admin-product-form-title" className="font-headline text-lg font-bold text-on-surface">
            Agregar producto
          </h2>
          <p className="text-sm text-on-surface-variant">
            Se publicará en el catálogo principal con sus presentaciones e imagen.
          </p>
        </div>
        <button
          type="button"
          onClick={onCancel}
          className="rounded border border-outline-variant px-3 py-1.5 text-xs text-on-surface-variant hover:text-on-surface"
        >
          Cerrar
        </button>
      </div>

      <form className="flex flex-col gap-5" onSubmit={handleSubmit} noValidate>
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          <label className="flex flex-col gap-1 text-xs font-semibold text-on-surface-variant">
            Nombre del producto
            <input
              required
              maxLength={150}
              value={name}
              onChange={(event) => handleNameChange(event.currentTarget.value)}
              placeholder="Ej. Noir Absolu"
              className={inputClass}
            />
          </label>

          <label className="flex flex-col gap-1 text-xs font-semibold text-on-surface-variant">
            Slug
            <input
              required
              maxLength={170}
              value={slug}
              onChange={(event) => {
                setSlugEdited(true)
                setSlug(event.currentTarget.value)
              }}
              placeholder="noir-absolu"
              className={inputClass}
            />
            <span className="font-normal text-on-surface-variant">
              Identificador para la URL; se genera desde el nombre si no lo editas.
            </span>
          </label>

          <label className="flex flex-col gap-1 text-xs font-semibold text-on-surface-variant">
            Marca
            <select
              required
              value={selectedBrandId}
              onChange={(event) => setBrandId(event.currentTarget.value)}
              className={inputClass}
            >
              {brands.length === 0 && <option value="">Sin marcas disponibles</option>}
              {brands.map((brand) => (
                <option key={brand.id} value={brand.id}>
                  {brand.name}{brand.active ? '' : ' (inactiva)'}
                </option>
              ))}
            </select>
          </label>

          <label className="flex flex-col gap-1 text-xs font-semibold text-on-surface-variant">
            Categoría / familia olfativa
            <select
              required
              value={selectedCategoryId}
              onChange={(event) => setCategoryId(event.currentTarget.value)}
              className={inputClass}
            >
              {categories.length === 0 && <option value="">Sin categorías disponibles</option>}
              {categories.map((category) => (
                <option key={category.id} value={category.id}>
                  {category.name}{category.active ? '' : ' (inactiva)'}
                </option>
              ))}
            </select>
          </label>

          <label className="flex flex-col gap-1 text-xs font-semibold text-on-surface-variant">
            Género
            <select
              value={gender}
              onChange={(event) => setGender(event.currentTarget.value as ProductGender)}
              className={inputClass}
            >
              <option value="female">Mujer</option>
              <option value="male">Hombre</option>
              <option value="unisex">Unisex</option>
            </select>
          </label>

          <label className="flex flex-col gap-1 text-xs font-semibold text-on-surface-variant md:col-span-2">
            Descripción
            <textarea
              rows={3}
              maxLength={2000}
              value={description}
              onChange={(event) => setDescription(event.currentTarget.value)}
              placeholder="Notas y carácter de la fragancia (opcional)"
              className={inputClass}
            />
          </label>
        </div>

        <div className="flex flex-col gap-2">
          <h3 className="font-label text-xs font-semibold uppercase tracking-wider text-on-surface">
            Presentaciones (30 / 50 / 100 ml)
          </h3>
          <div className="flex flex-col gap-3">
            {SIZES.map((size) => {
              const draft = drafts[size]
              return (
                <div
                  key={size}
                  className="grid grid-cols-1 gap-3 rounded border border-outline-variant bg-surface-container-lowest p-3 sm:grid-cols-[110px_1fr_1fr_1fr] sm:items-end"
                >
                  <label className="flex items-center gap-2 py-2 text-sm font-semibold text-on-surface">
                    <input
                      type="checkbox"
                      checked={draft.enabled}
                      onChange={(event) => updateDraft(size, { enabled: event.currentTarget.checked })}
                      aria-label={`Incluir presentación de ${size} ml`}
                    />
                    {size} ml
                  </label>

                  <label
                    htmlFor={`presentation-sku-${size}`}
                    className="flex flex-col gap-1 text-xs font-semibold text-on-surface-variant"
                  >
                    SKU (opcional)
                    <input
                      id={`presentation-sku-${size}`}
                      maxLength={50}
                      disabled={!draft.enabled}
                      value={draft.sku}
                      onChange={(event) => updateDraft(size, { sku: event.currentTarget.value })}
                      placeholder={`PG-...-${size}`}
                      className={`${inputClass} disabled:opacity-50`}
                    />
                  </label>

                  <label
                    htmlFor={`presentation-price-${size}`}
                    className="flex flex-col gap-1 text-xs font-semibold text-on-surface-variant"
                  >
                    Precio (COP)
                    <input
                      id={`presentation-price-${size}`}
                      type="number"
                      min="0"
                      step="1"
                      inputMode="numeric"
                      disabled={!draft.enabled}
                      value={draft.priceCop}
                      onChange={(event) => updateDraft(size, { priceCop: event.currentTarget.value })}
                      placeholder="95000"
                      className={`${inputClass} disabled:opacity-50`}
                    />
                  </label>

                  <label
                    htmlFor={`presentation-stock-${size}`}
                    className="flex flex-col gap-1 text-xs font-semibold text-on-surface-variant"
                  >
                    Stock
                    <input
                      id={`presentation-stock-${size}`}
                      type="number"
                      min="0"
                      step="1"
                      inputMode="numeric"
                      disabled={!draft.enabled}
                      value={draft.stock}
                      onChange={(event) => updateDraft(size, { stock: event.currentTarget.value })}
                      placeholder="0"
                      className={`${inputClass} disabled:opacity-50`}
                    />
                  </label>
                </div>
              )
            })}
          </div>
        </div>

        <div className="flex flex-col gap-2">
          <label htmlFor="admin-product-image" className="font-label text-xs font-semibold uppercase tracking-wider text-on-surface">
            Foto del producto
          </label>
          <input
            ref={fileInputRef}
            id="admin-product-image"
            type="file"
            accept="image/png,image/jpeg,image/webp,image/gif"
            onChange={(event) => void handleImageChange(event)}
            className="w-full rounded border border-outline-variant bg-surface-container-lowest px-3 py-2 text-sm text-on-surface-variant file:mr-3 file:rounded file:border-0 file:bg-primary file:px-3 file:py-1.5 file:text-xs file:font-semibold file:text-on-primary"
          />
          <p className="text-xs text-on-surface-variant">
            PNG, JPEG, WEBP o GIF de hasta 8 MB. Se optimiza en el navegador y se muestra en el catálogo.
          </p>
          {imageProcessing && <p role="status" className="text-sm text-on-surface-variant">Optimizando imagen…</p>}
          {imageError && <p role="alert" className="text-sm text-error">{imageError}</p>}
          {imagePreview && (
            <div className="flex flex-wrap items-end gap-3">
              <img
                src={imagePreview}
                alt="Vista previa de la foto del producto"
                className="h-28 w-28 rounded border border-outline-variant object-cover"
              />
              <button
                type="button"
                onClick={removeImage}
                className="rounded border border-outline-variant px-3 py-1.5 text-xs text-on-surface"
              >
                Quitar imagen
              </button>
            </div>
          )}
        </div>

        {error && (
          <p role="alert" className="rounded border border-error/60 bg-surface-container-lowest px-3 py-2 text-sm text-error">
            {error}
          </p>
        )}

        <div className="flex flex-wrap items-center justify-end gap-3">
          <button
            type="button"
            onClick={onCancel}
            className="rounded border border-outline-variant px-4 py-2 text-sm text-on-surface"
          >
            Cancelar
          </button>
          <button
            type="submit"
            disabled={submitting || imageProcessing || brands.length === 0 || categories.length === 0}
            className="rounded bg-primary px-5 py-2 font-label text-sm font-semibold text-on-primary disabled:cursor-not-allowed disabled:opacity-60"
          >
            {submitting ? 'Guardando…' : 'Guardar producto'}
          </button>
        </div>
      </form>
    </section>
  )
}
