import type { Brand, CatalogFilters, Category } from '../../types/catalog'

type Props = {
  brands: Brand[]
  categories: Category[]
  filters: CatalogFilters
  error: string | null
  onChange: (updates: Partial<CatalogFilters>) => void
  onRetry: () => void
}

/** Agrupa filtros del API en controles etiquetados y sincronizados con la consulta activa. */
export const CatalogFiltersPanel = ({
  brands,
  categories,
  filters,
  error,
  onChange,
  onRetry,
}: Props) => (
  <div className="flex flex-col gap-3 rounded-lg border border-outline-variant bg-surface-container-low p-4">
    <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-5">
      <label className="flex flex-col gap-1 text-xs text-on-surface-variant">
        Marca
        <select
          value={filters.brandId ?? ''}
          onChange={(event) => onChange({ brandId: event.currentTarget.value || undefined })}
          className="rounded border border-outline-variant bg-surface-container-lowest px-3 py-2 text-sm text-on-surface"
        >
          <option value="">Todas las marcas</option>
          {brands.map((brand) => (
            <option key={brand.id} value={brand.id}>{brand.name}</option>
          ))}
        </select>
      </label>

      <label className="flex flex-col gap-1 text-xs text-on-surface-variant">
        Familia olfativa
        <select
          value={filters.categoryId ?? ''}
          onChange={(event) => onChange({ categoryId: event.currentTarget.value || undefined })}
          className="rounded border border-outline-variant bg-surface-container-lowest px-3 py-2 text-sm text-on-surface"
        >
          <option value="">Todas las familias</option>
          {categories.map((category) => (
            <option key={category.id} value={category.id}>{category.name}</option>
          ))}
        </select>
      </label>

      <label className="flex flex-col gap-1 text-xs text-on-surface-variant">
        Género
        <select
          value={filters.gender ?? ''}
          onChange={(event) => onChange({ gender: parseGender(event.currentTarget.value) })}
          className="rounded border border-outline-variant bg-surface-container-lowest px-3 py-2 text-sm text-on-surface"
        >
          <option value="">Todos</option>
          <option value="female">Mujer</option>
          <option value="male">Hombre</option>
          <option value="unisex">Unisex</option>
        </select>
      </label>

      <label className="flex flex-col gap-1 text-xs text-on-surface-variant">
        Precio mínimo (COP)
        <input
          type="number"
          min="0"
          step="1"
          inputMode="numeric"
          value={filters.minPrice ?? ''}
          onChange={(event) => onChange({ minPrice: numberOrUndefined(event.currentTarget.value) })}
          className="rounded border border-outline-variant bg-surface-container-lowest px-3 py-2 text-sm text-on-surface"
        />
      </label>

      <label className="flex flex-col gap-1 text-xs text-on-surface-variant">
        Precio máximo (COP)
        <input
          type="number"
          min="0"
          step="1"
          inputMode="numeric"
          value={filters.maxPrice ?? ''}
          onChange={(event) => onChange({ maxPrice: numberOrUndefined(event.currentTarget.value) })}
          className="rounded border border-outline-variant bg-surface-container-lowest px-3 py-2 text-sm text-on-surface"
        />
      </label>
    </div>

    <label className="flex max-w-sm flex-col gap-1 text-xs text-on-surface-variant">
      Ordenar por
      <select
        value={filters.sort ?? 'relevance'}
        onChange={(event) => onChange({ sort: parseSort(event.currentTarget.value) })}
        className="rounded border border-outline-variant bg-surface-container-lowest px-3 py-2 text-sm text-on-surface"
      >
        <option value="relevance">Relevancia</option>
        <option value="price_asc">Menor precio</option>
        <option value="price_desc">Mayor precio</option>
        <option value="newest">Más recientes</option>
      </select>
    </label>

    {error && (
      <div className="flex flex-wrap items-center gap-2 text-sm text-error" role="alert">
        <span>No se pudieron cargar las opciones de filtro: {error}</span>
        <button type="button" onClick={onRetry} className="underline">
          Reintentar
        </button>
      </div>
    )}
  </div>
)

/** Convierte entradas vacías o negativas en valores válidos para filtros numéricos. */
function numberOrUndefined(value: string): number | undefined {
  if (!value) {
    return undefined
  }
  const parsedValue = Number(value)
  return Number.isInteger(parsedValue) && parsedValue >= 0 ? parsedValue : undefined
}

/** Limita el género seleccionado a los valores aceptados por el contrato del API. */
function parseGender(value: string): CatalogFilters['gender'] {
  if (value === 'female' || value === 'male' || value === 'unisex') {
    return value
  }
  return undefined
}

/** Restringe el ordenamiento a las opciones admitidas por el catálogo del backend. */
function parseSort(value: string): CatalogFilters['sort'] {
  if (
    value === 'price_asc' ||
    value === 'price_desc' ||
    value === 'newest' ||
    value === 'relevance'
  ) {
    return value
  }
  return undefined
}
