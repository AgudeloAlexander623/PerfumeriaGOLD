import { render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { Navbar } from './Navbar'

describe('Navbar', () => {
  it('renderiza marca y navegación principal', () => {
    render(<Navbar />)
    expect(screen.getByText('PERFUMERÍA GOLD')).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'INICIO' })).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'CATÁLOGO' })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Mi cuenta' })).toBeInTheDocument()
  })
})
