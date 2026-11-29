import { useEffect, useState } from 'react'
import { api } from '../api'
import { useAuth } from '../context/AuthContext'
import { lempiras, tipoLabel } from '../format'

const ESTADOS_DUENO = ['confirmado', 'preparando', 'enviado', 'entregado', 'cancelado']

function etiqueta(estado) {
  if (!estado) return ''
  return estado.charAt(0).toUpperCase() + estado.slice(1)
}

function Pedido({ pedido, modo, onCambio }) {
  const [error, setError] = useState('')
  const [entrega, setEntrega] = useState('')
  const [ocupado, setOcupado] = useState(false)

  async function cambiar(estado) {
    setError('')
    setOcupado(true)
    try {
      const actualizado = await api(`/ordenes/${pedido.id}/estado`, { method: 'PATCH', body: { estado } })
      onCambio(actualizado)
    } catch (err) {
      setError(err.message)
    } finally {
      setOcupado(false)
    }
  }

  async function verEntrega(itemId) {
    setError('')
    setEntrega('')
    try {
      const data = await api(`/ordenes/${pedido.id}/items/${itemId}/entrega`)
      setEntrega(data.descripcion || data.nombre)
    } catch (err) {
      setEntrega(err.message)
    }
  }

  return (
    <article className="card p-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <p className="text-xs font-bold uppercase tracking-wide text-[#F97316]">Pedido #{pedido.id}</p>
          <h2 className="font-display text-2xl text-[#1E3A8A]">
            {modo === 'recibido' ? pedido.comprador : 'Tu compra'}
          </h2>
        </div>
        <p className="rounded-full bg-orange-50 px-3 py-1 text-sm font-bold text-[#F97316]">{etiqueta(pedido.estado)}</p>
      </div>
      <ul className="mt-4 space-y-3">
        {pedido.items.map((item) => (
          <li key={item.id} className="flex flex-wrap items-center justify-between gap-2 text-sm">
            <div>
              <p className="font-bold text-[#1E3A8A]">{item.nombre}</p>
              <p className="text-slate-500">
                {item.tienda} · {tipoLabel(item.tipo)} · {item.cantidad} × {lempiras(item.precioUnitario)}
              </p>
              {modo === 'propio' && item.tipo === 'digital' && (
                <button type="button" className="mt-1 font-bold text-[#F97316]" onClick={() => verEntrega(item.id)}>
                  Ver entrega digital
                </button>
              )}
            </div>
            <p className="font-semibold">{lempiras(item.subtotal)}</p>
          </li>
        ))}
      </ul>
      <p className="mt-4 text-right font-display text-2xl text-[#1E3A8A]">Total {lempiras(pedido.total)}</p>
      {entrega && <p className="mt-3 rounded-2xl bg-slate-50 px-3 py-2 text-sm text-slate-700">{entrega}</p>}
      {error && <p className="mt-3 rounded-2xl bg-red-50 px-3 py-2 text-sm text-red-700">{error}</p>}
      {modo === 'propio' && pedido.estado !== 'cancelado' && pedido.estado !== 'entregado' && pedido.estado !== 'enviado' && (
        <button className="btn btn-ghost mt-4" type="button" disabled={ocupado} onClick={() => cambiar('cancelado')}>
          Cancelar pedido
        </button>
      )}
      {modo === 'recibido' && pedido.puedeActualizar && pedido.estado !== 'cancelado' && pedido.estado !== 'entregado' && (
        <div className="mt-4 flex flex-wrap gap-2">
          {ESTADOS_DUENO.filter((estado) => estado !== pedido.estado).map((estado) => (
            <button key={estado} className="btn btn-ghost" type="button" disabled={ocupado} onClick={() => cambiar(estado)}>
              {etiqueta(estado)}
            </button>
          ))}
        </div>
      )}
    </article>
  )
}

export default function Pedidos({ onNavigate }) {
  const { usuario } = useAuth()
  const [mios, setMios] = useState([])
  const [recibidos, setRecibidos] = useState([])
  const [error, setError] = useState('')

  useEffect(() => {
    if (!usuario) return undefined
    let activo = true
    Promise.all([api('/ordenes/mias'), api('/ordenes/recibidas')])
      .then(([compras, tienda]) => {
        if (!activo) return
        setMios(compras)
        setRecibidos(tienda)
      })
      .catch((err) => {
        if (activo) setError(err.message)
      })
    return () => {
      activo = false
    }
  }, [usuario])

  function reemplazar(lista, setLista, actualizado) {
    setLista(lista.map((item) => (item.id === actualizado.id ? actualizado : item)))
  }

  return (
    <section className="mx-auto max-w-6xl px-4 py-12">
      <p className="text-xs font-bold uppercase tracking-[0.16em] text-[#F97316]">Compras</p>
      <h1 className="font-display text-4xl text-[#1E3A8A] sm:text-5xl">Pedidos</h1>
      <p className="mt-3 max-w-2xl text-slate-600">
        Aquí ves lo que compraste y lo que recibieron tus tiendas. Sin una confirmación real de pago, el pedido queda pendiente de pago.
      </p>
      {!usuario && (
        <p className="mt-6 rounded-2xl bg-orange-50 px-4 py-3 text-sm text-slate-700">
          <button type="button" className="font-bold text-[#F97316] underline" onClick={() => onNavigate('cuenta')}>Inicia sesión</button>
          {' '}para ver tus pedidos.
        </p>
      )}
      {error && <p className="mt-6 rounded-2xl bg-red-50 px-4 py-3 text-sm text-red-700">{error}</p>}
      {usuario && (
        <div className="mt-8 grid gap-10">
          <div>
            <h2 className="font-display text-3xl text-[#1E3A8A]">Tu historial</h2>
            {mios.length === 0 && <p className="mt-3 text-sm text-slate-500">Todavía no tienes pedidos.</p>}
            <div className="mt-4 grid gap-4">
              {mios.map((pedido) => (
                <Pedido
                  key={pedido.id}
                  pedido={pedido}
                  modo="propio"
                  onCambio={(actualizado) => reemplazar(mios, setMios, actualizado)}
                />
              ))}
            </div>
          </div>
          <div>
            <h2 className="font-display text-3xl text-[#1E3A8A]">Recibidos en tus tiendas</h2>
            {recibidos.length === 0 && <p className="mt-3 text-sm text-slate-500">Todavía no llegan pedidos a tus tiendas.</p>}
            <div className="mt-4 grid gap-4">
              {recibidos.map((pedido) => (
                <Pedido
                  key={pedido.id}
                  pedido={pedido}
                  modo="recibido"
                  onCambio={(actualizado) => reemplazar(recibidos, setRecibidos, actualizado)}
                />
              ))}
            </div>
          </div>
        </div>
      )}
    </section>
  )
}
