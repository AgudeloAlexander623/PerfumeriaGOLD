import { render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { MemoryRouter } from 'react-router-dom'
import { Footer } from './Footer'

describe('Footer', () => {
  it('muestra marca y enlaces', () => {
    render(
      <MemoryRouter>
        <Footer />
      </MemoryRouter>,
    )
    expect(screen.getByText('PERFUMERÍA GOLD')).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Carrito de compras' })).toHaveAttribute('href', '/cart')
    expect(screen.getAllByRole('link', { name: 'Mis pedidos' })).toHaveLength(2)
    expect(screen.getAllByRole('link', { name: 'Mis pedidos' }).every((link) =>
      link.getAttribute('href') === '/orders')).toBe(true)
  })
})
