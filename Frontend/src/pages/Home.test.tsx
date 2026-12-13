import { render, screen } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import { Home } from './Home'

vi.mock('../features/catalog', () => ({
  listProducts: vi.fn().mockResolvedValue({
    data: [],
    pagination: { page: 1, pageSize: 6, total: 0, totalPages: 0 },
  }),
}))

describe('Home', () => {
  it('renderiza secciones principales', async () => {
    render(<Home />)
    expect(screen.getByText('Comprar en cuatro pasos')).toBeInTheDocument()
    expect(screen.getByText('Fragancias para elegir')).toBeInTheDocument()
    expect(screen.getByText('Próximamente')).toBeInTheDocument()
    expect(await screen.findByText('No hay fragancias disponibles.')).toBeInTheDocument()
  })
})
