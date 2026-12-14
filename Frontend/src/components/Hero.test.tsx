import { render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { Hero } from './Hero'

describe('Hero', () => {
  it('muestra el mensaje principal y acciones', () => {
    render(<Hero />)
    expect(screen.getByText(/Explora, elige y compra tu/i)).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'VER CATÁLOGO' })).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'CREAR CUENTA' })).toHaveAttribute('href', '/register')
  })
})
