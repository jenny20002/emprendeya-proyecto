import { Send, X } from 'lucide-react'
import { useEffect, useState } from 'react'
import { api } from '../api'
import { useAuth } from '../context/AuthContext'

export default function ChatModal({ producto, tienda, conversacionId, onClose, onNavigate }) {
  const { usuario } = useAuth()
  const [conversacion, setConversacion] = useState(null)
  const [lista, setLista] = useState([])
  const [mensajes, setMensajes] = useState([])
  const [anteriores, setAnteriores] = useState([])
  const [papel, setPapel] = useState('comprador')
  const [duenoVinculado, setDuenoVinculado] = useState(true)
  const [mensaje, setMensaje] = useState('')
  const [error, setError] = useState('')
  const [enviando, setEnviando] = useState(false)
  const titulo = producto?.nombre || tienda?.nombre || 'Conversación'
  const subtitulo = producto?.tienda?.nombre || tienda?.nombre || conversacion?.tienda

  useEffect(() => {
    let activo = true
    setError('')
    setMensajes([])
    setConversacion(null)
    setLista([])

    async function cargar() {
      if (producto?.id) {
        const publico = await api(`/chat/${producto.id}`)
        if (activo) setAnteriores(publico.mensajes || [])
      }
      if (!usuario) return
      if (conversacionId) {
        const data = await api(`/chat/conversaciones/${conversacionId}`)
        if (!activo) return
        setConversacion(data.conversacion)
        setMensajes(data.mensajes || [])
        setPapel(data.participaComo)
        setDuenoVinculado(data.duenoVinculado)
        return
      }
      const query = producto?.id ? `productoId=${producto.id}` : `tiendaId=${tienda.id}`
      const actual = await api(`/chat/conversaciones/actual?${query}`)
      if (!activo) return
      setPapel(actual.participaComo)
      setDuenoVinculado(actual.duenoVinculado !== false)
      if (actual.participaComo === 'emprendedor') {
        setLista(actual.conversaciones || [])
        return
      }
      if (actual.conversacion) {
        const hilo = await api(`/chat/conversaciones/${actual.conversacion.id}`)
        if (!activo) return
        setConversacion(hilo.conversacion)
        setMensajes(hilo.mensajes || [])
      }
    }

    cargar().catch((err) => {
      if (activo) setError(err.message)
    })
    return () => {
      activo = false
    }
  }, [producto?.id, tienda?.id, conversacionId, usuario])

  useEffect(() => {
    if (!conversacion?.id) return undefined
    let activo = true
    const timer = setInterval(() => {
      api(`/chat/conversaciones/${conversacion.id}`)
        .then((data) => {
          if (!activo) return
          setMensajes((prev) => {
            if (data.mensajes.length === prev.length && data.mensajes.at(-1)?.id === prev.at(-1)?.id) return prev
            return data.mensajes
          })
        })
        .catch(() => {})
    }, 4000)
    return () => {
      activo = false
      clearInterval(timer)
    }
  }, [conversacion?.id])

  async function elegir(item) {
    setError('')
    const data = await api(`/chat/conversaciones/${item.id}`)
    setConversacion(data.conversacion)
    setMensajes(data.mensajes || [])
    setPapel(data.participaComo)
    setDuenoVinculado(data.duenoVinculado)
  }

  async function enviar(event) {
    event.preventDefault()
    if (!usuario) {
      setError('Inicia sesión para enviar el mensaje con tu cuenta.')
      return
    }
    if (!mensaje.trim()) {
      setError('Escribe el mensaje.')
      return
    }
    setEnviando(true)
    setError('')
    try {
      let hilo = conversacion
      if (!hilo) {
        const creada = await api('/chat/conversaciones', {
          method: 'POST',
          body: producto?.id ? { productoId: producto.id } : { tiendaId: tienda.id },
        })
        hilo = creada.conversacion
        setConversacion(hilo)
        setDuenoVinculado(creada.duenoVinculado)
      }
      const creado = await api(`/chat/conversaciones/${hilo.id}/mensajes`, {
        method: 'POST',
        body: { mensaje: mensaje.trim() },
      })
      setMensajes((prev) => (prev.some((item) => item.id === creado.id) ? prev : [...prev, creado]))
      setMensaje('')
    } catch (err) {
      setError(err.message)
    } finally {
      setEnviando(false)
    }
  }

  return (
    <div className="fixed inset-0 z-50 grid place-items-end p-0 sm:place-items-center sm:p-4">
      <button className="absolute inset-0 bg-[#0F172A]/45" aria-label="Cerrar chat" onClick={onClose} />
      <section className="relative flex h-[100dvh] max-h-[100dvh] w-full flex-col bg-white sm:card sm:h-auto sm:max-h-[85vh] sm:max-w-lg" role="dialog" aria-modal="true" aria-labelledby="chat-titulo">
        <div className="flex items-start justify-between gap-3 border-b border-slate-100 px-4 py-4 sm:px-5">
          <div className="min-w-0">
            <p className="text-xs font-bold uppercase tracking-[0.16em] text-[#F97316]">Chat directo</p>
            <h2 id="chat-titulo" className="font-display text-2xl break-words text-[#1E3A8A]">{titulo}</h2>
            <p className="text-sm text-slate-500">{subtitulo}</p>
          </div>
          <button className="grid h-10 w-10 place-items-center rounded-full bg-slate-100" onClick={onClose} aria-label="Cerrar">
            <X size={18} />
          </button>
        </div>
        <div className="flex-1 space-y-3 overflow-y-auto px-5 py-4">
          {lista.length > 0 && (
            <div className="flex flex-wrap gap-2">
              {lista.map((item) => (
                <button key={item.id} type="button" className="rounded-full bg-slate-100 px-3 py-1 text-xs font-bold text-[#1E3A8A]" onClick={() => elegir(item)}>
                  {item.comprador}
                </button>
              ))}
            </div>
          )}
          {papel === 'emprendedor' && lista.length === 0 && (
            <p className="text-sm text-slate-500">Todavía no hay compradores escribiéndote aquí.</p>
          )}
          {anteriores.length > 0 && (
            <div className="space-y-2">
              <p className="text-[11px] font-bold uppercase tracking-wide text-slate-400">Mensajes anteriores, sin cuenta</p>
              {anteriores.map((item) => (
                <Burbuja key={`antes-${item.id}`} item={item} />
              ))}
            </div>
          )}
          {mensajes.length === 0 && anteriores.length === 0 && lista.length === 0 && (
            <p className="text-sm text-slate-500">Aún no hay mensajes. Escribe el primero.</p>
          )}
          {mensajes.map((item) => (
            <Burbuja key={item.id} item={item} />
          ))}
          {usuario && !duenoVinculado && papel === 'comprador' && (
            <p className="text-xs text-slate-500">La tienda todavía no tiene una cuenta vinculada. Tu mensaje queda guardado para cuando esa persona entre.</p>
          )}
        </div>
        <form onSubmit={enviar} className="space-y-2 border-t border-slate-100 px-5 py-4">
          {usuario ? (
            <p className="text-xs font-bold uppercase tracking-wide text-slate-500">
              {usuario.nombre} · {papel === 'emprendedor' ? 'Emprendedor' : 'Comprador'}
            </p>
          ) : (
            <button
              type="button"
              className="text-sm font-bold text-[#F97316]"
              onClick={() => {
                onClose()
                onNavigate?.('cuenta')
              }}
            >
              Inicia sesión para escribir con tu cuenta
            </button>
          )}
          <div className="flex min-w-0 gap-2">
            <input className="field min-w-0" value={mensaje} onChange={(e) => setMensaje(e.target.value)} placeholder="Escribe tu mensaje" disabled={!usuario || papel === 'emprendedor' && !conversacion} />
            <button className="btn btn-brand px-4" disabled={enviando || !usuario} aria-label="Enviar mensaje">
              <Send size={16} />
            </button>
          </div>
          {error && <p className="text-sm text-red-600">{error}</p>}
        </form>
      </section>
    </div>
  )
}

function Burbuja({ item }) {
  return (
    <div className={`max-w-[85%] rounded-3xl px-4 py-3 text-sm break-words ${item.rol === 'comprador' ? 'ml-auto bg-[#F97316] text-white' : 'bg-[#1E3A8A] text-white'}`}>
      <p className="text-[11px] font-bold uppercase tracking-wide opacity-80">
        {item.remitente} · {item.rol}
      </p>
      <p className="mt-1">{item.mensaje}</p>
    </div>
  )
}
