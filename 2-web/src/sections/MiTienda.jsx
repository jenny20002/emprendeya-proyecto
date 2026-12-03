import { useEffect, useState } from 'react'
import { api, subirImagen } from '../api'
import { urlImagen } from '../format'
import { useAuth } from '../context/AuthContext'
import { guardarMiTienda, leerMisTiendas } from '../misTiendas'

function EditorProducto({ producto, codigoDueno, onGuardado }) {
  const [form, setForm] = useState({
    nombre: producto.nombre,
    descripcion: producto.descripcion,
    precio: producto.precio,
    tipo: producto.tipo,
    categoria: producto.categoria,
    imagen: producto.imagen,
  })
  const [archivo, setArchivo] = useState(null)
  const [error, setError] = useState('')
  const [ok, setOk] = useState('')
  const [enviando, setEnviando] = useState(false)

  function campo(nombre, valor) {
    setForm((prev) => ({ ...prev, [nombre]: valor }))
  }

  async function guardar(event) {
    event.preventDefault()
    setEnviando(true)
    setError('')
    setOk('')
    try {
      let imagen = form.imagen
      if (archivo) {
        const subida = await subirImagen(archivo)
        imagen = subida.url
      }
      const actualizado = await api(`/productos/${producto.id}`, {
        method: 'PUT',
        body: { ...form, imagen, precio: Number(form.precio), codigoDueno },
      })
      setArchivo(null)
      campo('imagen', actualizado.imagen)
      setOk('Producto actualizado.')
      onGuardado()
    } catch (err) {
      setError(err.message)
    } finally {
      setEnviando(false)
    }
  }

  return (
    <form onSubmit={guardar} className="rounded-3xl border border-slate-100 p-4">
      <div className="flex gap-3">
        <img src={archivo ? URL.createObjectURL(archivo) : urlImagen(form.imagen)} alt="" className="h-20 w-20 rounded-2xl object-cover" />
        <div className="min-w-0 flex-1 space-y-2">
          <input className="field" value={form.nombre} onChange={(e) => campo('nombre', e.target.value)} required />
          <input className="field" type="file" accept="image/jpeg,image/png,image/webp,image/gif" onChange={(e) => setArchivo(e.target.files?.[0] || null)} />
        </div>
      </div>
      <textarea className="field mt-2 min-h-20" value={form.descripcion} onChange={(e) => campo('descripcion', e.target.value)} required />
      <div className="mt-2 grid gap-2 sm:grid-cols-3">
        <input className="field" type="number" min="1" step="0.01" value={form.precio} onChange={(e) => campo('precio', e.target.value)} required />
        <select className="field" value={form.tipo} onChange={(e) => campo('tipo', e.target.value)}>
          <option value="fisico">Físico</option>
          <option value="digital">Digital</option>
        </select>
        <input className="field" value={form.categoria} onChange={(e) => campo('categoria', e.target.value)} required />
      </div>
      <SolicitarCampana productoId={producto.id} />
      {error && <p className="mt-2 text-sm text-red-600">{error}</p>}
      {ok && <p className="mt-2 text-sm text-emerald-700">{ok}</p>}
      <button className="btn btn-brand mt-3" disabled={enviando}>{enviando ? 'Guardando…' : 'Guardar producto'}</button>
    </form>
  )
}

