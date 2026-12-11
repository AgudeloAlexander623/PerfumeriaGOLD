import { render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import App from './App'

describe('App', () => {
  it('renderiza la home', () => {
    render(<App />)
    expect(screen.getByRole('heading', { name: /Explora, elige y compra tu/i })).toBeInTheDocument()
    expect(screen.getAllByText('PERFUMERÍA GOLD').length).toBeGreaterThan(0)
  })
})
