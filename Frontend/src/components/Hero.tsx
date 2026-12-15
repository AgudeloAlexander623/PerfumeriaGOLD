import { Link } from 'react-router-dom'

/** Dirige los llamados principales a las secciones de catálogo y registro implementadas. */
export const Hero = () => {
  return (
    <section className="relative overflow-hidden bg-surface-container-lowest border-b border-outline-variant">
      <div className="relative z-10 max-w-4xl mx-auto px-8 py-20 text-center flex flex-col items-center gap-6">
        <span className="inline-flex items-center px-4 py-1 rounded-full border border-primary text-primary font-label text-[11px] uppercase tracking-widest bg-surface-container-low">
          TIENDA ONLINE DE PERFUMES
        </span>

        <h1 className="font-display text-[32px] leading-[40px] md:text-[48px] md:leading-[56px] font-bold tracking-[-0.5px] text-on-surface text-balance max-w-2xl">
          Explora, elige y compra tu <span className="text-primary">próxima</span> fragancia
        </h1>

        <p className="text-base leading-6 text-on-surface-variant text-pretty max-w-xl">
          Regístrate, arma tu carrito y simula tu compra en una experiencia inspirada en MercadoLibre.
        </p>

        <div className="flex flex-wrap items-center justify-center gap-4 pt-2">
          <a href="#catalogo" className="inline-flex items-center justify-center bg-primary text-on-primary hover:bg-primary-container transition-colors duration-150 ease-out px-6 py-2 rounded font-label text-[13px] font-bold uppercase tracking-wider">
            VER CATÁLOGO
          </a>
          <Link to="/register" className="inline-flex items-center justify-center bg-surface-container-low text-on-surface border border-outline-variant hover:border-primary hover:text-primary transition-colors duration-150 ease-out px-6 py-2 rounded font-label text-[13px] font-bold uppercase tracking-wider">
            CREAR CUENTA
          </Link>
        </div>
      </div>
    </section>
  )
}
