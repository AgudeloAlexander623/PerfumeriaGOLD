const copFormatter = new Intl.NumberFormat('es-CO', {
  style: 'currency',
  currency: 'COP',
  maximumFractionDigits: 0,
})

/** Formatea precios en COP de forma consistente en tarjetas y detalle. */
export function formatPriceCop(value: number): string {
  return copFormatter.format(value)
}
