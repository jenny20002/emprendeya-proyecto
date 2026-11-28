import { useEffect, useState } from 'react'
import { api } from '../api'
import ProductCard from '../components/ProductCard'

const filtros = [
  ['todos', 'Todos'],
  ['fisico', 'Físicos'],
  ['digital', 'Digitales'],
]

export default function Marketplace({ onAdd, onChat, onAffiliate }) {
  const [filtro, setFiltro] = useState('todos')
  const [productos, setProductos] = useState([])
  const [error, setError] = useState('')
  const [cargando, setCargando] = useState(true)

  useEffect(() => {
    let activo = true
    setCargando(true)
    setError('')
    const query = filtro === 'todos' ? '' : `?tipo=${filtro}`
    api(`/productos${query}`)
      .then((data) => {
        if (activo) setProductos(data)
      })
      .catch((err) => {
        if (activo) setError(err.message)
      })
      .finally(() => {
        if (activo) setCargando(false)
      })
    return () => {
      activo = false
    }
  }, [filtro])

  return (
    <section className="mx-auto max-w-6xl px-4 py-12">
      <p className="text-xs font-bold uppercase tracking-[0.16em] text-[#F97316]">Catálogo</p>
      <h1 className="font-display text-4xl text-[#1E3A8A] sm:text-5xl">Marketplace</h1>
      <p className="mt-3 max-w-2xl text-slate-600">
        Productos de emprendedores hondureños. Filtra por físicos o digitales, revisa reseñas y habla con quien los hace.
      </p>
      <div className="mt-6 flex flex-wrap gap-2">
        {filtros.map(([id, label]) => (
          <button
            key={id}
            onClick={() => setFiltro(id)}
            className={`rounded-full px-4 py-2 text-sm font-bold ${filtro === id ? 'bg-[#F97316] text-white' : 'bg-white text-[#1E3A8A] shadow-sm'}`}
          >
            {label}
          </button>
        ))}
      </div>
      {cargando && <p className="mt-8 text-slate-500">Cargando productos…</p>}
      {error && <p className="mt-8 rounded-2xl bg-red-50 px-4 py-3 text-sm text-red-700">{error}</p>}
      <div className="mt-8 grid gap-5 md:grid-cols-2 xl:grid-cols-3">
        {productos.map((producto) => (
          <ProductCard key={producto.id} producto={producto} onAdd={onAdd} onChat={onChat} onAffiliate={onAffiliate} />
        ))}
      </div>
    </section>
  )
}
