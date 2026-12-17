type Props = {
  page: number
  totalPages: number
  onPageChange: (page: number) => void
  label: string
}

/** Controles de paginación reutilizados por los listados administrativos. */
export function AdminPagination({ page, totalPages, onPageChange, label }: Props) {
  if (totalPages <= 1) {
    return null
  }

  return (
    <nav className="flex flex-wrap items-center justify-center gap-4" aria-label={label}>
      <button
        type="button"
        disabled={page <= 1}
        onClick={() => onPageChange(page - 1)}
        className="rounded border border-outline-variant px-3 py-2 text-sm text-on-surface disabled:cursor-not-allowed disabled:opacity-50"
      >
        Anterior
      </button>
      <span aria-live="polite" className="text-sm text-on-surface-variant">
        Página {page} de {totalPages}
      </span>
      <button
        type="button"
        disabled={page >= totalPages}
        onClick={() => onPageChange(page + 1)}
        className="rounded border border-outline-variant px-3 py-2 text-sm text-on-surface disabled:cursor-not-allowed disabled:opacity-50"
      >
        Siguiente
      </button>
    </nav>
  )
}
