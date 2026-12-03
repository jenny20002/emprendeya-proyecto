import { useEffect, useState } from 'react'
import { api } from '../api'
import { useAuth } from '../context/AuthContext'
import { fecha } from '../format'
import Stars from './Stars'

export default function Resenas({ productoId, onNavigate, onPublicada }) {
  const { usuario } = useAuth()
  const [datos, setDatos] = useState(null)
  const [calificacion, setCalificacion] = useState(5)
  const [comentario, setComentario] = useState('')
  const [error, setError] = useState('')
  const [enviando, setEnviando] = useState(false)

  function cargar() {
    return api(`/productos/${productoId}/resenas`).then(setDatos).catch((err) => setError(err.message))
  }

  useEffect(() => {
    let activo = true
    api(`/productos/${productoId}/resenas`)
      .then((data) => {
        if (activo) setDatos(data)
      })
      .catch((err) => {
        if (activo) setError(err.message)
      })
    return () => {
      activo = false
    }
  }, [productoId, usuario])

  async function publicar(event) {
    event.preventDefault()
    setError('')
    setEnviando(true)
    try {
      const creada = await api(`/productos/${productoId}/resenas`, {
        method: 'POST',
        body: { calificacion, comentario, ordenId: datos?.ordenId },
      })
      setComentario('')
      onPublicada?.(creada)
      await cargar()
    } catch (err) {
      setError(err.message)
    } finally {
      setEnviando(false)
    }
  }

  return (
    <div className="mt-3 space-y-3 border-t border-slate-100 pt-3">
      {datos?.resenas?.length === 0 && <p className="text-sm text-slate-500">Todavía no hay comentarios de compradores.</p>}
      {datos?.resenas?.map((resena) => (
        <article key={resena.id}>
          <div className="flex items-center gap-2">
            <Stars value={resena.calificacion} />
            <p className="text-sm font-bold text-[#1E3A8A]">{resena.autor}</p>
          </div>
          <p className="mt-1 text-sm text-slate-600">{resena.comentario}</p>
          <p className="mt-1 text-xs text-slate-400">{fecha(resena.createdAt)}</p>
        </article>
      ))}
      {usuario && datos?.puedeResenar && (
        <form onSubmit={publicar} className="space-y-2">
          <div className="flex gap-1">
            {[1, 2, 3, 4, 5].map((valor) => (
              <button
                key={valor}
                type="button"
                className={`h-8 w-8 rounded-full text-sm font-bold ${calificacion === valor ? 'bg-[#F97316] text-white' : 'bg-slate-100 text-[#1E3A8A]'}`}
                onClick={() => setCalificacion(valor)}
                aria-label={`${valor} estrellas`}
              >
                {valor}
              </button>
            ))}
          </div>
          <textarea className="field min-h-20" value={comentario} onChange={(e) => setComentario(e.target.value)} placeholder="Cuéntanos cómo te fue con este producto" required />
          <button className="btn btn-coral w-full" disabled={enviando}>{enviando ? 'Publicando…' : 'Publicar reseña'}</button>
        </form>
      )}
      {usuario && datos && !datos.puedeResenar && (
        <p className="text-sm text-slate-500">
          Una reseña pide una compra confirmada o pagada de este producto que todavía no hayas calificado.
        </p>
      )}
      {!usuario && (
        <button type="button" className="text-sm font-bold text-[#F97316]" onClick={() => onNavigate?.('cuenta')}>
          Inicia sesión para reseñar una compra confirmada
        </button>
      )}
      {error && <p className="text-sm text-red-600">{error}</p>}
    </div>
  )
}
