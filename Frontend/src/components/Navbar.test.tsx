import { fireEvent, render, screen } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import { Navbar } from './Navbar'

describe('Navbar', () => {
  it('renderiza marca y navegación principal', () => {
    render(<Navbar />)
    expect(screen.getByText('PERFUMERÍA GOLD')).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'INICIO' })).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'CATÁLOGO' })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Mi cuenta' })).toBeInTheDocument()
  })

  it('envía el término de búsqueda al catálogo', () => {
    const onSearch = vi.fn()
    render(<Navbar onSearch={onSearch} />)

    fireEvent.click(screen.getByRole('button', { name: 'Buscar fragancias' }))
    fireEvent.change(screen.getByRole('searchbox', { name: 'Buscar perfume o marca' }), {
      target: { value: '  Dior  ' },
    })
    const form = screen.getByRole('searchbox').closest('form')
    expect(form).not.toBeNull()
    if (form) fireEvent.submit(form)

    expect(onSearch).toHaveBeenCalledWith('Dior')
  })
})
