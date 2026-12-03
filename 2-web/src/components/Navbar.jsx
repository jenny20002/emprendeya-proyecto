import { Menu, ShoppingBag, X, ChevronDown, UserRound } from 'lucide-react'
import { useEffect, useState } from 'react'
import { useAuth } from '../context/AuthContext'
import { useCart } from '../context/CartContext'
import { urlImagen } from '../format'

const principales = [
  ['inicio', 'Inicio'],
  ['marketplace', 'Marketplace'],
  ['crear', 'Crea tu tienda'],
  ['afiliados', 'Afiliados'],
  ['planes', 'Planes y precios'],
]

const extra = [
  ['tiendas', 'Tiendas locales'],
  ['nosotros', 'Nosotros y equipo'],
  ['ruta', 'Hoja de ruta'],
  ['contacto', 'Contacto y soporte'],
  ['mensajes', 'Mensajes'],
  ['pedidos', 'Pedidos'],
]

export default function Navbar({ seccion, onNavigate }) {
  const { cantidad, setOpen } = useCart()
  const { usuario } = useAuth()
  const [menu, setMenu] = useState(false)
  const [mas, setMas] = useState(false)

  useEffect(() => {
    setMenu(false)
    setMas(false)
  }, [seccion])

  function ir(id) {
    setMenu(false)
    setMas(false)
    onNavigate(id)
  }

  return (
    <header className="sticky top-0 z-40">
      <div className="bg-[#1E3A8A] text-white">
        <p className="mx-auto flex max-w-6xl items-center justify-center gap-2 px-4 py-2 text-xs font-semibold tracking-wide sm:text-sm">
          <span className="h-1.5 w-1.5 rounded-full bg-[#F97316]" />
          Hecho en Honduras · Precios en lempiras
        </p>
      </div>
      <div className="border-b border-white/70 bg-white/85 backdrop-blur-md">
        <div className="mx-auto flex max-w-6xl items-center gap-3 px-4 py-3">
          <button className="flex min-w-0 items-center gap-2 text-left" onClick={() => ir('inicio')}>
            <span className="grid h-10 w-10 place-items-center rounded-2xl bg-[#1E3A8A] font-display text-lg text-[#F97316]">
              Ey
            </span>
            <span>
              <span className="block font-display text-lg leading-none text-[#1E3A8A] sm:text-xl">EmprendeYa</span>
              <span className="hidden text-[11px] font-semibold uppercase tracking-[0.14em] text-slate-500 sm:block">
                Marketplace HN
              </span>
            </span>
          </button>

          <nav className="ml-auto hidden items-center gap-1 lg:flex">
            {principales.map(([id, label]) => (
              <button
                key={id}
                onClick={() => ir(id)}
                aria-current={seccion === id ? 'page' : undefined}
                className={`rounded-full px-3 py-2 text-sm font-bold ${
                  seccion === id ? 'bg-[#1E3A8A] text-white' : 'text-slate-700 hover:bg-slate-100'
                }`}
              >
                {label}
              </button>
            ))}
            <div className="relative">
              <button
                className={`inline-flex items-center gap-1 rounded-full px-3 py-2 text-sm font-bold ${
                  extra.some(([id]) => id === seccion)
                    ? 'bg-[#F97316] text-white'
                    : 'text-slate-700 hover:bg-slate-100'
                }`}
                aria-expanded={mas}
                onClick={() => setMas((v) => !v)}
              >
                Más
                <ChevronDown size={16} />
              </button>
              {mas && (
                <div className="absolute right-0 mt-2 w-56 rounded-2xl bg-white p-2 shadow-[0_18px_50px_-24px_rgba(30,58,138,0.6)]">
                  {[...extra, ...(usuario?.esAdmin ? [['admin', 'Administración']] : [])].map(([id, label]) => (
                    <button
                      key={id}
                      onClick={() => ir(id)}
                      className="block w-full rounded-xl px-3 py-2 text-left text-sm font-semibold text-slate-700 hover:bg-orange-50 hover:text-[#F97316]"
                    >
                      {label}
                    </button>
                  ))}
                </div>
              )}
            </div>
          </nav>

          <button className="btn btn-ghost ml-auto px-3 py-2 lg:ml-2" onClick={() => ir('cuenta')}>
            {usuario?.foto ? (
              <img src={urlImagen(usuario.foto)} alt="" className="h-6 w-6 rounded-full object-cover" />
            ) : (
              <UserRound size={18} />
            )}
            <span className="hidden sm:inline">{usuario ? usuario.nombre.split(' ')[0] : 'Entrar'}</span>
          </button>
          <button className="btn btn-coral px-3 py-2" onClick={() => setOpen(true)}>
            <ShoppingBag size={18} />
            <span className="hidden sm:inline">Carrito</span>
            <span className="grid h-5 min-w-5 place-items-center rounded-full bg-white px-1 text-xs text-[#F97316]">
              {cantidad}
            </span>
          </button>
          <button
            className="grid h-11 w-11 place-items-center rounded-2xl border border-slate-200 lg:hidden"
            aria-label={menu ? 'Cerrar menú' : 'Abrir menú'}
            onClick={() => setMenu((v) => !v)}
          >
            {menu ? <X size={20} /> : <Menu size={20} />}
          </button>
        </div>
        {menu && (
          <div className="space-y-1 border-t border-slate-100 px-4 py-3 lg:hidden">
            {[...principales, ...extra, ...(usuario?.esAdmin ? [['admin', 'Administración']] : []), ['cuenta', usuario ? 'Mi cuenta' : 'Entrar']].map(([id, label]) => (
              <button
                key={id}
                onClick={() => ir(id)}
                className={`block w-full rounded-2xl px-3 py-3 text-left font-bold ${
                  seccion === id ? 'bg-[#1E3A8A] text-white' : 'text-slate-700 hover:bg-slate-100'
                }`}
              >
                {label}
              </button>
            ))}
          </div>
        )}
      </div>
    </header>
  )
}
