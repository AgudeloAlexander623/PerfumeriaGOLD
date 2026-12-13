import { render, screen } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import App from './App'

vi.mock('./features/catalog', () => ({
  listProducts: vi.fn().mockResolvedValue({
    data: [],
    pagination: { page: 1, pageSize: 6, total: 0, totalPages: 0 },
  }),
}))

describe('App', () => {
  it('renderiza la home', async () => {
    render(<App />)
    expect(screen.getByRole('heading', { name: /Explora, elige y compra tu/i })).toBeInTheDocument()
    expect(screen.getAllByText('PERFUMERÍA GOLD').length).toBeGreaterThan(0)
    expect(await screen.findByText('No hay fragancias disponibles.')).toBeInTheDocument()
  })
})
