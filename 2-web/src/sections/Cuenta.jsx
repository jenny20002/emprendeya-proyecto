import { useState } from 'react'
import { subirImagen } from '../api'
import { useAuth } from '../context/AuthContext'
import { urlImagen } from '../format'

export default function Cuenta({ onNavigate }) {
  const { usuario, registrar, entrar, salir, actualizar } = useAuth()

  if (!usuario) {
    return (
      <section className="mx-auto max-w-6xl px-4 py-12">
        <p className="text-xs font-bold uppercase tracking-[0.16em] text-[#F97316]">Tu cuenta</p>
        <h1 className="font-display text-4xl text-[#1E3A8A] sm:text-5xl">Entra o crea tu cuenta</h1>
        <p className="mt-3 max-w-2xl text-slate-600">
          La misma cuenta sirve para comprar y para administrar tu tienda. El marketplace sigue abierto para quien solo quiere mirar.
        </p>
        <div className="mt-8 grid gap-6 lg:grid-cols-2">
          <FormularioAcceso titulo="Iniciar sesión" enviar={entrar} boton="Entrar" />
          <FormularioAcceso titulo="Crear cuenta" registro enviar={registrar} boton="Crear cuenta" />
        </div>
      </section>
    )
  }

  return <Perfil usuario={usuario} actualizar={actualizar} salir={salir} onNavigate={onNavigate} />
}

function FormularioAcceso({ titulo, registro = false, enviar, boton }) {
  const [nombre, setNombre] = useState('')
  const [correo, setCorreo] = useState('')
  const [telefono, setTelefono] = useState('')
  const [contraseña, setContraseña] = useState('')
  const [error, setError] = useState('')
  const [enviando, setEnviando] = useState(false)

  async function submit(event) {
    event.preventDefault()
    setError('')
    setEnviando(true)
    try {
      await enviar(registro ? { nombre, correo, telefono, contraseña } : { correo, contraseña })
    } catch (err) {
      setError(err.message)
    } finally {
      setEnviando(false)
    }
  }

  return (
    <form className="card space-y-3 p-6" onSubmit={submit}>
      <h2 className="font-display text-2xl text-[#1E3A8A]">{titulo}</h2>
      {registro && (
        <input className="field" required placeholder="Nombre" value={nombre} onChange={(e) => setNombre(e.target.value)} />
      )}
      <input className="field" required type="email" placeholder="Correo" value={correo} onChange={(e) => setCorreo(e.target.value)} />
      {registro && (
        <input className="field" placeholder="Teléfono +504" value={telefono} onChange={(e) => setTelefono(e.target.value)} />
      )}
      <input className="field" required type="password" minLength={8} placeholder="Contraseña" value={contraseña} onChange={(e) => setContraseña(e.target.value)} />
      {error && <p className="text-sm text-red-600">{error}</p>}
      <button className="btn btn-coral" disabled={enviando}>{enviando ? 'Guardando…' : boton}</button>
    </form>
  )
}

function Perfil({ usuario, actualizar, salir, onNavigate }) {
  const [nombre, setNombre] = useState(usuario.nombre)
  const [correo, setCorreo] = useState(usuario.correo)
  const [telefono, setTelefono] = useState(usuario.telefono || '')
  const [foto, setFoto] = useState(usuario.foto || '')
  const [archivo, setArchivo] = useState(null)
  const [contraseñaActual, setContraseñaActual] = useState('')
  const [contraseñaNueva, setContraseñaNueva] = useState('')
  const [error, setError] = useState('')
  const [ok, setOk] = useState('')
  const [enviando, setEnviando] = useState(false)

  async function guardar(event) {
    event.preventDefault()
    setError('')
    setOk('')
    setEnviando(true)
    try {
      let fotoFinal = foto
      if (archivo) {
        const subida = await subirImagen(archivo)
        fotoFinal = subida.url
      }
      await actualizar({
        nombre,
        correo,
        telefono,
        foto: fotoFinal,
        ...(contraseñaNueva ? { contraseñaActual, contraseñaNueva } : {}),
      })
      setFoto(fotoFinal)
      setArchivo(null)
      setContraseñaActual('')
      setContraseñaNueva('')
      setOk('Perfil actualizado.')
    } catch (err) {
      setError(err.message)
    } finally {
      setEnviando(false)
    }
  }

  async function cerrar() {
    await salir()
  }

  const vista = archivo ? URL.createObjectURL(archivo) : urlImagen(foto)

  return (
    <section className="mx-auto max-w-6xl px-4 py-12">
      <p className="text-xs font-bold uppercase tracking-[0.16em] text-[#F97316]">Tu cuenta</p>
      <h1 className="font-display text-4xl text-[#1E3A8A] sm:text-5xl">Hola, {usuario.nombre}</h1>
      <p className="mt-3 max-w-2xl text-slate-600">
        Con esta cuenta puedes comprar en el marketplace y crear o administrar tu tienda.
      </p>
      <div className="mt-8 grid gap-6 lg:grid-cols-[280px_1fr]">
        <aside className="card p-6 text-center">
          {vista ? (
            <img src={vista} alt="" className="mx-auto h-28 w-28 rounded-full object-cover" />
          ) : (
            <div className="mx-auto grid h-28 w-28 place-items-center rounded-full bg-[#1E3A8A] font-display text-3xl text-[#F97316]">
              {usuario.nombre.slice(0, 1).toUpperCase()}
            </div>
          )}
          <p className="mt-4 font-bold text-[#1E3A8A]">{usuario.correo}</p>
          <button className="btn btn-brand mt-4 w-full" type="button" onClick={() => onNavigate('crear')}>
            Ir a mi tienda
          </button>
          <button className="btn btn-ghost mt-3 w-full" type="button" onClick={() => onNavigate('mensajes')}>
            Ver mensajes
          </button>
          <button className="btn btn-ghost mt-3 w-full" type="button" onClick={() => onNavigate('pedidos')}>
            Ver pedidos
          </button>
          <button className="btn btn-ghost mt-3 w-full" type="button" onClick={cerrar}>Cerrar sesión</button>
        </aside>
        <form className="card space-y-3 p-6" onSubmit={guardar}>
          <h2 className="font-display text-2xl text-[#1E3A8A]">Datos del perfil</h2>
          <input className="field" required placeholder="Nombre" value={nombre} onChange={(e) => setNombre(e.target.value)} />
          <input className="field" required type="email" placeholder="Correo" value={correo} onChange={(e) => setCorreo(e.target.value)} />
          <input className="field" placeholder="Teléfono" value={telefono} onChange={(e) => setTelefono(e.target.value)} />
          <label className="block text-sm font-bold text-slate-700">
            Fotografía
            <input className="field mt-1" type="file" accept="image/jpeg,image/png,image/webp,image/gif" onChange={(e) => setArchivo(e.target.files?.[0] || null)} />
          </label>
          <input className="field" type="password" placeholder="Contraseña actual, solo si vas a cambiarla" value={contraseñaActual} onChange={(e) => setContraseñaActual(e.target.value)} />
          <input className="field" type="password" minLength={8} placeholder="Nueva contraseña" value={contraseñaNueva} onChange={(e) => setContraseñaNueva(e.target.value)} />
          {error && <p className="text-sm text-red-600">{error}</p>}
          {ok && <p className="text-sm text-emerald-700">{ok}</p>}
          <button className="btn btn-coral" disabled={enviando}>{enviando ? 'Guardando…' : 'Guardar perfil'}</button>
        </form>
      </div>
    </section>
  )
}
