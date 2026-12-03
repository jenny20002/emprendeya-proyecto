import { useEffect, useState } from 'react'
import { api } from '../api'
import { useAuth } from '../context/AuthContext'
import { lempiras } from '../format'

const pasos = [
  ['Elige un producto', 'Cualquier artículo del marketplace puede recomendarse: café, un bolso o un curso.'],
  ['Comparte tu enlace', 'El código es único. Cuando alguien compra con ese código, la venta queda ligada a ti.'],
  ['Ganas el 2%', 'De cada venta referida recibes el 2% del producto. EmprendeYa retiene el 8% de plataforma.'],
]

export default function Afiliados({ onAffiliate, onNavigate }) {
  const { usuario } = useAuth()
  const [productos, setProductos] = useState([])
  const [precio, setPrecio] = useState('')
  const [ventas, setVentas] = useState('')
  const [productoId, setProductoId] = useState('')
  const [nombre, setNombre] = useState('')
  const [resultado, setResultado] = useState(null)
  const [error, setError] = useState('')
  const [enviando, setEnviando] = useState(false)
  const [panel, setPanel] = useState(null)

  useEffect(() => {
    if (usuario) setNombre(usuario.nombre)
  }, [usuario])

  useEffect(() => {
    if (!usuario) return undefined
    let activo = true
    api('/afiliados/yo')
      .then((datos) => {
        if (activo) setPanel(datos)
      })
      .catch((err) => {
        if (activo) setError(err.message)
      })
    return () => {
      activo = false
    }
  }, [usuario, resultado])

  useEffect(() => {
    api('/productos')
      .then((data) => {
        setProductos(data)
        if (data[0]) setProductoId(String(data[0].id))
      })
      .catch((err) => setError(err.message))
  }, [])

  const precioNumero = Number(precio) || 0
  const ventasNumero = Number(ventas) || 0
  const ganancia = precioNumero * 0.02 * ventasNumero
  const plataforma = precioNumero * 0.08 * ventasNumero
  const neto = precioNumero * ventasNumero - ganancia - plataforma

  async function participar() {
    setError('')
    setEnviando(true)
    try {
      const datos = await api('/afiliados/registro', {
        method: 'POST',
        body: { nombre: nombre.trim() || undefined },
      })
      setPanel(datos)
    } catch (err) {
      setError(err.message)
    } finally {
      setEnviando(false)
    }
  }

  async function generar(event) {
    event.preventDefault()
    setError('')
    setResultado(null)
    if (!nombre.trim() || !productoId) {
      setError('Elige un producto y escribe tu nombre.')
      return
    }
    setEnviando(true)
    try {
      const data = await api('/afiliados/generar', {
        method: 'POST',
        body: { idProducto: Number(productoId), nombreAfiliado: nombre.trim() },
      })
      setResultado(data)
    } catch (err) {
      setError(err.message)
    } finally {
      setEnviando(false)
    }
  }

  return (
    <section className="mx-auto max-w-6xl px-4 py-12">
      <p className="text-xs font-bold uppercase tracking-[0.16em] text-[#F97316]">Proceso colaborativo</p>
      <h1 className="font-display max-w-3xl text-4xl text-[#1E3A8A] sm:text-5xl">Recomienda y gana una comisión</h1>
      <p className="mt-3 max-w-2xl text-slate-600">
        No necesitas inventario. Compartes un enlace, alguien compra, y el 2% de ese producto es tuyo. El emprendedor conserva el resto después del 8% de la plataforma.
      </p>

      <div className="mt-8 grid gap-4 md:grid-cols-3">
        {pasos.map(([titulo, texto], index) => (
          <article key={titulo} className="card p-5">
            <span className="grid h-10 w-10 place-items-center rounded-2xl bg-[#F97316] font-display text-xl text-white">{index + 1}</span>
            <h2 className="mt-4 font-display text-2xl text-[#1E3A8A]">{titulo}</h2>
            <p className="mt-2 text-sm text-slate-600">{texto}</p>
          </article>
        ))}
      </div>

      <div className="mt-8 grid gap-6 lg:grid-cols-2">
        <div className="card p-6">
          <h2 className="font-display text-2xl text-[#1E3A8A]">Simulador</h2>
          <p className="mt-2 text-sm text-slate-500">Estos números los escribes tú. No son visitas ni ventas de tu cuenta.</p>
          <label className="mt-4 block text-sm font-bold">
            Precio del producto (L.)
            <input className="field mt-1" type="number" min="0" value={precio} onChange={(e) => setPrecio(e.target.value)} placeholder="0" />
          </label>
          <label className="mt-3 block text-sm font-bold">
            Ventas que quieres imaginar
            <input className="field mt-1" type="number" min="0" value={ventas} onChange={(e) => setVentas(e.target.value)} placeholder="0" />
          </label>
          <dl className="mt-5 space-y-2 text-sm">
            <div className="flex justify-between"><dt>Tu comisión (2%)</dt><dd className="font-bold text-[#F97316]">{lempiras(ganancia)}</dd></div>
            <div className="flex justify-between"><dt>Plataforma (8%)</dt><dd className="font-bold">{lempiras(plataforma)}</dd></div>
            <div className="flex justify-between"><dt>Neto del emprendedor</dt><dd className="font-bold text-[#1E3A8A]">{lempiras(neto)}</dd></div>
          </dl>
        </div>

        <form className="card p-6" onSubmit={generar}>
          <h2 className="font-display text-2xl text-[#1E3A8A]">Generar enlace</h2>
          <label className="mt-4 block text-sm font-bold">
            Producto
            <select className="field mt-1" value={productoId} onChange={(e) => setProductoId(e.target.value)}>
              {productos.map((producto) => (
                <option key={producto.id} value={producto.id}>{producto.nombre} · {lempiras(producto.precio)}</option>
              ))}
            </select>
          </label>
          <label className="mt-3 block text-sm font-bold">
            Tu nombre
            <input className="field mt-1" value={nombre} onChange={(e) => setNombre(e.target.value)} placeholder="María López" />
          </label>
          {usuario ? (
            <button className="btn btn-coral mt-4" disabled={enviando}>{enviando ? 'Generando…' : 'Generar Link de Afiliado'}</button>
          ) : (
            <button className="btn btn-coral mt-4" type="button" onClick={() => onNavigate?.('cuenta')}>
              Inicia sesión para generar tu enlace
            </button>
          )}
          {error && <p className="mt-3 text-sm text-red-600">{error}</p>}
          {resultado && (
            <div className="mt-4 rounded-3xl bg-[#F4F7FB] p-4 text-sm">
              <p className="font-bold text-[#1E3A8A]">{resultado.codigo}</p>
              <p className="mt-1 break-all">{resultado.enlace}</p>
              <p className="mt-2">Por esta venta: afiliado {lempiras(resultado.comisiones.afiliadoMonto)} y plataforma {lempiras(resultado.comisiones.plataformaMonto)}.</p>
              <button
                type="button"
                className="mt-3 font-bold text-[#F97316]"
                onClick={() => onAffiliate(productos.find((producto) => producto.id === Number(productoId)))}
              >
                Abrir detalle del enlace
              </button>
            </div>
          )}
        </form>
      </div>

      {usuario && panel && !panel.registrado && (
        <div className="card mt-8 p-6">
          <h2 className="font-display text-3xl text-[#1E3A8A]">Únete con tu cuenta</h2>
          <p className="mt-2 max-w-2xl text-sm text-slate-600">
            Cualquier usuario registrado puede participar. Al unirte queda tu identificador, tu nombre y, cuando existan, los enlaces, productos, ventas y comisiones de esta cuenta.
          </p>
          <button className="btn btn-coral mt-4" type="button" disabled={enviando} onClick={participar}>
            {enviando ? 'Inscribiendo…' : 'Participar en el programa'}
          </button>
        </div>
      )}

      {usuario && panel?.registrado && (
        <div className="mt-8">
          <h2 className="font-display text-3xl text-[#1E3A8A]">Tu panel</h2>
          <p className="mt-2 text-sm text-slate-600">
            Afiliado #{panel.id} · {panel.nombre}. Las cifras salen de enlaces, clics y pedidos de esta cuenta.
          </p>
          <dl className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            {[
              ['Visitas', panel.visitas],
              ['Ventas atribuidas', panel.ventasAtribuidas.length],
              ['Comisiones pendientes', lempiras(panel.comisionesPendientes.monto)],
              ['Comisiones confirmadas', lempiras(panel.comisionesConfirmadas.monto)],
            ].map(([titulo, valor]) => (
              <div key={titulo} className="card p-4">
                <dt className="text-xs font-bold uppercase tracking-wide text-slate-500">{titulo}</dt>
                <dd className="mt-1 font-display text-2xl text-[#1E3A8A]">{valor}</dd>
              </div>
            ))}
          </dl>

          <div className="mt-8 grid gap-6 lg:grid-cols-2">
            <div>
              <h3 className="font-display text-2xl text-[#1E3A8A]">Enlaces generados</h3>
              {panel.enlaces.length === 0 && <p className="mt-3 text-sm text-slate-500">Todavía no generas un enlace con esta cuenta.</p>}
              <div className="mt-4 grid gap-4">
                {panel.enlaces.map((enlace) => (
                  <article key={enlace.id} className="card p-5 text-sm">
                    <p className="font-bold text-[#1E3A8A]">{enlace.producto}</p>
                    <p className="mt-1 break-all text-slate-600">{enlace.enlace}</p>
                    <p className="mt-2">{enlace.visitas} clics · {enlace.compras.length} ventas de este producto</p>
                    {enlace.compras.map((compra) => (
                      <p key={compra.ordenId} className="mt-1 text-slate-600">
                        Pedido #{compra.ordenId} · {compra.estado} · {lempiras(compra.comisionAfiliado)}
                        {compra.definitiva ? ' · confirmada' : ' · pendiente de pago'}
                      </p>
                    ))}
                  </article>
                ))}
              </div>
            </div>
            <div>
              <h3 className="font-display text-2xl text-[#1E3A8A]">Productos recomendados</h3>
              {panel.productosRecomendados.length === 0 && <p className="mt-3 text-sm text-slate-500">Cuando generes un enlace, el producto aparece aquí.</p>}
              <div className="mt-4 grid gap-4">
                {panel.productosRecomendados.map((producto) => (
                  <article key={producto.codigo} className="card p-5 text-sm">
                    <p className="font-bold text-[#1E3A8A]">{producto.nombre}</p>
                    <p className="mt-1 text-slate-600">{lempiras(producto.precio)} · {producto.visitas} clics · {producto.ventas} ventas</p>
                  </article>
                ))}
              </div>
            </div>
          </div>

          <div className="mt-8 grid gap-6 lg:grid-cols-2">
            <div>
              <h3 className="font-display text-2xl text-[#1E3A8A]">Comisiones pendientes</h3>
              <p className="mt-2 text-sm text-slate-500">
                {panel.comisionesPendientes.cantidad} comisión{panel.comisionesPendientes.cantidad === 1 ? '' : 'es'} asociada{panel.comisionesPendientes.cantidad === 1 ? '' : 's'} a pedidos que todavía no están pagados. No cuentan como definitivas.
              </p>
              <div className="mt-4 grid gap-4">
                {panel.comisionesPendientes.items.map((comision) => (
                  <article key={comision.id} className="card p-5 text-sm">
                    <p className="font-bold text-[#1E3A8A]">{comision.producto || `Pedido #${comision.ordenId}`}</p>
                    <p className="mt-1">{comision.porcentaje}% sobre {lempiras(comision.base)} · {lempiras(comision.monto)} · pendiente</p>
                  </article>
                ))}
              </div>
            </div>
            <div>
              <h3 className="font-display text-2xl text-[#1E3A8A]">Comisiones confirmadas</h3>
              {panel.comisionesConfirmadas.cantidad === 0 && (
                <p className="mt-2 text-sm text-slate-500">
                  El 2% queda confirmado solo cuando el pedido está pagado. Hoy no hay una pasarela, así que esta lista sigue vacía hasta un pago real.
                </p>
              )}
              <div className="mt-4 grid gap-4">
                {panel.comisionesConfirmadas.items.map((comision) => (
                  <article key={comision.id} className="card p-5 text-sm">
                    <p className="font-bold text-[#1E3A8A]">{comision.producto || `Pedido #${comision.ordenId}`}</p>
                    <p className="mt-1">{comision.porcentaje}% sobre {lempiras(comision.base)} · {lempiras(comision.monto)} · confirmada</p>
                  </article>
                ))}
              </div>
            </div>
          </div>
        </div>
      )}
    </section>
  )
}
