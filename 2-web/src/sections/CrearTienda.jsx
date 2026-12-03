import { useState } from 'react'
import { api, subirImagen } from '../api'
import { urlImagen } from '../format'
import { useAuth } from '../context/AuthContext'
import { guardarMiTienda } from '../misTiendas'
import MiTienda from './MiTienda'

const fotos = [
  ['Café', 'https://images.unsplash.com/photo-1447933601403-0c6688de566e?auto=format&fit=crop&w=1200&q=80'],
  ['Artesanía', 'https://images.unsplash.com/photo-1590874103328-eac38a683ce7?auto=format&fit=crop&w=1200&q=80'],
  ['Curso', 'https://images.unsplash.com/photo-1516321318423-f06f85e504b3?auto=format&fit=crop&w=1200&q=80'],
]

const tiendaInicial = {
  nombre: '',
  descripcion: '',
  ubicacion: '',
  categoria: '',
  telefono: '',
  infoComercial: '',
}

const productoInicial = {
  nombre: '',
  descripcion: '',
  precio: '',
  tipo: 'fisico',
  categoria: '',
  imagen: '',
}

export default function CrearTienda({ onNavigate }) {
  const { usuario } = useAuth()
  const [tienda, setTienda] = useState(tiendaInicial)
  const [producto, setProducto] = useState(productoInicial)
  const [tiendaCreada, setTiendaCreada] = useState(null)
  const [archivo, setArchivo] = useState(null)
  const [logo, setLogo] = useState(null)
  const [publicado, setPublicado] = useState(null)
  const [error, setError] = useState('')
  const [enviando, setEnviando] = useState(false)
  const [revision, setRevision] = useState(0)

  function setCampoTienda(campo, valor) {
    setTienda((prev) => ({ ...prev, [campo]: valor }))
  }

  function setCampoProducto(campo, valor) {
    setProducto((prev) => ({ ...prev, [campo]: valor }))
  }

  async function publicar(event) {
    event.preventDefault()
    setError('')
    setPublicado(null)
    setEnviando(true)
    try {
      let tiendaId = tiendaCreada?.id
      let tiendaActual = tiendaCreada
      if (!tiendaId) {
        const cuerpo = { ...tienda }
        if (logo) {
          const subida = await subirImagen(logo)
          cuerpo.logotipo = subida.url
        }
        tiendaActual = await api('/tiendas', { method: 'POST', body: cuerpo })
        tiendaId = tiendaActual.id
        setTiendaCreada(tiendaActual)
        guardarMiTienda(tiendaActual)
      }
      let imagen = producto.imagen
      if (archivo) {
        const subida = await subirImagen(archivo)
        imagen = subida.url
      }
      if (!imagen) {
        throw new Error('Sube una foto desde tu dispositivo o elige una foto de muestra. Un enlace de Instagram no sirve como imagen.')
      }
      const nuevo = await api('/productos', {
        method: 'POST',
        body: {
          tiendaId,
          codigoDueno: tiendaActual.codigoDueno,
          nombre: producto.nombre,
          descripcion: producto.descripcion,
          precio: Number(producto.precio),
          tipo: producto.tipo,
          categoria: producto.categoria,
          imagen,
        },
      })
      setPublicado(nuevo)
      setProducto(productoInicial)
      setArchivo(null)
      setRevision((valor) => valor + 1)
    } catch (err) {
      setError(err.message)
    } finally {
      setEnviando(false)
    }
  }

  return (
    <section className="mx-auto max-w-6xl px-4 py-12">
      <p className="text-xs font-bold uppercase tracking-[0.16em] text-[#F97316]">Soluciones para emprendedores</p>
      <h1 className="font-display max-w-3xl text-4xl text-[#1E3A8A] sm:text-5xl">Crea tu tienda y publica hoy</h1>
      <p className="mt-3 max-w-2xl text-slate-600">
        La vitrina es gratis. Llenas los datos de tu emprendimiento, subes el primer producto y aparece en el marketplace.
      </p>
      {!usuario && (
        <p className="mt-4 rounded-2xl bg-orange-50 px-4 py-3 text-sm text-slate-700">
          Para crear la tienda y que quede en tu cuenta, primero{' '}
          <button type="button" className="font-bold text-[#F97316] underline" onClick={() => onNavigate('cuenta')}>inicia sesión</button>.
        </p>
      )}

      <form onSubmit={publicar} className="mt-8 grid gap-6 lg:grid-cols-2">
        <fieldset className="card space-y-3 p-6">
          <legend className="font-display text-2xl text-[#1E3A8A]">1. Tu tienda</legend>
          <input className="field" required placeholder="Nombre de la tienda" value={tienda.nombre} onChange={(e) => setCampoTienda('nombre', e.target.value)} disabled={Boolean(tiendaCreada)} />
          <textarea className="field min-h-28" required placeholder="Qué vendes y de dónde eres" value={tienda.descripcion} onChange={(e) => setCampoTienda('descripcion', e.target.value)} disabled={Boolean(tiendaCreada)} />
          <input className="field" required placeholder="Ubicación, ej. Comayagua, Comayagua" value={tienda.ubicacion} onChange={(e) => setCampoTienda('ubicacion', e.target.value)} disabled={Boolean(tiendaCreada)} />
          <div className="grid gap-3 sm:grid-cols-2">
            <input className="field" required placeholder="Categoría" value={tienda.categoria} onChange={(e) => setCampoTienda('categoria', e.target.value)} disabled={Boolean(tiendaCreada)} />
            <input className="field" placeholder="Teléfono +504" value={tienda.telefono} onChange={(e) => setCampoTienda('telefono', e.target.value)} disabled={Boolean(tiendaCreada)} />
          </div>
          <textarea className="field min-h-20" placeholder="Información comercial: horario, envíos o cómo te pagan" value={tienda.infoComercial} onChange={(e) => setCampoTienda('infoComercial', e.target.value)} disabled={Boolean(tiendaCreada)} />
          <label className="block text-sm font-bold text-slate-700">
            Logotipo
            <input className="field mt-1" type="file" accept="image/jpeg,image/png,image/webp,image/gif" disabled={Boolean(tiendaCreada)} onChange={(event) => setLogo(event.target.files?.[0] || null)} />
          </label>
          {logo && <img src={URL.createObjectURL(logo)} alt="Logotipo" className="h-20 w-20 rounded-2xl object-cover" />}
          {tiendaCreada && <p className="text-sm font-semibold text-emerald-700">Tienda lista: {tiendaCreada.nombre}. Puedes publicar otro producto.</p>}
        </fieldset>

        <fieldset className="card space-y-3 p-6">
          <legend className="font-display text-2xl text-[#1E3A8A]">2. Tu primer producto</legend>
          <input className="field" required placeholder="Nombre del producto" value={producto.nombre} onChange={(e) => setCampoProducto('nombre', e.target.value)} />
          <textarea className="field min-h-28" required placeholder="Descripción" value={producto.descripcion} onChange={(e) => setCampoProducto('descripcion', e.target.value)} />
          <div className="grid gap-3 sm:grid-cols-2">
            <input className="field" required type="number" min="1" step="0.01" placeholder="Precio en lempiras" value={producto.precio} onChange={(e) => setCampoProducto('precio', e.target.value)} />
            <select className="field" value={producto.tipo} onChange={(e) => setCampoProducto('tipo', e.target.value)}>
              <option value="fisico">Físico</option>
              <option value="digital">Digital</option>
            </select>
          </div>
          <input className="field" required placeholder="Categoría del producto" value={producto.categoria} onChange={(e) => setCampoProducto('categoria', e.target.value)} />
          <label className="block text-sm font-bold text-slate-700">
            Sube la foto del producto
            <input
              className="field mt-1"
              type="file"
              accept="image/jpeg,image/png,image/webp,image/gif"
              onChange={(event) => {
                const file = event.target.files?.[0] || null
                setArchivo(file)
                if (file) setCampoProducto('imagen', '')
              }}
            />
          </label>
          <p className="text-xs text-slate-500">JPG, PNG, WEBP o GIF, hasta 5 MB. Un enlace de Instagram no carga como foto del producto.</p>
          {(archivo || producto.imagen) && (
            <img
              src={archivo ? URL.createObjectURL(archivo) : urlImagen(producto.imagen)}
              alt="Vista previa"
              className="h-36 w-full rounded-2xl object-cover"
            />
          )}
          <div className="flex flex-wrap gap-2">
            {fotos.map(([label, url]) => (
              <button key={label} type="button" className="rounded-full bg-orange-50 px-3 py-1 text-xs font-bold text-[#F97316]" onClick={() => { setArchivo(null); setCampoProducto('imagen', url) }}>
                Foto de {label}
              </button>
            ))}
          </div>
          <p className="text-xs text-slate-500">Una campaña destacada se solicita aparte y queda pendiente hasta que exista un pago. Esta publicación no la enciende.</p>
        </fieldset>

        <div className="lg:col-span-2">
          {error && <p className="mb-3 rounded-2xl bg-red-50 px-4 py-3 text-sm text-red-700">{error}</p>}
          {publicado && (
            <p className="mb-3 rounded-2xl bg-emerald-50 px-4 py-3 text-sm text-emerald-800">
              {publicado.nombre} ya está en la tienda {publicado.tienda?.nombre}.{' '}
              <button type="button" className="font-bold underline" onClick={() => onNavigate('marketplace')}>Ver marketplace</button>
            </p>
          )}
          <button className="btn btn-coral" disabled={enviando}>
            {enviando ? 'Publicando…' : tiendaCreada ? 'Publicar otro producto' : 'Crear tienda y publicar'}
          </button>
        </div>
      </form>
      <MiTienda key={revision} />
    </section>
  )
}
