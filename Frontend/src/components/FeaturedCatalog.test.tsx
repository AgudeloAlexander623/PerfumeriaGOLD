import { render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { FeaturedCatalog } from './FeaturedCatalog'

describe('FeaturedCatalog', () => {
  it('muestra productos destacados', () => {
    render(<FeaturedCatalog />)
    expect(screen.getByText('Fragancias para elegir')).toBeInTheDocument()
    expect(screen.getByText('Sauvage Elixir')).toBeInTheDocument()
    expect(screen.getByText('Coco Mademoiselle')).toBeInTheDocument()
    expect(screen.getByText('Aventus')).toBeInTheDocument()
  })
})
