import { MessageCircle, Store, Users } from 'lucide-react'
import { useEffect, useState } from 'react'
import { api } from '../api'
import { urlImagen } from '../format'
import ProductCard from '../components/ProductCard'

const pilares = [
  {
    icon: Store,
    titulo: 'Tu vitrina',
    texto: 'Publica café, artesanía o un curso digital y queda visible para compradores de todo el país.',
  },
  {
    icon: MessageCircle,
    titulo: 'Tu comunidad',
    texto: 'El comprador habla directo con quien produce. Sin bandejas perdidas ni mensajes que nadie responde.',
  },
  {
    icon: Users,
    titulo: 'Tu red',
    texto: 'Quien recomienda un producto gana el 2%. La plataforma retiene un 8% claro por cada venta.',
  },
]

export default function Home({ onNavigate, onAdd, onChat, onAffiliate }) {
  const [productos, setProductos] = useState([])
  const [campanas, setCampanas] = useState([])
  const [error, setError] = useState('')

  useEffect(() => {
    api('/productos')
      .then(setProductos)
      .catch((err) => setError(err.message))
    api('/promociones/activas')
      .then(setCampanas)
      .catch((err) => setError(err.message))
  }, [])

  const muestra = productos.slice(0, 4)
  const portada = muestra[0]

  return (
    <div>
      <section className="mx-auto grid max-w-6xl items-center gap-10 px-4 py-12 lg:grid-cols-[1.15fr_0.85fr] lg:py-16">
        <div>
          <p className="text-sm font-extrabold uppercase tracking-[0.18em] text-[#F97316]">Marketplace hondureño</p>
          <h1 className="font-display mt-3 text-4xl leading-[1.05] text-[#1E3A8A] sm:text-6xl">
            Tu emprendimiento, tu vitrina, tu comunidad
          </h1>
          <p className="mt-5 max-w-xl text-lg text-slate-600">
            EmprendeYa le da a cada emprendedor una tienda propia, un catálogo en lempiras y una comunidad que recomienda lo que vale la pena comprar.
          </p>
          <div className="mt-7 flex flex-wrap gap-3">
            <button className="btn btn-coral" onClick={() => onNavigate('marketplace')}>Ver el marketplace</button>
            <button className="btn btn-brand" onClick={() => onNavigate('crear')}>Crear mi tienda gratis</button>
          </div>
        </div>
        <div className="relative">
          {portada ? (
            <img src={urlImagen(portada.imagen)} alt={portada.nombre} className="h-72 w-full rounded-[2rem] object-cover shadow-[0_24px_60px_-28px_rgba(30,58,138,0.7)] sm:h-[420px]" />
          ) : (
            <div className="h-72 rounded-[2rem] bg-[#1E3A8A] sm:h-[420px]" />
          )}
          <div className="card absolute -bottom-6 left-4 right-4 p-4 sm:left-auto sm:right-6 sm:w-72">
            <p className="text-xs font-bold uppercase tracking-wide text-[#F97316]">En la vitrina</p>
            <p className="font-display text-xl text-[#1E3A8A]">{portada ? portada.nombre : 'Cargando productos'}</p>
            <p className="text-sm text-slate-500">{portada?.tienda?.nombre}</p>
          </div>
        </div>
      </section>

      <section className="mx-auto mt-10 max-w-6xl px-4">
        <div className="grid overflow-hidden rounded-[2rem] bg-[#1E3A8A] text-white sm:grid-cols-3">
          <div className="border-b border-white/10 px-6 py-8 sm:border-b-0 sm:border-r">
            <p className="font-display text-4xl text-[#F97316]">+500,000</p>
            <p className="mt-2 font-semibold">Emprendedores en Honduras con algo que vender y pocos lugares donde mostrarlo.</p>
          </div>
          <div className="border-b border-white/10 px-6 py-8 sm:border-b-0 sm:border-r">
            <p className="font-display text-4xl">{productos.length || '—'}</p>
            <p className="mt-2 font-semibold">Productos ya publicados en EmprendeYa, físicos y digitales.</p>
          </div>
          <div className="px-6 py-8">
            <p className="font-display text-4xl">8% + 2%</p>
            <p className="mt-2 font-semibold">Comisión de plataforma por venta y comisión para quien recomienda.</p>
          </div>
        </div>
      </section>

      <section className="mx-auto mt-14 grid max-w-6xl gap-4 px-4 md:grid-cols-3">
        {pilares.map((pilar) => (
          <article key={pilar.titulo} className="card p-6">
            <pilar.icon className="text-[#F97316]" />
            <h2 className="mt-4 font-display text-2xl text-[#1E3A8A]">{pilar.titulo}</h2>
            <p className="mt-2 text-slate-600">{pilar.texto}</p>
          </article>
        ))}
      </section>

      <section className="mx-auto mt-14 max-w-6xl px-4">
        <div className="mb-6">
          <p className="text-xs font-bold uppercase tracking-[0.16em] text-[#F97316]">Publicidad</p>
          <h2 className="font-display text-3xl text-[#1E3A8A]">Campañas activas</h2>
          <p className="mt-2 max-w-2xl text-sm text-slate-600">
            Aquí solo aparecen promociones con el pago confirmado. El catálogo de ejemplo no se muestra como una campaña.
          </p>
        </div>
        {campanas.length === 0 && (
          <p className="rounded-3xl bg-white p-6 text-sm text-slate-600">No hay campañas pagadas activas.</p>
        )}
        <div className="grid gap-5 md:grid-cols-2 xl:grid-cols-4">
          {campanas.map(({ promocion, producto }) => (
            <ProductCard
              key={promocion.id}
              producto={producto}
              onAdd={onAdd}
              onChat={onChat}
              onAffiliate={onAffiliate}
              onNavigate={onNavigate}
            />
          ))}
        </div>
      </section>

      <section className="mx-auto mt-14 max-w-6xl px-4">
        <div className="mb-6 flex items-end justify-between gap-4">
          <div>
            <p className="text-xs font-bold uppercase tracking-[0.16em] text-[#F97316]">Catálogo</p>
            <h2 className="font-display text-3xl text-[#1E3A8A]">Productos publicados</h2>
          </div>
          <button className="btn btn-ghost" onClick={() => onNavigate('marketplace')}>Ver todos</button>
        </div>
        {error && <p className="rounded-2xl bg-red-50 px-4 py-3 text-sm text-red-700">{error}</p>}
        <div className="grid gap-5 md:grid-cols-2 xl:grid-cols-4">
          {muestra.map((producto) => (
            <ProductCard
              key={producto.id}
              producto={producto}
              onAdd={onAdd}
              onChat={onChat}
              onAffiliate={onAffiliate}
              onNavigate={onNavigate}
              onCalificacion={(id, cambios) => {
                setProductos((lista) => lista.map((item) => (item.id === id ? { ...item, ...cambios } : item)))
              }}
            />
          ))}
        </div>
      </section>
    </div>
  )
}
