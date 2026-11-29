export default function Footer({ onNavigate }) {
  const enlaces = [
    ['inicio', 'Inicio'],
    ['marketplace', 'Marketplace'],
    ['crear', 'Crea tu tienda'],
    ['afiliados', 'Afiliados'],
    ['planes', 'Planes'],
    ['tiendas', 'Tiendas locales'],
    ['nosotros', 'Nosotros'],
    ['ruta', 'Hoja de ruta'],
    ['contacto', 'Contacto'],
    ['cuenta', 'Mi cuenta'],
    ['mensajes', 'Mensajes'],
    ['pedidos', 'Pedidos'],
  ]

  return (
    <footer className="mt-16 bg-[#1E3A8A] text-white">
      <div className="mx-auto grid max-w-6xl gap-8 px-4 py-12 md:grid-cols-[1.4fr_1fr]">
        <div>
          <p className="font-display text-3xl">EmprendeYa</p>
          <p className="mt-3 max-w-md text-blue-100">
            Tu emprendimiento, tu vitrina, tu comunidad. Un marketplace hecho para vender en lempiras,
            con tienda gratis y una comisión clara.
          </p>
        </div>
        <div className="grid grid-cols-2 gap-2 text-sm font-semibold">
          {enlaces.map(([id, label]) => (
            <button key={id} onClick={() => onNavigate(id)} className="text-left text-blue-100 hover:text-[#F97316]">
              {label}
            </button>
          ))}
        </div>
      </div>
      <div className="border-t border-white/10 px-4 py-4 text-center text-xs text-blue-200">
        EmprendeYa · Proyecto universitario UNAH · Honduras
      </div>
    </footer>
  )
}
