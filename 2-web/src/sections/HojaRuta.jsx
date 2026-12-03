const hitos = [
  {
    cuando: 'Meses 1 y 2',
    titulo: 'Lanzamiento',
    texto: 'Salimos con el catálogo semilla en Tegucigalpa y San Pedro Sula: tienda gratis, marketplace, chat y carrito en lempiras.',
  },
  {
    cuando: 'Mes 3',
    titulo: 'Expansión',
    texto: 'Abrimos la vitrina a Copán, Intibucá y la costa norte. El programa de afiliados queda activo para que la comunidad recomiende.',
  },
  {
    cuando: 'Meses 4 a 12',
    titulo: 'Cobertura y planes',
    texto: 'Buscamos presencia nacional, dejamos listos los planes Premium de L. 299 y L. 599, y medimos ventas, reseñas y comisiones de cada tienda.',
  },
]

const fuentes = [
  ['La comisión del 8%', 'Es el ingreso de la operación: se cobra solo cuando hay una venta real.'],
  ['Planes de pago', 'L. 299 y L. 599 al mes, para tiendas que quieren destaque y reportes.'],
  ['Universidad y capital semilla', 'Programas de emprendimiento de la UNAH y fondos semilla para el arranque del equipo.'],
  ['Alianzas locales', 'Cámaras de comercio, cajas rurales y redes de emprendedores que ya confían en el territorio.'],
]

export default function HojaRuta() {
  return (
    <section className="mx-auto max-w-6xl px-4 py-12">
      <p className="text-xs font-bold uppercase tracking-[0.16em] text-[#F97316]">Mercado</p>
      <h1 className="font-display text-4xl text-[#1E3A8A] sm:text-5xl">Hoja de ruta</h1>
      <p className="mt-3 max-w-2xl text-slate-600">
        El primer año está pensado para probar la vitrina con emprendedores reales y sostenerla con una comisión pequeña, no con promesas de crecimiento vacío.
      </p>

      <ol className="mt-8 space-y-4">
        {hitos.map((hito) => (
          <li key={hito.titulo} className="card grid gap-2 p-6 md:grid-cols-[180px_1fr] md:items-center">
            <p className="font-bold text-[#F97316]">{hito.cuando}</p>
            <div>
              <h2 className="font-display text-2xl text-[#1E3A8A]">{hito.titulo}</h2>
              <p className="mt-1 text-slate-600">{hito.texto}</p>
            </div>
          </li>
        ))}
      </ol>

      <h2 className="font-display mt-12 text-3xl text-[#1E3A8A]">Fuentes de financiamiento</h2>
      <div className="mt-5 grid gap-4 md:grid-cols-2">
        {fuentes.map(([titulo, texto]) => (
          <article key={titulo} className="card p-5">
            <h3 className="font-display text-2xl text-[#1E3A8A]">{titulo}</h3>
            <p className="mt-2 text-sm text-slate-600">{texto}</p>
          </article>
        ))}
      </div>
    </section>
  )
}
