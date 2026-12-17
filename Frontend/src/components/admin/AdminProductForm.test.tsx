import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { AdminProductForm } from './AdminProductForm'
import type { AdminProduct } from '../../types/admin'

const createAdminProduct = vi.hoisted(() => vi.fn())

vi.mock('../../features/admin/adminApi', () => ({
  createAdminProduct,
}))

const createdProduct: AdminProduct = {
  id: 'product-1',
  name: 'Noir Absolu',
  slug: 'noir-absolu',
  description: 'Fragancia de prueba',
  gender: 'unisex',
  imageUrl: null,
  active: true,
  brand: { id: 'brand-1', name: 'Gold', slug: 'gold' },
  category: { id: 'category-1', name: 'Amaderada' },
  minPriceCop: 95000,
  stockTotal: 12,
  presentations: [
    { id: 'p30', sku: 'PG-NOIRABSOLU-30', sizeMl: 30, priceCop: 95000, stock: 4, active: true },
    { id: 'p50', sku: 'PG-NOIRABSOLU-50', sizeMl: 50, priceCop: 145000, stock: 4, active: true },
    { id: 'p100', sku: 'PG-NOIRABSOLU-100', sizeMl: 100, priceCop: 250000, stock: 4, active: true },
  ],
}

describe('AdminProductForm', () => {
  beforeEach(() => {
    createAdminProduct.mockReset()
    createAdminProduct.mockResolvedValue(createdProduct)
  })

  it('incluye por defecto las presentaciones de 30, 50 y 100 ml al crear un producto', async () => {
    const onCreated = vi.fn()
    render(
      <AdminProductForm
        brands={[{ id: 'brand-1', name: 'Gold', slug: 'gold', active: true }]}
        categories={[{ id: 'category-1', name: 'Amaderada', slug: 'amaderada', active: true }]}
        onCancel={vi.fn()}
        onCreated={onCreated}
      />,
    )

    expect(screen.getByLabelText('Incluir presentación de 30 ml')).toBeChecked()
    expect(screen.getByLabelText('Incluir presentación de 50 ml')).toBeChecked()
    expect(screen.getByLabelText('Incluir presentación de 100 ml')).toBeChecked()

    fireEvent.change(screen.getByLabelText('Nombre del producto'), {
      target: { value: 'Noir Absolu' },
    })

    const prices = { 30: '95000', 50: '145000', 100: '250000' } as const
    for (const size of [30, 50, 100] as const) {
      fireEvent.change(screen.getByLabelText('Precio (COP)', { selector: `#presentation-price-${size}` }), {
        target: { value: prices[size] },
      })
      fireEvent.change(screen.getByLabelText('Stock', { selector: `#presentation-stock-${size}` }), {
        target: { value: '4' },
      })
    }

    fireEvent.click(screen.getByRole('button', { name: 'Guardar producto' }))

    await waitFor(() => expect(createAdminProduct).toHaveBeenCalledOnce())
    expect(createAdminProduct).toHaveBeenCalledWith(
      expect.objectContaining({
        name: 'Noir Absolu',
        slug: 'noir-absolu',
        brandId: 'brand-1',
        categoryId: 'category-1',
        presentations: [
          expect.objectContaining({ sizeMl: 30, priceCop: 95000, stock: 4 }),
          expect.objectContaining({ sizeMl: 50, priceCop: 145000, stock: 4 }),
          expect.objectContaining({ sizeMl: 100, priceCop: 250000, stock: 4 }),
        ],
      }),
    )
    await waitFor(() => expect(onCreated).toHaveBeenCalledWith(createdProduct))
  })
})
