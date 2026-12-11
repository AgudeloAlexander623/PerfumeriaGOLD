import { render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { Home } from './Home'

describe('Home', () => {
  it('renderiza secciones principales', () => {
    render(<Home />)
    expect(screen.getByText('Comprar en cuatro pasos')).toBeInTheDocument()
    expect(screen.getByText('Fragancias para elegir')).toBeInTheDocument()
    expect(screen.getByText('Próximamente')).toBeInTheDocument()
  })
})
