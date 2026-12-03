import { Minus, Plus, Trash2, X } from 'lucide-react'
import { useEffect, useState } from 'react'
import { api } from '../api'
import { useAuth } from '../context/AuthContext'
import { useCart } from '../context/CartContext'
import { lempiras, tipoLabel, urlImagen } from '../format'

export default function CartDrawer({ onNavigate }) {
  const cart = useCart()
  const { usuario } = useAuth()
  const [enviando, setEnviando] = useState(false)
  const [error, setError] = useState('')
  const [orden, setOrden] = useState(null)

  useEffect(() => {
    if (usuario && !cart.comprador) cart.setComprador(usuario.nombre)
  }, [usuario, cart])

  if (!cart.open) return null

  async function comprar(event) {
    event.preventDefault()
    setError('')
    setOrden(null)
    if (!cart.comprador.trim()) {
      setError('Escribe el nombre de quien compra.')
      return
    }
    setEnviando(true)
    try {
      const resultado = await api('/ordenes', {
        method: 'POST',
        body: {
          comprador: cart.comprador.trim(),
          codigoAfiliado: cart.codigoAfiliado.trim() || undefined,
          items: cart.items.map((item) => ({
            productoId: item.productoId,
            cantidad: item.cantidad,
          })),
        },
      })
      setOrden(resultado)
      cart.vaciar()
    } catch (err) {
      setError(err.message)
    } finally {
      setEnviando(false)
    }
  }

  return (
    <div className="fixed inset-0 z-50">
      <button className="absolute inset-0 bg-[#0F172A]/45" aria-label="Cerrar carrito" onClick={() => cart.setOpen(false)} />
      <aside className="absolute inset-y-0 right-0 flex w-full max-w-md flex-col bg-white shadow-2xl">
        <div className="flex items-center justify-between border-b border-slate-100 px-5 py-4">
          <div>
            <p className="text-xs font-bold uppercase tracking-[0.16em] text-[#F97316]">Tu compra</p>
            <h2 className="font-display text-2xl text-[#1E3A8A]">Carrito</h2>
          </div>
          <button className="grid h-10 w-10 place-items-center rounded-full bg-slate-100" onClick={() => cart.setOpen(false)} aria-label="Cerrar">
            <X size={18} />
          </button>
        </div>

        <div className="flex-1 space-y-3 overflow-y-auto px-5 py-4">
          {cart.items.length === 0 && !orden && (
            <p className="rounded-3xl bg-slate-50 p-6 text-sm text-slate-600">
              El carrito está vacío. Agrega un producto desde el marketplace.
            </p>
          )}
          {cart.items.map((item) => (
            <div key={item.productoId} className="flex gap-3 rounded-3xl border border-slate-100 p-3">
              <img src={urlImagen(item.imagen)} alt="" className="h-20 w-20 rounded-2xl object-cover" />
              <div className="min-w-0 flex-1">
                <p className="truncate font-bold text-[#1E3A8A]">{item.nombre}</p>
                <p className="text-xs text-slate-500">{item.tienda}</p>
                <p className="mt-1 font-semibold">
                  {lempiras(item.precio)}
                  {item.tipo ? ` · ${tipoLabel(item.tipo)}` : ''}
                </p>
                <p className="text-xs text-slate-500">Subtotal {lempiras(item.precio * item.cantidad)}</p>
                <div className="mt-2 flex items-center gap-2">
                  <button className="grid h-8 w-8 place-items-center rounded-full bg-slate-100" onClick={() => cart.setCantidad(item.productoId, item.cantidad - 1)} aria-label="Restar">
                    <Minus size={14} />
                  </button>
                  <span className="w-6 text-center font-bold">{item.cantidad}</span>
                  <button className="grid h-8 w-8 place-items-center rounded-full bg-[#1E3A8A] text-white" onClick={() => cart.setCantidad(item.productoId, item.cantidad + 1)} aria-label="Sumar">
                    <Plus size={14} />
                  </button>
                  <button className="ml-auto text-slate-400 hover:text-red-500" onClick={() => cart.quitar(item.productoId)} aria-label="Quitar">
                    <Trash2 size={16} />
                  </button>
                </div>
              </div>
            </div>
          ))}
          {orden && (
            <div className="rounded-3xl bg-emerald-50 p-4 text-sm text-emerald-900">
              <p className="font-bold">Compra registrada · pedido #{orden.id}</p>
              <p className="mt-1">Total {lempiras(orden.total)}. Estado: pendiente de pago.</p>
              <p className="mt-1">No hay una pasarela configurada, así que el pedido no queda marcado como pagado.</p>
              {orden.vinoPorAfiliado && (
                <p className="mt-1">
                  Quedó atribuida a {orden.nombreAfiliado}. La comisión del 2% está pendiente y se confirma solo si el pedido se paga.
                </p>
              )}
              {orden.avisoAfiliado && <p className="mt-1">{orden.avisoAfiliado}</p>}
            </div>
          )}
        </div>

        <form onSubmit={comprar} className="space-y-3 border-t border-slate-100 px-5 py-4">
          <label className="block text-sm font-bold text-slate-700">
            Nombre del comprador
            <input className="field mt-1" value={cart.comprador} onChange={(e) => cart.setComprador(e.target.value)} placeholder="Ej. Carlos Mejía" />
          </label>
          <label className="block text-sm font-bold text-slate-700">
            Código de afiliado
            <input className="field mt-1 uppercase" value={cart.codigoAfiliado} onChange={(e) => cart.setCodigoAfiliado(e.target.value.toUpperCase())} placeholder="EY… si llegaste por un enlace" />
          </label>
          <div className="flex items-end justify-between">
            <span className="text-sm font-semibold text-slate-500">Subtotal</span>
            <span className="font-semibold text-[#1E3A8A]">{lempiras(cart.subtotal)}</span>
          </div>
          <div className="flex items-end justify-between">
            <span className="text-sm font-semibold text-slate-500">Total</span>
            <span className="font-display text-3xl text-[#1E3A8A]">{lempiras(cart.subtotal)}</span>
          </div>
          {error && <p className="rounded-2xl bg-red-50 px-3 py-2 text-sm text-red-700">{error}</p>}
          {usuario ? (
            <button className="btn btn-coral w-full" disabled={enviando || cart.items.length === 0}>
              {enviando ? 'Procesando…' : 'Finalizar compra'}
            </button>
          ) : (
            <button
              className="btn btn-coral w-full"
              type="button"
              onClick={() => {
                cart.setOpen(false)
                onNavigate?.('cuenta')
              }}
            >
              Inicia sesión para comprar
            </button>
          )}
        </form>
      </aside>
    </div>
  )
}
