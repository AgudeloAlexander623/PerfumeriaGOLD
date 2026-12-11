import { render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { HowItWorks } from './HowItWorks'

describe('HowItWorks', () => {
  it('muestra los pasos de compra', () => {
    render(<HowItWorks />)
    expect(screen.getByText('Comprar en cuatro pasos')).toBeInTheDocument()
    expect(screen.getByText('Regístrate')).toBeInTheDocument()
    expect(screen.getByText('Simula tu compra')).toBeInTheDocument()
  })
})
