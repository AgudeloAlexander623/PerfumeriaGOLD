import type { ReactNode } from 'react'
import { Navbar } from '../components/Navbar'
import { Footer } from '../components/Footer'

type Props = {
  children: ReactNode
  onSearch?: (searchTerm: string) => void
}

export const MainLayout = ({ children, onSearch }: Props) => {
  return (
    <div className="bg-surface text-on-surface font-body antialiased min-h-screen flex flex-col">
      <Navbar onSearch={onSearch} />
      <main className="flex-1">{children}</main>
      <Footer />
    </div>
  )
}
