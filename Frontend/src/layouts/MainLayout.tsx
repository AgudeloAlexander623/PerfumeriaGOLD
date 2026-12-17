import type { ReactNode } from 'react'
import { Navbar } from '../components/Navbar'
import { Footer } from '../components/Footer'

type Props = {
  children: ReactNode
  onSearch?: (query: string) => void
}

/** Conecta la búsqueda global de navegación con el contenido sin acoplar páginas al catálogo. */
export const MainLayout = ({ children, onSearch = () => undefined }: Props) => {
  return (
    <div className="bg-surface text-on-surface font-body antialiased min-h-screen flex flex-col">
      <Navbar onSearch={onSearch} />
      <main className="flex-1">{children}</main>
      <Footer />
    </div>
  )
}