function SolicitarCampana({ productoId }) {
  const [aviso, setAviso] = useState('')
  const [errorLocal, setErrorLocal] = useState('')
  const [enviandoLocal, setEnviandoLocal] = useState(false)

  async function solicitar(demostracion) {
    setEnviandoLocal(true)
    setAviso('')
    setErrorLocal('')
    try {
      const creada = await api('/promociones', {
        method: 'POST',
        body: { productoId, tipo: 'inicio', dias: 30, demostracion },
      })
      setAviso(creada.esDemostracion
        ? `Demostración #${creada.id}. No es una campaña pagada ni se muestra en el inicio.`
        : `Solicitud #${creada.id} pendiente de pago. No aparece como campaña activa.`)
    } catch (err) {
      setErrorLocal(err.message)
    } finally {
      setEnviandoLocal(false)
    }
  }

  return (
    <div className="mt-3">
      <div className="flex flex-wrap gap-2">
        <button className="btn btn-ghost" type="button" disabled={enviandoLocal} onClick={() => solicitar(false)}>
          Solicitar destacado
        </button>
        <button className="btn btn-ghost" type="button" disabled={enviandoLocal} onClick={() => solicitar(true)}>
          Guardar demostración
        </button>
      </div>
      {errorLocal && <p className="mt-2 text-sm text-red-600">{errorLocal}</p>}
      {aviso && <p className="mt-2 text-sm text-slate-600">{aviso}</p>}
    </div>
  )
}

function PanelTienda({ acceso, onNombre }) {
  const [tienda, setTienda] = useState(null)
  const [productos, setProductos] = useState([])
  const [error, setError] = useState('')
  const [ok, setOk] = useState('')
  const [enviando, setEnviando] = useState(false)
  const [logo, setLogo] = useState(null)

  async function cargar() {
    const [listaTiendas, listaProductos] = await Promise.all([
      api('/tiendas'),
      api(`/productos?tiendaId=${acceso.id}`),
    ])
    const encontrada = listaTiendas.find((item) => item.id === acceso.id)
    if (!encontrada) throw new Error('No encontramos tu tienda.')
    setTienda(encontrada)
    setProductos(listaProductos)
  }

  useEffect(() => {
    cargar().catch((err) => setError(err.message))
  }, [acceso.id])

  function campo(nombre, valor) {
    setTienda((prev) => ({ ...prev, [nombre]: valor }))
  }

  async function guardarTienda(event) {
    event.preventDefault()
    setEnviando(true)
    setError('')
    setOk('')
    try {
      let logotipo = tienda.logotipo
      if (logo) {
        const subida = await subirImagen(logo)
        logotipo = subida.url
      }
      const actualizada = await api(`/tiendas/${acceso.id}`, {
        method: 'PUT',
        body: { ...tienda, logotipo, codigoDueno: acceso.codigoDueno },
      })
      setLogo(null)
      setTienda(actualizada)
      onNombre(actualizada)
      setOk('Tienda actualizada.')
    } catch (err) {
      setError(err.message)
    } finally {
      setEnviando(false)
    }
  }

  if (!tienda) {
    return <p className="text-sm text-slate-500">{error || 'Cargando tu tienda…'}</p>
  }

  return (
    <article className="card p-6">
      <form onSubmit={guardarTienda} className="space-y-3">
        <h3 className="font-display text-2xl text-[#1E3A8A]">Datos de la tienda</h3>
        <input className="field" value={tienda.nombre} onChange={(e) => campo('nombre', e.target.value)} required />
        <textarea className="field min-h-24" value={tienda.descripcion} onChange={(e) => campo('descripcion', e.target.value)} required />
        <div className="grid gap-3 sm:grid-cols-2">
          <input className="field" value={tienda.ubicacion} onChange={(e) => campo('ubicacion', e.target.value)} required />
          <input className="field" value={tienda.categoria} onChange={(e) => campo('categoria', e.target.value)} required />
        </div>
        <input className="field" value={tienda.telefono || ''} onChange={(e) => campo('telefono', e.target.value)} placeholder="Teléfono" />
        <textarea className="field min-h-20" value={tienda.infoComercial || ''} onChange={(e) => campo('infoComercial', e.target.value)} placeholder="Información comercial" />
        <label className="block text-sm font-bold text-slate-700">
          Logotipo
          <input className="field mt-1" type="file" accept="image/jpeg,image/png,image/webp,image/gif" onChange={(event) => setLogo(event.target.files?.[0] || null)} />
        </label>
        {(logo || tienda.logotipo) && (
          <img src={logo ? URL.createObjectURL(logo) : urlImagen(tienda.logotipo)} alt="" className="h-20 w-20 rounded-2xl object-cover" />
        )}
        <button className="btn btn-coral" disabled={enviando}>{enviando ? 'Guardando…' : 'Guardar tienda'}</button>
      </form>
      {error && <p className="mt-3 text-sm text-red-600">{error}</p>}
      {ok && <p className="mt-3 text-sm text-emerald-700">{ok}</p>}
      <h3 className="font-display mt-6 text-2xl text-[#1E3A8A]">Productos</h3>
      <div className="mt-3 space-y-3">
        {productos.length === 0 && <p className="text-sm text-slate-500">Esta tienda todavía no tiene productos.</p>}
        {productos.map((producto) => (
          <EditorProducto key={producto.id} producto={producto} codigoDueno={acceso.codigoDueno} onGuardado={cargar} />
        ))}
      </div>
    </article>
  )
}

