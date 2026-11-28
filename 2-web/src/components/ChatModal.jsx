import { Send, X } from 'lucide-react'
import { useEffect, useState } from 'react'
import { api } from '../api'

export default function ChatModal({ producto, onClose }) {
  const [data, setData] = useState(null)
  const [error, setError] = useState('')
  const [remitente, setRemitente] = useState('')
  const [mensaje, setMensaje] = useState('')
  const [rol, setRol] = useState('comprador')
  const [enviando, setEnviando] = useState(false)

  useEffect(() => {
    let activo = true
    setError('')
    api(`/chat/${producto.id}`)
      .then((respuesta) => {
        if (activo) setData(respuesta)
      })
      .catch((err) => {
        if (activo) setError(err.message)
      })
    return () => {
      activo = false
    }
  }, [producto.id])

  async function enviar(event) {
    event.preventDefault()
    if (!remitente.trim() || !mensaje.trim()) {
      setError('Escribe tu nombre y el mensaje.')
      return
    }
    setEnviando(true)
    setError('')
    try {
      const creado = await api('/chat', {
        method: 'POST',
        body: {
          productoId: producto.id,
          remitente: remitente.trim(),
          rol,
          mensaje: mensaje.trim(),
        },
      })
      setData((prev) => ({
        ...(prev || { productoId: producto.id, producto: producto.nombre, tienda: producto.tienda?.nombre }),
        mensajes: [...(prev?.mensajes || []), creado],
      }))
      setMensaje('')
    } catch (err) {
      setError(err.message)
    } finally {
      setEnviando(false)
    }
  }

  return (
    <div className="fixed inset-0 z-50 grid place-items-center p-4">
      <button className="absolute inset-0 bg-[#0F172A]/45" aria-label="Cerrar chat" onClick={onClose} />
      <section className="card relative flex max-h-[85vh] w-full max-w-lg flex-col" role="dialog" aria-modal="true" aria-labelledby="chat-titulo">
        <div className="flex items-start justify-between gap-3 border-b border-slate-100 px-5 py-4">
          <div>
            <p className="text-xs font-bold uppercase tracking-[0.16em] text-[#F97316]">Chat directo</p>
            <h2 id="chat-titulo" className="font-display text-2xl text-[#1E3A8A]">{producto.nombre}</h2>
            <p className="text-sm text-slate-500">{producto.tienda?.nombre}</p>
          </div>
          <button className="grid h-10 w-10 place-items-center rounded-full bg-slate-100" onClick={onClose} aria-label="Cerrar">
            <X size={18} />
          </button>
        </div>
        <div className="flex-1 space-y-3 overflow-y-auto px-5 py-4">
          {!data && !error && <p className="text-sm text-slate-500">Cargando conversación…</p>}
          {data?.mensajes?.length === 0 && <p className="text-sm text-slate-500">Aún no hay mensajes. Escribe el primero.</p>}
          {data?.mensajes?.map((item) => (
            <div key={item.id} className={`max-w-[85%] rounded-3xl px-4 py-3 text-sm ${item.rol === 'comprador' ? 'ml-auto bg-[#F97316] text-white' : 'bg-[#1E3A8A] text-white'}`}>
              <p className="text-[11px] font-bold uppercase tracking-wide opacity-80">
                {item.remitente} · {item.rol}
              </p>
              <p className="mt-1">{item.mensaje}</p>
            </div>
          ))}
        </div>
        <form onSubmit={enviar} className="space-y-2 border-t border-slate-100 px-5 py-4">
          <div className="grid gap-2 sm:grid-cols-[1fr_auto]">
            <input className="field" value={remitente} onChange={(e) => setRemitente(e.target.value)} placeholder="Tu nombre" />
            <select className="field" value={rol} onChange={(e) => setRol(e.target.value)} aria-label="Rol">
              <option value="comprador">Comprador</option>
              <option value="emprendedor">Emprendedor</option>
            </select>
          </div>
          <div className="flex gap-2">
            <input className="field" value={mensaje} onChange={(e) => setMensaje(e.target.value)} placeholder="Escribe tu mensaje" />
            <button className="btn btn-brand px-4" disabled={enviando} aria-label="Enviar mensaje">
              <Send size={16} />
            </button>
          </div>
          {error && <p className="text-sm text-red-600">{error}</p>}
        </form>
      </section>
    </div>
  )
}
