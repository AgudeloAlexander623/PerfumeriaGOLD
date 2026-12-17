import { useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { MainLayout } from '../layouts/MainLayout'
import { Hero } from '../components/Hero'
import { HowItWorks } from '../components/HowItWorks'
import { FeaturedCatalog } from '../components/FeaturedCatalog'
import type { CatalogFilters } from '../types/catalog'

const benefits = [
  { icon: 'water_drop', title: 'PRESENTACIONES', desc: '30, 50 y 100 ml' },
  { icon: 'shopping_bag', title: 'CARRITO PROPIO', desc: 'Uno por cada usuario' },
  { icon: 'verified', title: 'COMPRA SIMULADA', desc: 'Sin cobros reales' },
  { icon: 'receipt_long', title: 'HISTORIAL', desc: 'Todos tus pedidos' },
]

/** Mantiene filtros y búsqueda en un único estado para compartirlos con la navegación. */
export const Home = () => {
  const [searchParams] = useSearchParams()
  const [filters, setFilters] = useState<CatalogFilters>(() => ({
    page: 1,
    pageSize: 15,
    sort: 'relevance',
    q: searchParams.get('q') || undefined,
  }))

  const updateSearch = (query: string) => {
    setFilters((current) => ({ ...current, q: query || undefined, page: 1 }))
  }

  const updateFilters = (updates: Partial<CatalogFilters>) => {
    setFilters((current) => ({ ...current, ...updates, page: updates.page ?? 1 }))
  }

  return (
    <MainLayout onSearch={updateSearch}>
      <Hero />

      <div className="max-w-6xl mx-auto px-8 py-12 flex flex-col gap-16">
        <section aria-label="Beneficios principales" className="bg-surface-container-low border border-outline-variant rounded-lg p-6">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6 lg:divide-x lg:divide-outline-variant">
            {benefits.map((b, i) => (
              <div key={b.title} className={`flex items-center gap-4 ${i > 0 ? 'lg:pl-6' : ''} lg:pr-2`}>
                <div className="w-9 h-9 rounded-full border border-primary flex items-center justify-center shrink-0 text-primary">
                  <span className="material-symbols-outlined text-base" aria-hidden="true">{b.icon}</span>
                </div>
                <div>
                  <h2 className="font-label text-xs font-semibold text-on-surface uppercase tracking-wider">{b.title}</h2>
                  <p className="text-xs leading-[18px] text-on-surface-variant">{b.desc}</p>
                </div>
              </div>
            ))}
          </div>
        </section>

        <HowItWorks />
        <FeaturedCatalog filters={filters} onFilterChange={updateFilters} />

        <section className="bg-surface-container-low border border-outline-variant rounded-lg py-12 px-8 text-center flex flex-col items-center gap-1">
          <span className="font-label text-[11px] font-semibold text-primary uppercase tracking-widest">VENTAS AL POR MAYOR</span>
          <h2 className="font-headline text-[24px] leading-[32px] md:text-[32px] md:leading-[40px] font-bold text-on-surface">Próximamente</h2>
        </section>
      </div>
    </MainLayout>
  )
}
