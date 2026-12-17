import { apiRequest } from '../../services/http'
import type { Address, AddressInput } from '../../types/customer'

/** Lista las direcciones pertenecientes exclusivamente a la sesión actual. */
export function fetchAddresses(): Promise<Address[]> {
  return apiRequest('/api/v1/addresses', { auth: 'required' })
}

/** Crea una dirección de envío sin aceptar datos de propiedad del usuario. */
export function createAddress(input: AddressInput): Promise<Address> {
  return apiRequest('/api/v1/addresses', {
    method: 'POST',
    auth: 'required',
    body: JSON.stringify(input),
  })
}

/** Actualiza una dirección propia usando el contrato completo del backend. */
export function updateAddress(
  addressId: string,
  input: AddressInput,
): Promise<Address> {
  return apiRequest(`/api/v1/addresses/${encodeURIComponent(addressId)}`, {
    method: 'PATCH',
    auth: 'required',
    body: JSON.stringify(input),
  })
}

/** Elimina una dirección propia; los snapshots históricos no se modifican. */
export function deleteAddress(addressId: string): Promise<void> {
  return apiRequest(`/api/v1/addresses/${encodeURIComponent(addressId)}`, {
    method: 'DELETE',
    auth: 'required',
  })
}