export default function MiTienda() {
  const { usuario } = useAuth()
  const [accesos, setAccesos] = useState(leerMisTiendas)
  const [nombre, setNombre] = useState('')
  const [telefono, setTelefono] = useState('')
  const [error, setError] = useState('')

  useEffect(() => {
    if (!usuario) return undefined
    let activo = true
    async function sincronizar() {
      for (const acceso of leerMisTiendas()) {
        if (!acceso.codigoDueno) continue
        try {
          await api(`/tiendas/${acceso.id}/vincular`, {
            method: 'POST',
            body: { codigoDueno: acceso.codigoDueno },
          })
        } catch {
          // El código no corresponde a esta cuenta o la tienda es de ejemplo.
        }
      }
      const mias = await api('/tiendas/mias')
      mias.forEach((tienda) => guardarMiTienda(tienda))
      if (activo) setAccesos(leerMisTiendas())
    }
    sincronizar().catch(() => {})
    return () => {
      activo = false
    }
  }, [usuario])

  async function reclamar(event) {
    event.preventDefault()
    setError('')
    try {
      let tienda = await api('/tiendas/reclamar', { method: 'POST', body: { nombre, telefono } })
      if (usuario && tienda.codigoDueno) {
        tienda = await api(`/tiendas/${tienda.id}/vincular`, {
          method: 'POST',
          body: { codigoDueno: tienda.codigoDueno },
        })
      }
      setAccesos(guardarMiTienda(tienda))
      setNombre('')
      setTelefono('')
    } catch (err) {
      setError(err.message)
    }
  }

  return (
    <section id="mi-tienda" className="mt-12">
      <p className="text-xs font-bold uppercase tracking-[0.16em] text-[#F97316]">Tu vitrina</p>
      <h2 className="font-display text-3xl text-[#1E3A8A]">Ver y modificar tu tienda</h2>
      <p className="mt-2 max-w-2xl text-sm text-slate-600">
        Si creaste la tienda en este navegador, aparece aquí. Al iniciar sesión se vincula a tu cuenta solo si el código de acceso coincide. Si la creaste antes y todavía no tiene código, recupérala con el mismo nombre y teléfono.
      </p>

      {accesos.length === 0 && (
        <form onSubmit={reclamar} className="card mt-4 grid gap-3 p-5 sm:grid-cols-[1fr_1fr_auto]">
          <input className="field" placeholder="Nombre exacto de la tienda" value={nombre} onChange={(e) => setNombre(e.target.value)} required />
          <input className="field" placeholder="Teléfono con el que la creaste" value={telefono} onChange={(e) => setTelefono(e.target.value)} required />
          <button className="btn btn-brand">Recuperar tienda</button>
          {error && <p className="text-sm text-red-600 sm:col-span-3">{error}</p>}
        </form>
      )}

      <div className="mt-4 space-y-4">
        {accesos.map((acceso) => (
          <PanelTienda
            key={acceso.id}
            acceso={acceso}
            onNombre={(tienda) => setAccesos(guardarMiTienda(tienda))}
          />
        ))}
      </div>
    </section>
  )
}
