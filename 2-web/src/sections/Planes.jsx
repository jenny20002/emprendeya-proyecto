import { Check } from 'lucide-react'
import { useEffect, useState } from 'react'
import { api } from '../api'
import { useAuth } from '../context/AuthContext'
import { lempiras } from '../format'

function etiqueta(suscripcion) {
  if (!suscripcion) return ''
  if (suscripcion.esDemostracion) return 'Demostración, no es un plan pagado'
  if (suscripcion.estado === 'pendiente_pago') return 'Pendiente de pago'
  if (suscripcion.estado === 'activa' && suscripcion.precioMensual === 0) return 'Activo'
  if (suscripcion.pagada) return 'Pagado y activo'
  return suscripcion.estado
}

export default function Planes({ onNavigate }) {
  const { usuario } = useAuth()
  const [planes, setPlanes] = useState([])
  const [cuenta, setCuenta] = useState(null)
  const [error, setError] = useState('')
  const [aviso, setAviso] = useState('')
  const [ocupado, setOcupado] = useState('')

  function cargarCuenta() {
    return api('/planes/mia').then(setCuenta)
  }

  useEffect(() => {
    let activo = true
    api('/planes')
      .then((datos) => {
        if (activo) setPlanes(datos)
      })
      .catch((err) => {
        if (activo) setError(err.message)
      })
    return () => {
      activo = false
    }
  }, [])

  useEffect(() => {
    if (!usuario) return undefined
    let activo = true
    api('/planes/mia')
      .then((datos) => {
        if (activo) setCuenta(datos)
      })
      .catch((err) => {
        if (activo) setError(err.message)
      })
    return () => {
      activo = false
    }
  }, [usuario])

  async function contratar(plan, demostracion) {
    setError('')
    setAviso('')
    if (!usuario) {
      onNavigate?.('cuenta')
      return
    }
    setOcupado(`${plan.codigo}-${demostracion ? 'demo' : 'real'}`)
    try {
      const resultado = await api('/planes', {
        method: 'POST',
        body: { plan: plan.codigo, demostracion },
      })
      await cargarCuenta()
      if (resultado.esDemostracion) {
        setAviso('Guardamos una demostración. No es un pago y no activa el plan.')
      } else if (resultado.estado === 'pendiente_pago') {
        setAviso('La solicitud quedó pendiente. El plan no se activa hasta un pago real.')
      } else {
        setAviso('El plan gratuito quedó activo en tu cuenta.')
      }
    } catch (err) {
      setError(err.message)
    } finally {
      setOcupado('')
    }
  }

  return (
    <section className="mx-auto max-w-6xl px-4 py-12">
      <p className="text-xs font-bold uppercase tracking-[0.16em] text-[#F97316]">Precios claros</p>
      <h1 className="font-display text-4xl text-[#1E3A8A] sm:text-5xl">Planes y precios</h1>
      <p className="mt-3 max-w-2xl text-slate-600">
        El plan gratuito se activa de verdad. Los dos planes Premium quedan pendientes porque no hay una pasarela: no se marcan como pagados.
      </p>
      {usuario && cuenta?.vigente && (
        <p className="mt-4 rounded-2xl bg-orange-50 px-4 py-3 text-sm text-[#1E3A8A]">
          Tu plan vigente es {cuenta.vigente.nombrePlan}
          {cuenta.vigente.precioMensual ? ` de ${lempiras(cuenta.vigente.precioMensual)}` : ''}. {etiqueta(cuenta.vigente)}.
        </p>
      )}
      {error && <p className="mt-4 rounded-2xl bg-red-50 px-4 py-3 text-sm text-red-700">{error}</p>}
      {aviso && <p className="mt-4 rounded-2xl bg-emerald-50 px-4 py-3 text-sm text-emerald-800">{aviso}</p>}

      <div className="mt-8 grid gap-5 lg:grid-cols-3">
        {planes.map((plan) => (
          <article key={plan.codigo} className={`card flex flex-col p-6 ${plan.codigo === 'premium-299' ? 'ring-2 ring-[#F97316]' : ''}`}>
            <h2 className="font-display text-2xl text-[#1E3A8A]">{plan.nombre}</h2>
            <p className="mt-3">
              <span className="font-display text-4xl">{lempiras(plan.precioMensual)}</span>
              <span className="text-slate-500">{plan.precioMensual ? ' / mes' : ''}</span>
            </p>
            <p className="mt-3 text-sm text-slate-600">{plan.descripcion}</p>
            <ul className="mt-5 space-y-2 text-sm">
              {plan.beneficios.map((punto) => (
                <li key={punto} className="flex gap-2">
                  <Check size={16} className="mt-0.5 shrink-0 text-[#F97316]" />
                  {punto}
                </li>
              ))}
            </ul>
            <div className="mt-auto space-y-2 pt-5">
              <button
                className="btn btn-coral w-full"
                type="button"
                disabled={Boolean(ocupado)}
                onClick={() => contratar(plan, false)}
              >
                {ocupado === `${plan.codigo}-real` ? 'Guardando…' : plan.requierePago ? 'Dejar solicitud pendiente' : 'Activar plan gratuito'}
              </button>
              {plan.requierePago && (
                <button
                  className="btn btn-ghost w-full"
                  type="button"
                  disabled={Boolean(ocupado)}
                  onClick={() => contratar(plan, true)}
                >
                  Guardar una demostración
                </button>
              )}
            </div>
          </article>
        ))}
      </div>

      {usuario && cuenta?.historial?.length > 0 && (
        <div className="mt-8">
          <h2 className="font-display text-2xl text-[#1E3A8A]">Historial de tu cuenta</h2>
          <div className="mt-4 grid gap-3">
            {cuenta.historial.map((cambio) => (
              <article key={cambio.id} className="card p-4 text-sm">
                <p className="font-bold text-[#1E3A8A]">{cambio.nombrePlan} · {etiqueta({ ...cambio, esDemostracion: cambio.estado === 'demostracion', precioMensual: 0 })}</p>
                <p className="mt-1 text-slate-600">{cambio.nota}</p>
              </article>
            ))}
          </div>
        </div>
      )}

      <div className="card mt-8 grid gap-4 p-6 md:grid-cols-2">
        <div>
          <h2 className="font-display text-2xl text-[#1E3A8A]">8% por cada venta</h2>
          <p className="mt-2 text-slate-600">
            EmprendeYa se queda con el 8% del total de la orden. Ese costo no cambia con el plan.
          </p>
        </div>
        <div>
          <h2 className="font-display text-2xl text-[#1E3A8A]">2% para afiliados</h2>
          <p className="mt-2 text-slate-600">
            Si la compra llega con un enlace de referido, quien lo compartió gana el 2% del producto recomendado.
          </p>
        </div>
      </div>
    </section>
  )
}
