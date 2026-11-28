import { Check } from 'lucide-react'

const planes = [
  {
    nombre: 'Plan Gratuito',
    precio: 'L. 0',
    periodo: 'para empezar',
    detalle: 'La vitrina no tiene mensualidad. La plataforma cobra solo cuando vendes.',
    puntos: ['Tienda pública', 'Productos físicos y digitales', 'Chat con compradores', 'Enlaces de afiliado', 'Comisión del 8% por venta'],
    destacado: false,
  },
  {
    nombre: 'Plan Emprendedor',
    precio: 'L. 299',
    periodo: '/ mes',
    detalle: 'Para quien ya vende seguido y quiere aparecer primero.',
    puntos: ['Todo el plan gratuito', 'Productos destacados en inicio', 'Sello de tienda activa', 'Resumen mensual de ventas', 'Soporte prioritario'],
    destacado: true,
  },
  {
    nombre: 'Plan Pro',
    precio: 'L. 599',
    periodo: '/ mes',
    detalle: 'Para equipos que viven de su catálogo y de su red de afiliados.',
    puntos: ['Todo el plan Emprendedor', 'Varios productos destacados', 'Panel de afiliados de la tienda', 'Acompañamiento de catálogo', 'Reporte de comisiones'],
    destacado: false,
  },
]

export default function Planes() {
  return (
    <section className="mx-auto max-w-6xl px-4 py-12">
      <p className="text-xs font-bold uppercase tracking-[0.16em] text-[#F97316]">Precios claros</p>
      <h1 className="font-display text-4xl text-[#1E3A8A] sm:text-5xl">Planes y precios</h1>
      <p className="mt-3 max-w-2xl text-slate-600">
        Empiezas gratis. Si tu tienda crece, pasas a un plan de pago. En todos los planes la regla de comisión es la misma.
      </p>

      <div className="mt-8 grid gap-5 lg:grid-cols-3">
        {planes.map((plan) => (
          <article key={plan.nombre} className={`card p-6 ${plan.destacado ? 'ring-2 ring-[#F97316]' : ''}`}>
            {plan.destacado && <p className="mb-3 inline-block rounded-full bg-[#F97316] px-3 py-1 text-xs font-bold text-white">El más elegido</p>}
            <h2 className="font-display text-2xl text-[#1E3A8A]">{plan.nombre}</h2>
            <p className="mt-3">
              <span className="font-display text-4xl">{plan.precio}</span>
              <span className="text-slate-500">{plan.periodo}</span>
            </p>
            <p className="mt-3 text-sm text-slate-600">{plan.detalle}</p>
            <ul className="mt-5 space-y-2 text-sm">
              {plan.puntos.map((punto) => (
                <li key={punto} className="flex gap-2">
                  <Check size={16} className="mt-0.5 shrink-0 text-[#F97316]" />
                  {punto}
                </li>
              ))}
            </ul>
          </article>
        ))}
      </div>

      <div className="card mt-8 grid gap-4 p-6 md:grid-cols-2">
        <div>
          <h2 className="font-display text-2xl text-[#1E3A8A]">8% por cada venta</h2>
          <p className="mt-2 text-slate-600">
            EmprendeYa se queda con el 8% del total de la orden. En una venta de L. 500, la plataforma retiene L. 40. Ese es el costo de tener la vitrina, el carrito y el registro de la compra.
          </p>
        </div>
        <div>
          <h2 className="font-display text-2xl text-[#1E3A8A]">2% para afiliados</h2>
          <p className="mt-2 text-slate-600">
            Si la compra llega con un enlace de referido, quien lo compartió gana el 2% del producto recomendado. Sin enlace, esa comisión es cero y solo aplica el 8%.
          </p>
        </div>
      </div>
    </section>
  )
}
