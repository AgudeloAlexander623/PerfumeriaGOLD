import { beforeEach, describe, expect, it } from 'vitest'
import { checkoutIdempotencyKey, clearCheckoutAttempt } from './checkoutAttempt'

describe('checkoutIdempotencyKey', () => {
  beforeEach(() => {
    sessionStorage.clear()
  })

  it('reuses the attempt key for an unchanged order and rotates it when contents change', () => {
    const first = checkoutIdempotencyKey('address-a:product-a:1')

    expect(checkoutIdempotencyKey('address-a:product-a:1')).toBe(first)
    expect(checkoutIdempotencyKey('address-a:product-a:2')).not.toBe(first)
    expect(checkoutIdempotencyKey('address-a:product-a:2')).toBe(
      JSON.parse(sessionStorage.getItem('pg_checkout_attempt') ?? '{}').key,
    )
  })

  it('removes a confirmed attempt so the next checkout gets a fresh key', () => {
    const confirmedKey = checkoutIdempotencyKey('address-a:product-a:1')
    clearCheckoutAttempt()

    expect(checkoutIdempotencyKey('address-a:product-a:1')).not.toBe(confirmedKey)
  })
})
