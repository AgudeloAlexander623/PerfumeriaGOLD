import { Link } from 'react-router-dom'

/** Conecta los accesos del pie a las rutas reales de cuenta, pedidos y carrito. */
export const Footer = () => {
  return (
    <footer className="bg-surface-dim border-t border-outline-variant mt-auto">
      <div className="max-w-6xl mx-auto px-8 py-12 grid grid-cols-1 md:grid-cols-3 gap-8">
        <div className="flex flex-col gap-2">
          <h2 className="font-headline text-base font-bold text-primary uppercase tracking-wide">PERFUMERÍA GOLD</h2>
          <p className="text-xs leading-[18px] text-on-surface-variant max-w-xs">
            Perfumes para explorar, elegir y comprar. Proyecto académico: no se cobra ni se envían productos reales.
          </p>
        </div>

        <div className="flex flex-col gap-2">
          <h2 className="font-headline text-base font-bold text-primary">Navegación</h2>
          <ul className="flex flex-col gap-1">
            <li><Link to="/" className="inline-block origin-left text-xs text-on-surface-variant hover:text-primary hover:scale-105 transition-[transform,color] duration-200 ease-out">Inicio</Link></li>
            <li><Link to="/#catalogo" className="inline-block origin-left text-xs text-on-surface-variant hover:text-primary hover:scale-105 transition-[transform,color] duration-200 ease-out">Catálogo</Link></li>
            <li><Link to="/orders" className="inline-block origin-left text-xs text-on-surface-variant hover:text-primary hover:scale-105 transition-[transform,color] duration-200 ease-out">Mis pedidos</Link></li>
          </ul>
        </div>

        <div className="flex flex-col gap-2">
          <h2 className="font-headline text-base font-bold text-primary">Atención al cliente</h2>
          <ul className="flex flex-col gap-1">
            <li><Link to="/account/addresses" className="inline-block origin-left text-xs text-on-surface-variant hover:text-primary hover:scale-105 transition-[transform,color] duration-200 ease-out">Mi cuenta</Link></li>
            <li><Link to="/orders" className="inline-block origin-left text-xs text-on-surface-variant hover:text-primary hover:scale-105 transition-[transform,color] duration-200 ease-out">Mis pedidos</Link></li>
            <li><Link to="/cart" className="inline-block origin-left text-xs text-on-surface-variant hover:text-primary hover:scale-105 transition-[transform,color] duration-200 ease-out">Carrito de compras</Link></li>
          </ul>
        </div>
      </div>
    </footer>
  )
}
