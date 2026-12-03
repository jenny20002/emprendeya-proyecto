import { useState } from 'react'
import { api } from '../api'

const preguntas = [
  ['¿Cuánto cobra EmprendeYa por vender?', 'El 8% del total de cada orden. Si la compra llega por un afiliado, esa persona gana además el 2% del producto que recomendó.'],
  ['¿La tienda tiene costo de apertura?', 'No. El plan gratuito no cobra mensualidad. Los planes Premium de L. 299 y L. 599 quedan pendientes hasta que exista un pago real.'],
  ['¿Puedo vender un curso o un archivo?', 'Sí. El marketplace separa productos físicos y digitales, y el chat sirve para ambos.'],
  ['¿El pago con tarjeta ya está activo?', 'El pedido queda pendiente de pago. No hay una pasarela configurada, así que no se marca como pagado. La pasarela entra en la hoja de ruta del primer año.'],
  ['¿Desde dónde atienden?', 'El lanzamiento mira a Tegucigalpa y San Pedro Sula, con expansión al resto del país entre el mes 3 y el mes 12.'],
]

const inicial = { nombre: '', correo: '', asunto: 'pedido', mensaje: '' }

export default function Contacto() {
  const [form, setForm] = useState(inicial)
  const [abierta, setAbierta] = useState(0)
  const [enviado, setEnviado] = useState(null)
  const [error, setError] = useState('')
  const [enviando, setEnviando] = useState(false)

  function actualizar(campo, valor) {
    setForm((prev) => ({ ...prev, [campo]: valor }))
  }

  async function enviar(event) {
    event.preventDefault()
    setEnviado(null)
    setError('')
    setEnviando(true)
    try {
      const guardado = await api('/soporte', { method: 'POST', body: form })
      setEnviado(guardado)
      setForm(inicial)
    } catch (err) {
      setError(err.message)
    } finally {
      setEnviando(false)
    }
  }

  return (
    <section className="mx-auto max-w-6xl px-4 py-12">
      <p className="text-xs font-bold uppercase tracking-[0.16em] text-[#F97316]">Estamos para ayudarte</p>
      <h1 className="font-display text-4xl text-[#1E3A8A] sm:text-5xl">Contacto y soporte</h1>
      <div className="mt-8 grid gap-6 lg:grid-cols-2">
        <form className="card space-y-3 p-6" onSubmit={enviar}>
          <h2 className="font-display text-2xl text-[#1E3A8A]">Atención al cliente</h2>
          <input className="field" placeholder="Nombre" value={form.nombre} onChange={(e) => actualizar('nombre', e.target.value)} />
          <input className="field" type="email" placeholder="Correo" value={form.correo} onChange={(e) => actualizar('correo', e.target.value)} />
          <select className="field" value={form.asunto} onChange={(e) => actualizar('asunto', e.target.value)}>
            <option value="pedido">Un pedido</option>
            <option value="tienda">Mi tienda</option>
            <option value="afiliados">Afiliados</option>
            <option value="otro">Otra consulta</option>
          </select>
          <textarea className="field min-h-32" placeholder="Cuéntanos qué necesitas" value={form.mensaje} onChange={(e) => actualizar('mensaje', e.target.value)} />
          {error && <p className="text-sm text-red-600">{error}</p>}
          {enviado && (
            <p className="rounded-2xl bg-emerald-50 px-3 py-2 text-sm text-emerald-800">
              Guardamos tu mensaje #{enviado.id}, {enviado.nombre}. El estado es {enviado.estado}.
            </p>
          )}
          <button className="btn btn-coral" disabled={enviando}>{enviando ? 'Enviando…' : 'Enviar mensaje'}</button>
        </form>

        <div>
          <h2 className="font-display text-2xl text-[#1E3A8A]">Preguntas frecuentes</h2>
          <div className="mt-4 space-y-3">
            {preguntas.map(([pregunta, respuesta], index) => (
              <article key={pregunta} className="card overflow-hidden">
                <button className="flex w-full items-center justify-between gap-3 px-4 py-4 text-left font-bold text-[#1E3A8A]" onClick={() => setAbierta(abierta === index ? -1 : index)} aria-expanded={abierta === index}>
                  {pregunta}
                  <span className="text-[#F97316]">{abierta === index ? '−' : '+'}</span>
                </button>
                {abierta === index && <p className="px-4 pb-4 text-sm text-slate-600">{respuesta}</p>}
              </article>
            ))}
          </div>
        </div>
      </div>
    </section>
  )
}
