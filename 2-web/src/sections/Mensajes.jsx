import { useEffect, useState } from 'react'
import { api } from '../api'
import { useAuth } from '../context/AuthContext'

export default function Mensajes({ onNavigate, onChat }) {
  const { usuario } = useAuth()
  const [lista, setLista] = useState([])
  const [error, setError] = useState('')

  useEffect(() => {
    if (!usuario) return undefined
    let activo = true
    api('/chat/conversaciones')
      .then((data) => {
        if (activo) setLista(data)
      })
      .catch((err) => {
        if (activo) setError(err.message)
      })
    return () => {
      activo = false
    }
  }, [usuario])

  return (
    <section className="mx-auto max-w-6xl px-4 py-12">
      <p className="text-xs font-bold uppercase tracking-[0.16em] text-[#F97316]">Chat directo</p>
      <h1 className="font-display text-4xl text-[#1E3A8A] sm:text-5xl">Tus mensajes</h1>
      <p className="mt-3 max-w-2xl text-slate-600">
        Aquí están las conversaciones de tu cuenta, como comprador o como emprendedor. Nadie más puede abrirlas.
      </p>
      {!usuario && (
        <p className="mt-6 rounded-2xl bg-orange-50 px-4 py-3 text-sm text-slate-700">
          <button type="button" className="font-bold text-[#F97316] underline" onClick={() => onNavigate('cuenta')}>Inicia sesión</button>
          {' '}para ver tus conversaciones.
        </p>
      )}
      {error && <p className="mt-6 rounded-2xl bg-red-50 px-4 py-3 text-sm text-red-700">{error}</p>}
      {usuario && lista.length === 0 && !error && (
        <p className="mt-6 text-sm text-slate-500">Todavía no tienes conversaciones. Escríbele a una tienda desde un producto.</p>
      )}
      <div className="mt-8 grid gap-4">
        {lista.map((item) => (
          <button
            key={item.id}
            type="button"
            className="card p-5 text-left"
            onClick={() => onChat({
              conversacionId: item.id,
              tienda: { id: item.tiendaId, nombre: item.tienda },
              producto: item.productoId ? { id: item.productoId, nombre: item.producto, tienda: { nombre: item.tienda } } : undefined,
            })}
          >
            <p className="text-xs font-bold uppercase tracking-wide text-[#F97316]">
              {item.producto || item.tienda}
            </p>
            <h2 className="mt-1 font-display text-2xl text-[#1E3A8A]">
              {item.compradorId === usuario.id ? item.tienda : item.comprador}
            </h2>
            <p className="mt-2 text-sm text-slate-600">{item.ultimoMensaje || 'Sin mensajes todavía'}</p>
          </button>
        ))}
      </div>
    </section>
  )
}
