const steps = [
  { num: '1', title: 'Regístrate', desc: 'Crea tu cuenta e inicia sesión' },
  { num: '2', title: 'Explora', desc: 'Filtra por marca, género y familia' },
  { num: '3', title: 'Arma tu carrito', desc: 'Elige 30, 50 o 100 ml' },
  { num: '4', title: 'Simula tu compra', desc: 'Guarda tu dirección y confirma' },
]

export const HowItWorks = () => {
  return (
    <section className="flex flex-col gap-8">
      <div className="text-center flex flex-col items-center gap-1">
        <span className="font-label text-[11px] font-semibold text-primary uppercase tracking-widest">CÓMO FUNCIONA</span>
        <h2 className="font-headline text-[24px] leading-[32px] md:text-[32px] md:leading-[40px] font-bold text-on-surface">Comprar en cuatro pasos</h2>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
        {steps.map((item) => (
          <div key={item.num} className="flex flex-col gap-2">
            <span className="w-9 h-9 rounded-full bg-primary text-on-primary font-headline text-base font-bold flex items-center justify-center">{item.num}</span>
            <h3 className="font-headline text-base font-bold text-on-surface">{item.title}</h3>
            <p className="text-xs leading-[18px] text-on-surface-variant">{item.desc}</p>
          </div>
        ))}
      </div>
    </section>
  )
}
