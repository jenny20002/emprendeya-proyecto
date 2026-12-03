import { MapPin, Phone } from 'lucide-react'
import { useEffect, useState } from 'react'
import { api } from '../api'
import { urlImagen } from '../format'

export default function Tiendas({ onNavigate, onChat }) {
  const [tiendas, setTiendas] = useState([])
  const [error, setError] = useState('')

  useEffect(() => {
    api('/tiendas')
      .then(setTiendas)
      .catch((err) => setError(err.message))
  }, [])

  return (
    <section className="mx-auto max-w-6xl px-4 py-12">
      <p className="text-xs font-bold uppercase tracking-[0.16em] text-[#F97316]">Directorio</p>
      <h1 className="font-display text-4xl text-[#1E3A8A] sm:text-5xl">Tiendas locales</h1>
      <p className="mt-3 max-w-2xl text-slate-600">
        Emprendimientos hondureños con vitrina en EmprendeYa. Cada ficha sale del registro real de la plataforma.
      </p>
      {error && <p className="mt-6 rounded-2xl bg-red-50 px-4 py-3 text-sm text-red-700">{error}</p>}
      <div className="mt-8 grid gap-5 md:grid-cols-2">
        {tiendas.map((tienda) => (
          <article key={tienda.id} className="card p-6">
            {tienda.logotipo ? (
              <img src={urlImagen(tienda.logotipo)} alt="" className="mb-4 h-16 w-16 rounded-2xl object-cover" />
            ) : (
              <span className="mb-4 grid h-16 w-16 place-items-center rounded-2xl bg-[#1E3A8A] font-display text-2xl text-white">
                {tienda.nombre.slice(0, 1)}
              </span>
            )}
            <p className="text-xs font-bold uppercase tracking-wide text-[#F97316]">{tienda.categoria}</p>
            <h2 className="mt-1 font-display text-3xl text-[#1E3A8A]">{tienda.nombre}</h2>
            <p className="mt-3 text-slate-600">{tienda.descripcion}</p>
            {tienda.infoComercial && <p className="mt-3 text-sm text-slate-600">{tienda.infoComercial}</p>}
            <p className="mt-4 flex items-center gap-2 text-sm font-semibold text-slate-700">
              <MapPin size={16} className="text-[#F97316]" /> {tienda.ubicacion}
            </p>
            {tienda.telefono && (
              <p className="mt-2 flex items-center gap-2 text-sm font-semibold text-slate-700">
                <Phone size={16} className="text-[#F97316]" /> {tienda.telefono}
              </p>
            )}
            <p className="mt-4 text-sm font-bold text-[#1E3A8A]">{tienda.totalProductos} productos publicados</p>
            <div className="mt-4 flex flex-wrap gap-2">
              <button className="btn btn-ghost" onClick={() => onNavigate('marketplace')}>Ver catálogo</button>
              <button className="btn btn-brand" onClick={() => onChat({ tienda: { id: tienda.id, nombre: tienda.nombre } })}>Chatear con la tienda</button>
            </div>
          </article>
        ))}
      </div>
    </section>
  )
}
