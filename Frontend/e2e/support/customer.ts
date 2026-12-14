import { randomUUID } from 'node:crypto'
import type { Page } from '@playwright/test'

/** Registra una cuenta única y confirma que el backend crea sesión al completar registro. */
export async function registerCustomer(page: Page): Promise<string> {
  const email = `e2e-${randomUUID()}@example.com`
  await page.goto('/register')
  await page.getByLabel('Nombre', { exact: true }).fill('E2E Customer')
  await page.getByLabel('Correo electrónico').fill(email)
  await page.getByLabel(/Contraseña \(mínimo 12 caracteres\)/).fill('Qa-Perfumes-2026!Strong')
  await page.getByLabel('Confirmar contraseña').fill('Qa-Perfumes-2026!Strong')
  await page.getByRole('button', { name: 'Crear cuenta' }).click()
  await page.waitForURL('**/')
  return email
}

/** Guarda una dirección válida y reutilizable para pruebas de checkout autenticado. */
export async function createShippingAddress(page: Page): Promise<void> {
  await page.goto('/account/addresses')
  await page.getByLabel('Nombre de quien recibe').fill('E2E Customer')
  await page.getByLabel('Teléfono').fill('3001234567')
  await page.getByLabel('Departamento').fill('Antioquia')
  await page.getByLabel('Ciudad').fill('Medellín')
  await page.getByLabel('Dirección', { exact: true }).fill('Calle E2E 123')
  await page.getByLabel('Referencias (opcional)').fill('Portería principal')
  await page.getByRole('button', { name: 'Guardar dirección' }).click()
  await page.getByText('Calle E2E 123, Medellín, Antioquia').waitFor()
}

/** Agrega la presentación de 30 ml del producto sembrado al carrito autenticado. */
export async function addSeedPresentationToCart(page: Page): Promise<void> {
  await page.goto('/')
  await page.getByRole('button', { name: 'Ver detalle de Alba Dorada' }).click()
  await page.getByRole('dialog').getByRole('button', { name: 'Agregar al carrito' }).click()
  await page.getByRole('status').filter({ hasText: 'Agregado al carrito.' }).waitFor()
  await page.getByRole('button', { name: 'Cerrar detalle' }).click()
}
