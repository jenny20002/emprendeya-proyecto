import { Copy, X } from 'lucide-react'
import { useEffect, useState } from 'react'
import { api } from '../api'
import { useAuth } from '../context/AuthContext'
import { lempiras } from '../format'

export default function AffiliateModal({ producto, onClose, onNavigate }) {
  const { usuario } = useAuth()
  const [nombre, setNombre] = useState('')
  useEffect(() => {
    if (usuario) setNombre(usuario.nombre)
  }, [usuario])
  const [resultado, setResultado] = useState(null)
  const [error, setError] = useState('')
  const [enviando, setEnviando] = useState(false)
  const [copiado, setCopiado] = useState(false)

  async function generar(event) {
    event.preventDefault()
    if (!nombre.trim()) {
      setError('Escribe el nombre del afiliado.')
      return
    }
    setEnviando(true)
    setError('')
    try {
      const data = await api('/afiliados/generar', {
        method: 'POST',
        body: { idProducto: producto.id, nombreAfiliado: nombre.trim() },
      })
      setResultado(data)
    } catch (err) {
      setError(err.message)
    } finally {
      setEnviando(false)
    }
  }

  async function copiar() {
    try {
      await navigator.clipboard.writeText(resultado.enlace)
      setCopiado(true)
    } catch {
      setError('No se pudo copiar. Selecciona el enlace y cópialo a mano.')
    }
  }

  return (
    <div className="fixed inset-0 z-50 grid place-items-center p-4">
      <button className="absolute inset-0 bg-[#0F172A]/45" aria-label="Cerrar" onClick={onClose} />
      <section className="card relative max-h-[90vh] w-full max-w-md overflow-y-auto p-5" role="dialog" aria-modal="true">
        <button className="absolute right-4 top-4 grid h-10 w-10 place-items-center rounded-full bg-slate-100" onClick={onClose} aria-label="Cerrar">
          <X size={18} />
        </button>
        <p className="text-xs font-bold uppercase tracking-[0.16em] text-[#F97316]">Programa de afiliados</p>
        <h2 className="mt-1 pr-10 font-display text-2xl text-[#1E3A8A]">Generar Link de Afiliado</h2>
        <p className="mt-2 text-sm text-slate-600">{producto.nombre} · {lempiras(producto.precio)}</p>
        {usuario ? (
          <form onSubmit={generar} className="mt-4 space-y-3">
            <input className="field" value={nombre} onChange={(e) => setNombre(e.target.value)} placeholder="Nombre del afiliado" />
            <button className="btn btn-coral w-full" disabled={enviando}>
              {enviando ? 'Generando…' : 'Generar enlace'}
            </button>
          </form>
        ) : (
          <button
            className="btn btn-coral mt-4 w-full"
            type="button"
            onClick={() => {
              onClose()
              onNavigate?.('cuenta')
            }}
          >
            Inicia sesión para generar tu enlace
          </button>
        )}
        {error && <p className="mt-3 text-sm text-red-600">{error}</p>}
        {resultado && (
          <div className="mt-4 rounded-3xl bg-[#F4F7FB] p-4 text-sm">
            <p className="font-bold text-[#1E3A8A]">{resultado.codigo}</p>
            <p className="mt-1 break-all text-slate-600">{resultado.enlace}</p>
            <p className="mt-3">
              Afiliado {lempiras(resultado.comisiones.afiliadoMonto)} (2%) · Plataforma {lempiras(resultado.comisiones.plataformaMonto)} (8%)
            </p>
            <button className="btn btn-brand mt-3" type="button" onClick={copiar}>
              <Copy size={15} />
              {copiado ? 'Enlace copiado' : 'Copiar enlace'}
            </button>
          </div>
        )}
      </section>
    </div>
  )
}
