import { useEffect, useState } from 'react'
import { api } from '../api'
import { lempiras } from '../format'

const pasos = [
  ['Elige un producto', 'Cualquier artículo del marketplace puede recomendarse: café, un bolso o un curso.'],
  ['Comparte tu enlace', 'El código es único. Cuando alguien compra con ese código, la venta queda ligada a ti.'],
  ['Ganas el 2%', 'De cada venta referida recibes el 2% del producto. EmprendeYa retiene el 8% de plataforma.'],
]

export default function Afiliados({ onAffiliate }) {
  const [productos, setProductos] = useState([])
  const [precio, setPrecio] = useState(185)
  const [ventas, setVentas] = useState(30)
  const [productoId, setProductoId] = useState('')
  const [nombre, setNombre] = useState('')
  const [resultado, setResultado] = useState(null)
  const [error, setError] = useState('')
  const [enviando, setEnviando] = useState(false)

  useEffect(() => {
    api('/productos')
      .then((data) => {
        setProductos(data)
        if (data[0]) setProductoId(String(data[0].id))
      })
      .catch((err) => setError(err.message))
  }, [])

  const ganancia = Number(precio) * 0.02 * Number(ventas || 0)
  const plataforma = Number(precio) * 0.08 * Number(ventas || 0)
  const neto = Number(precio) * Number(ventas || 0) - ganancia - plataforma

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
          <h2 className="font-display text-2xl text-[#1E3A8A]">Calculadora de ganancias</h2>
          <label className="mt-4 block text-sm font-bold">
            Precio del producto (L.)
            <input className="field mt-1" type="number" min="1" value={precio} onChange={(e) => setPrecio(e.target.value)} />
          </label>
          <label className="mt-3 block text-sm font-bold">
            Ventas referidas al mes
            <input className="field mt-1" type="number" min="0" value={ventas} onChange={(e) => setVentas(e.target.value)} />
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
          <button className="btn btn-coral mt-4" disabled={enviando}>{enviando ? 'Generando…' : 'Generar Link de Afiliado'}</button>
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
    </section>
  )
}
