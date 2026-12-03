import { useEffect, useState } from 'react'
import { api } from '../api'
import { useAuth } from '../context/AuthContext'
import { fecha, lempiras } from '../format'

const secciones = [
  ['reportes', 'Reportes'],
  ['usuarios', 'Usuarios'],
  ['tiendas', 'Tiendas'],
  ['productos', 'Productos'],
  ['pedidos', 'Pedidos'],
  ['resenas', 'Reseñas'],
  ['promociones', 'Destacados'],
  ['suscripciones', 'Planes'],
  ['soporte', 'Soporte'],
]

export default function Admin({ onNavigate }) {
  const { usuario } = useAuth()
  const [seccion, setSeccion] = useState('reportes')
  const [datos, setDatos] = useState(null)
  const [error, setError] = useState('')

  useEffect(() => {
    if (!usuario?.esAdmin) return undefined
    let activo = true
    setDatos(null)
    setError('')
    api(`/admin/${seccion}`)
      .then((respuesta) => {
        if (activo) setDatos(respuesta)
      })
      .catch((err) => {
        if (activo) setError(err.message)
      })
    return () => {
      activo = false
    }
  }, [usuario, seccion])

  async function cambiarPromocion(id, estado) {
    setError('')
    try {
      await api(`/admin/promociones/${id}`, { method: 'PATCH', body: { estado } })
      setDatos(await api('/admin/promociones'))
    } catch (err) {
      setError(err.message)
    }
  }

  async function atender(id, estado) {
    setError('')
    try {
      await api(`/admin/soporte/${id}`, { method: 'PATCH', body: { estado } })
      setDatos(await api('/admin/soporte'))
    } catch (err) {
      setError(err.message)
    }
  }

  if (!usuario) {
    return (
      <section className="mx-auto max-w-3xl px-4 py-12">
        <h1 className="font-display text-4xl text-[#1E3A8A]">Administración</h1>
        <p className="mt-3 text-slate-600">Entra con una cuenta que tenga permiso de administración.</p>
        <button className="btn btn-coral mt-4" type="button" onClick={() => onNavigate?.('cuenta')}>Entrar</button>
      </section>
    )
  }

  if (!usuario.esAdmin) {
    return (
      <section className="mx-auto max-w-3xl px-4 py-12">
        <h1 className="font-display text-4xl text-[#1E3A8A]">Administración</h1>
        <p className="mt-3 text-slate-600">Esta cuenta no tiene permiso. El acceso no se abre con una contraseña guardada en la página.</p>
      </section>
    )
  }

  return (
    <section className="mx-auto max-w-6xl px-4 py-12">
      <p className="text-xs font-bold uppercase tracking-[0.16em] text-[#F97316]">Solo administración</p>
      <h1 className="font-display text-4xl text-[#1E3A8A]">Panel</h1>
      <p className="mt-3 max-w-2xl text-slate-600">Las cifras salen de la base. No hay ventas, suscripciones ni campañas inventadas.</p>
      <div className="mt-6 flex flex-wrap gap-2">
        {secciones.map(([id, label]) => (
          <button
            key={id}
            type="button"
            className={`rounded-full px-4 py-2 text-sm font-bold ${seccion === id ? 'bg-[#1E3A8A] text-white' : 'bg-white text-[#1E3A8A]'}`}
            onClick={() => setSeccion(id)}
          >
            {label}
          </button>
        ))}
      </div>
      {error && <p className="mt-4 rounded-2xl bg-red-50 px-4 py-3 text-sm text-red-700">{error}</p>}
      {!datos && !error && <p className="mt-6 text-slate-500">Cargando…</p>}

      {seccion === 'reportes' && datos && (
        <dl className="mt-6 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {[
            ['Usuarios', datos.usuarios],
            ['Tiendas', datos.tiendas],
            ['Productos', datos.productos],
            ['Pedidos', datos.pedidos],
            ['Pedidos pagados', datos.pedidosPagados],
            ['Reseñas', datos.resenas],
            ['Campañas activas', datos.campanasActivas],
          ].map(([titulo, valor]) => (
            <div key={titulo} className="card p-4">
              <dt className="text-xs font-bold uppercase tracking-wide text-slate-500">{titulo}</dt>
              <dd className="mt-1 font-display text-3xl text-[#1E3A8A]">{valor}</dd>
            </div>
          ))}
        </dl>
      )}

      {seccion === 'usuarios' && Array.isArray(datos) && (
        <div className="mt-6 grid gap-3">
          {datos.map((item) => (
            <article key={item.id} className="card p-4 text-sm">
              <p className="font-bold text-[#1E3A8A]">{item.nombre}</p>
              <p className="text-slate-600">{item.correo}{item.esAdmin ? ' · administración' : ''}</p>
            </article>
          ))}
        </div>
      )}

      {seccion === 'tiendas' && Array.isArray(datos) && (
        <div className="mt-6 grid gap-3">
          {datos.map((item) => (
            <article key={item.id} className="card p-4 text-sm">
              <p className="font-bold text-[#1E3A8A]">{item.nombre}</p>
              <p className="text-slate-600">{item.ubicacion} · {item.categoria}</p>
            </article>
          ))}
        </div>
      )}

      {seccion === 'productos' && Array.isArray(datos) && (
        <div className="mt-6 grid gap-3">
          {datos.map((item) => (
            <article key={item.id} className="card p-4 text-sm">
              <p className="font-bold text-[#1E3A8A]">{item.nombre}</p>
              <p className="text-slate-600">{item.tienda?.nombre} · {lempiras(item.precio)}{item.campanaActiva ? ' · campaña activa' : ''}</p>
            </article>
          ))}
        </div>
      )}

      {seccion === 'pedidos' && Array.isArray(datos) && (
        <div className="mt-6 grid gap-3">
          {datos.length === 0 && <p className="text-sm text-slate-500">No hay pedidos.</p>}
          {datos.map((item) => (
            <article key={item.id} className="card p-4 text-sm">
              <p className="font-bold text-[#1E3A8A]">Pedido #{item.id} · {item.estado}</p>
              <p className="text-slate-600">{item.comprador} · {lempiras(item.total)} · {fecha(item.createdAt)}</p>
            </article>
          ))}
        </div>
      )}

      {seccion === 'resenas' && Array.isArray(datos) && (
        <div className="mt-6 grid gap-3">
          {datos.length === 0 && <p className="text-sm text-slate-500">No hay reseñas verificadas.</p>}
          {datos.map((item) => (
            <article key={item.id} className="card p-4 text-sm">
              <p className="font-bold text-[#1E3A8A]">{item.producto} · {item.calificacion} estrellas</p>
              <p className="text-slate-600">{item.autor}: {item.comentario}</p>
            </article>
          ))}
        </div>
      )}

      {seccion === 'promociones' && Array.isArray(datos) && (
        <div className="mt-6 grid gap-3">
          {datos.length === 0 && <p className="text-sm text-slate-500">No hay solicitudes de promoción.</p>}
          {datos.map((item) => (
            <article key={item.id} className="card p-4 text-sm">
              <p className="font-bold text-[#1E3A8A]">{item.producto} · {item.tipo}</p>
              <p className="text-slate-600">{item.emprendedor} · {item.estado} · {fecha(item.inicio)} a {fecha(item.fin)}</p>
              {item.estado !== 'cancelada' && item.estado !== 'finalizada' && item.estado !== 'activa' && (
                <button className="btn btn-ghost mt-3" type="button" onClick={() => cambiarPromocion(item.id, 'cancelada')}>
                  Cancelar solicitud
                </button>
              )}
            </article>
          ))}
        </div>
      )}

      {seccion === 'suscripciones' && Array.isArray(datos) && (
        <div className="mt-6 grid gap-3">
          {datos.length === 0 && <p className="text-sm text-slate-500">Nadie ha contratado un plan.</p>}
          {datos.map((item) => (
            <article key={item.id} className="card p-4 text-sm">
              <p className="font-bold text-[#1E3A8A]">{item.usuario} · {item.nombrePlan} {item.precioMensual ? lempiras(item.precioMensual) : ''}</p>
              <p className="text-slate-600">{item.estado} · inicio {fecha(item.inicio)} · vence {item.vence ? fecha(item.vence) : 'sin fecha'}</p>
            </article>
          ))}
        </div>
      )}

      {seccion === 'soporte' && Array.isArray(datos) && (
        <div className="mt-6 grid gap-3">
          {datos.length === 0 && <p className="text-sm text-slate-500">No hay mensajes de soporte.</p>}
          {datos.map((item) => (
            <article key={item.id} className="card p-4 text-sm">
              <p className="font-bold text-[#1E3A8A]">{item.nombre} · {item.asunto}</p>
              <p className="text-slate-600">{item.correo} · {item.estado} · {fecha(item.createdAt)}</p>
              <p className="mt-2">{item.mensaje}</p>
              <div className="mt-3 flex flex-wrap gap-2">
                {['recibido', 'en_atencion', 'cerrado'].map((estado) => (
                  <button key={estado} className="btn btn-ghost" type="button" onClick={() => atender(item.id, estado)}>
                    {estado}
                  </button>
                ))}
              </div>
            </article>
          ))}
        </div>
      )}
    </section>
  )
}
