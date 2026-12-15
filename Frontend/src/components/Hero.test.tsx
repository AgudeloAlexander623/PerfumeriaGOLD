import { render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { MemoryRouter } from 'react-router-dom'
import { Hero } from './Hero'

describe('Hero', () => {
  it('muestra el mensaje principal y acciones', () => {
    render(
      <MemoryRouter>
        <Hero />
      </MemoryRouter>,
    )
    expect(screen.getByText(/Explora, elige y compra tu/i)).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'VER CATALOGUITO' })).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'CREAR CUENTA' })).toHaveAttribute('href', '/register')
  })
})
