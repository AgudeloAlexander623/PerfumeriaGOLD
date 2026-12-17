import { fireEvent, render, screen } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import { MemoryRouter } from 'react-router-dom'
import { Navbar } from './Navbar'

vi.mock('../store', () => ({
  useAuth: () => ({ user: null, status: 'anonymous', logout: vi.fn() }),
  useCart: () => ({ itemCount: 0 }),
  useFavorites: () => ({ isFavorite: () => false, toggleFavorite: vi.fn(), count: 0 }),
}))

function renderNavbar(onSearch = vi.fn()) {
  return render(
    <MemoryRouter>
      <Navbar onSearch={onSearch} />
    </MemoryRouter>,
  )
}

describe('Navbar', () => {
  it('renderiza marca y navegación principal', () => {
    renderNavbar()
    expect(screen.getByText('PERFUMERÍA GOLD')).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'INICIO' })).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'CATÁLOGO' })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Mi cuenta' })).toBeInTheDocument()
  })

  it('envía la búsqueda escrita al catálogo', () => {
    const onSearch = vi.fn()
    const { container } = renderNavbar(onSearch)
    fireEvent.click(screen.getByRole('button', { name: 'Buscar fragancias' }))
    const searchInput = screen.getByRole('searchbox')
    fireEvent.change(searchInput, { target: { value: 'alba' } })
    const form = container.querySelector('form')

    if (form) {
      fireEvent.submit(form)
    }

    expect(onSearch).toHaveBeenCalledWith('alba')
  })
})
