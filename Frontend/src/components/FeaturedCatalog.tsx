import { featuredProducts } from '../features/catalog'


export const FeaturedCatalog = () => {
  return (
    <section className="flex flex-col gap-6" id="catalogo">
      <div className="flex flex-col gap-1">
        <span className="font-label text-[11px] font-semibold text-primary uppercase tracking-widest">CATÁLOGO DESTACADO</span>
        <h2 className="font-headline text-[24px] leading-[32px] md:text-[32px] md:leading-[40px] font-bold text-on-surface">Fragancias para elegir</h2>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-6 items-stretch">
        {featuredProducts.map((p) => (
          <article key={p.name} className="h-full bg-surface-container-low border border-outline-variant rounded-lg p-4 flex flex-col justify-between gap-4">
            <div>
              <div className="w-full aspect-[4/3] bg-surface-container-high border border-outline-variant rounded-md flex items-center justify-center mb-4">
                <span className="material-symbols-outlined text-[32px] text-on-surface-variant" aria-hidden="true">spa</span>
              </div>
              <p className="font-label text-[11px] font-semibold text-primary uppercase tracking-wider mb-1">{p.brand}</p>
              <h3 className="font-headline text-base font-bold text-on-surface mb-2">{p.name}</h3>
              <div className="flex flex-wrap gap-1">
                <span className="bg-surface-container border border-outline-variant text-on-surface-variant px-2 py-1 rounded-sm text-xs">{p.gender}</span>
                <span className="bg-surface-container border border-outline-variant text-on-surface-variant px-2 py-1 rounded-sm text-xs">{p.family}</span>
              </div>
            </div>
            <footer className="pt-2 border-t border-outline-variant flex items-center justify-between gap-2">
              <span className="font-headline text-lg font-bold text-on-surface tabular-nums">{p.price}</span>
              <div className="flex items-center gap-2">
                <button type="button" aria-label="Agregar a favoritos" className="inline-flex items-center justify-center w-9 h-9 rounded bg-surface-container border border-outline-variant text-on-surface-variant hover:text-primary hover:border-primary transition-colors duration-150 ease-out">
                  <span className="material-symbols-outlined text-base" aria-hidden="true">favorite_border</span>
                </button>
                <button type="button" aria-label="Agregar al carrito" className="inline-flex items-center justify-center w-9 h-9 rounded bg-primary text-on-primary hover:bg-primary-container transition-colors duration-150 ease-out">
                  <span className="material-symbols-outlined text-base" aria-hidden="true">shopping_bag</span>
                </button>
              </div>
            </footer>
          </article>
        ))}
      </div>
    </section>
  )
}
