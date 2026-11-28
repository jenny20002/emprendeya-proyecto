const equipo = [
  ['Jeshua Hernandez', 'CEO', 'Define la relación con emprendedores, las alianzas en Honduras y el rumbo del marketplace.'],
  ['Joel Valladares', 'CTO', 'Construye la plataforma: la API, el catálogo, el carrito y el chat entre comprador y tienda.'],
  ['Jenny Ramírez', 'CMO', 'Cuida la marca, la comunidad y la forma en que EmprendeYa se cuenta fuera del campus.'],
]

export default function Nosotros() {
  return (
    <section className="mx-auto max-w-6xl px-4 py-12">
      <p className="text-xs font-bold uppercase tracking-[0.16em] text-[#F97316]">La historia</p>
      <h1 className="font-display max-w-3xl text-4xl text-[#1E3A8A] sm:text-5xl">Nosotros y el equipo</h1>
      <div className="mt-6 grid gap-6 lg:grid-cols-[1.2fr_0.8fr]">
        <div className="card p-6 text-slate-700">
          <p>
            EmprendeYa nace en la UNAH de una pregunta simple: en Honduras hay cientos de miles de personas que producen algo bueno y lo venden por chats sueltos, estados de WhatsApp o publicaciones que se pierden al día siguiente.
          </p>
          <p className="mt-3">
            Queríamos una vitrina propia, con precio en lempiras, chat con quien hace el producto y una forma honesta de que otra persona gane por recomendarlo. No una red social más, ni un catálogo que cobra como si ya fueras una marca grande.
          </p>
        </div>
        <div className="rounded-[1.5rem] bg-[#F97316] p-6 text-white">
          <p className="font-display text-3xl">La ventaja</p>
          <p className="mt-3 text-orange-50">
            Amazon está pensado para volumen y comisiones altas. Facebook Marketplace no te da tienda, checkout ni un afiliado que responda por la venta. EmprendeYa sí: tienda gratis, 8% visible y 2% para quien te recomienda.
          </p>
        </div>
      </div>

      <h2 className="font-display mt-12 text-3xl text-[#1E3A8A]">Equipo fundador · UNAH</h2>
      <div className="mt-5 grid gap-4 md:grid-cols-3">
        {equipo.map(([nombre, rol, texto]) => (
          <article key={nombre} className="card p-5">
            <div className="grid h-14 w-14 place-items-center rounded-2xl bg-[#1E3A8A] font-display text-xl text-[#F97316]">
              {nombre.split(' ').map((parte) => parte[0]).slice(0, 2).join('')}
            </div>
            <h3 className="mt-4 font-display text-2xl text-[#1E3A8A]">{nombre}</h3>
            <p className="text-sm font-extrabold uppercase tracking-wide text-[#F97316]">{rol}</p>
            <p className="mt-2 text-sm text-slate-600">{texto}</p>
          </article>
        ))}
      </div>

      <h2 className="font-display mt-12 text-3xl text-[#1E3A8A]">Estructura organizacional</h2>
      <div className="mt-5 grid gap-4">
        <article className="card mx-auto w-full max-w-md p-5 text-center">
          <p className="text-xs font-bold uppercase tracking-wide text-[#F97316]">CEO</p>
          <p className="font-display text-2xl text-[#1E3A8A]">Jeshua Hernandez</p>
          <p className="text-sm text-slate-600">Dirección general y alianzas</p>
        </article>
        <div className="grid gap-4 md:grid-cols-3">
          <article className="card p-5 text-center">
            <p className="text-xs font-bold uppercase tracking-wide text-[#F97316]">CTO</p>
            <p className="font-display text-2xl text-[#1E3A8A]">Joel Valladares</p>
            <p className="text-sm text-slate-600">Tecnología y producto</p>
          </article>
          <article className="card p-5 text-center">
            <p className="text-xs font-bold uppercase tracking-wide text-[#F97316]">CMO</p>
            <p className="font-display text-2xl text-[#1E3A8A]">Jenny Ramírez</p>
            <p className="text-sm text-slate-600">Marca y comunidad</p>
          </article>
          <article className="card p-5 text-center">
            <p className="text-xs font-bold uppercase tracking-wide text-[#F97316]">COO</p>
            <p className="font-display text-2xl text-[#1E3A8A]">Equipo fundador</p>
            <p className="text-sm text-slate-600">Operación de pedidos, soporte y calidad de las tiendas, compartida por los tres mientras el rol se formaliza.</p>
          </article>
        </div>
      </div>
    </section>
  )
}
