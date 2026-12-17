import { Outlet, useNavigate } from 'react-router-dom'
import { MainLayout } from './MainLayout'

/** Conserva navegación y pie de página en las pantallas de cuenta y compra. */
export function RouteLayout() {
  const navigate = useNavigate()

  const onSearch = (query: string) => {
    const search = query ? `?q=${encodeURIComponent(query)}` : ''
    navigate(`/${search}#catalogo`)
  }

  return (
    <MainLayout onSearch={onSearch}>
      <Outlet />
    </MainLayout>
  )
}
