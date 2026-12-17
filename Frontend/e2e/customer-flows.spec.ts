import { randomUUID } from 'node:crypto'
import { expect, test } from '@playwright/test'
import { addSeedPresentationToCart, createShippingAddress, registerCustomer } from './support/customer'
import { setSeededPresentationStock } from './support/database'

/** Verifica los flujos de cliente completos usando APIs y PostgreSQL del Compose E2E. */
test.describe('customer journeys against the real stack', () => {
  /** Recorre búsqueda, carrito invitado, registro, fusión, checkout e historial real. */
  test('searches, merges a guest cart, checks out and finds the persisted order', async ({ page }) => {
    await page.goto('/')
    await page.getByRole('button', { name: 'Buscar fragancias' }).click()
    await page.getByRole('searchbox', { name: 'Buscar fragancia por nombre' }).fill('Alba Dorada')
    await page.getByRole('searchbox', { name: 'Buscar fragancia por nombre' }).press('Enter')
    await page.getByRole('button', { name: 'Ver detalle de Alba Dorada' }).waitFor()
    // Prueba familias incompatibles y compatibles para confirmar que el filtro llega al catálogo.
    const categoryFilter = page.getByLabel('Familia olfativa')
    await categoryFilter.selectOption({ label: 'Amaderada' })
    await expect(page.getByRole('status')).toContainText(
      'No encontramos fragancias con esos filtros.',
    )
    await categoryFilter.selectOption({ label: 'Citrica' })
    await page.getByRole('button', { name: 'Ver detalle de Alba Dorada' }).waitFor()

    await page.getByRole('button', { name: 'Ver detalle de Alba Dorada' }).click()
    await page.getByRole('dialog').getByRole('button', { name: 'Agregar al carrito' }).click()
    await page.getByRole('status').filter({ hasText: 'Agregado al carrito.' }).waitFor()
    await page.getByRole('button', { name: 'Cerrar detalle' }).click()
    await page.getByRole('link', { name: 'CREAR CUENTA' }).click()

    await page.getByLabel('Nombre', { exact: true }).fill('E2E Customer')
    await page.getByLabel('Correo electrónico').fill(`e2e-${randomUUID()}@example.com`)
    await page.getByLabel(/Contraseña \(mínimo 12 caracteres\)/).fill('Qa-Perfumes-2026!Strong')
    await page.getByLabel('Confirmar contraseña').fill('Qa-Perfumes-2026!Strong')
    await page.getByRole('button', { name: 'Crear cuenta' }).click()
    await page.waitForURL('**/')

    await page.goto('/cart')
    await expect(page.getByText('Alba Dorada')).toBeVisible()
    await expect(page.getByRole('link', { name: 'Continuar al checkout' })).toBeVisible()
    await createShippingAddress(page)

    await page.goto('/checkout')
    await page.getByRole('button', { name: 'Confirmar compra simulada' }).click()
    await page.waitForURL('**/orders/*')
    await expect(page.getByRole('heading', { name: 'Pagado (simulado)' })).toBeVisible()
    await expect(page.getByText('Alba Dorada')).toBeVisible()

    // El detalle añade «Pedido» al número; la tabla del historial muestra solo el identificador.
    const orderNumber = (await page.getByText(/Pedido PPD-/).textContent())?.replace(/^Pedido\s+/, '')
    await page.goto('/orders')
    await expect(page.getByRole('heading', { name: 'Mis pedidos' })).toBeVisible()
    await expect(page.getByText(orderNumber ?? '')).toBeVisible()
  })

  /** Comprueba que rutas privadas e identificadores inválidos no autorizan una sesión. */
  test('blocks private routes and rejects an invalid bearer token', async ({ page }) => {
    await page.goto('/account/addresses')
    await expect(page).toHaveURL(/\/login$/)
    await expect(page.getByRole('heading', { name: 'Iniciar sesión' })).toBeVisible()

    const response = await page.request.get(
      `${process.env.VITE_API_URL ?? 'http://localhost:3000'}/api/v1/users/me`,
      { headers: { Authorization: 'Bearer invalid.e2e.token' } },
    )
    expect(response.status()).toBe(401)
  })

  /** Confirma que la interfaz muestra un error recuperable ante una falla de red real. */
  test('shows a recoverable catalog error when the API connection fails', async ({ page }) => {
    await page.route('**/api/v1/products**', (route) => route.abort('failed'))
    await page.goto('/')

    await expect(page.getByRole('alert').filter({
      hasText: 'No se pudo conectar con el Gateway',
    })).toBeVisible()
  })

  /** Cambia stock después de cargar checkout para simular carrera con inventario agotado. */
  test('rejects checkout when stock disappears after the cart was loaded', async ({ page }) => {
    await registerCustomer(page)
    await addSeedPresentationToCart(page)
    await createShippingAddress(page)
    await page.goto('/checkout')
    await expect(page.getByRole('button', { name: 'Confirmar compra simulada' })).toBeEnabled()

    try {
      setSeededPresentationStock(0)
      await page.getByRole('button', { name: 'Confirmar compra simulada' }).click()
      await expect(page.getByRole('alert')).toContainText('stock suficiente')
    } finally {
      setSeededPresentationStock(10)
    }
  })
})
