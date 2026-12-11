import { render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { Footer } from './Footer'

describe('Footer', () => {
  it('muestra marca y enlaces', () => {
    render(<Footer />)
    expect(screen.getByText('PERFUMERÍA GOLD')).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Carrito de compras' })).toBeInTheDocument()
  })
})
