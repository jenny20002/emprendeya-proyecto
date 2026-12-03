import { Link2, MessageCircle, ShoppingBag } from 'lucide-react'
import { useState } from 'react'
import { lempiras, tipoLabel, urlImagen } from '../format'
import Resenas from './Resenas'
import Stars from './Stars'

export default function ProductCard({ producto, abierto = false, onAdd, onChat, onAffiliate, onNavigate, onCalificacion }) {
  const [verResenas, setVerResenas] = useState(abierto)
  const verificadas = producto.resenasVerificadas ?? (producto.numResenas > 0 && producto.calificacionHistorica == null ? producto.numResenas : 0)
  return (
    <article id={`producto-${producto.id}`} className="card flex h-full flex-col overflow-hidden">
      <div className="relative">
        <img
          src={urlImagen(producto.imagen)}
          alt={producto.nombre}
          className="h-52 w-full object-cover"
        />
        <div className="absolute left-3 top-3 flex gap-2">
          <span className="rounded-full bg-white/95 px-2.5 py-1 text-xs font-bold text-[#1E3A8A]">
            {tipoLabel(producto.tipo)}
          </span>
          {producto.campanaActiva && (
            <span className="rounded-full bg-[#F97316] px-2.5 py-1 text-xs font-bold text-white">
              Campaña activa
            </span>
          )}
        </div>
      </div>
      <div className="flex flex-1 flex-col p-4">
        <p className="text-xs font-bold uppercase tracking-wide text-[#F97316]">
          {producto.tienda?.nombre} · {producto.categoria}
        </p>
        <h3 className="mt-1 font-display text-xl leading-tight text-[#1E3A8A]">{producto.nombre}</h3>
        <p className="mt-2 line-clamp-3 text-sm text-slate-600">{producto.descripcion}</p>
        <div className="mt-3 flex flex-wrap items-center gap-2 text-sm">
          {verificadas > 0 ? (
            <>
              <Stars value={producto.calificacion} />
              <span className="font-semibold text-slate-700">{Number(producto.calificacion).toFixed(1)}</span>
              <span className="text-slate-500">({verificadas} {verificadas === 1 ? 'reseña verificada' : 'reseñas verificadas'})</span>
            </>
          ) : (
            <span className="font-semibold text-slate-500">Sin reseñas verificadas</span>
          )}
          <button type="button" className="font-bold text-[#F97316]" onClick={() => setVerResenas((valor) => !valor)}>
            {verResenas ? 'Ocultar' : 'Ver'}
          </button>
        </div>
        {verificadas === 0 && producto.numResenasHistoricas > 0 && (
          <p className="mt-2 text-xs text-slate-500">
            Referencia anterior: {Number(producto.calificacionHistorica).toFixed(1)} ({producto.numResenasHistoricas}). No hay opiniones de compradores que la respalden.
          </p>
        )}
        {verResenas && (
          <Resenas
            productoId={producto.id}
            onNavigate={onNavigate}
            onPublicada={(datos) => onCalificacion?.(producto.id, {
              calificacion: datos.promedio,
              numResenas: datos.numResenas,
              resenasVerificadas: datos.numResenas,
            })}
          />
        )}
        <p className="mt-3 font-display text-2xl text-[#0F172A]">{lempiras(producto.precio)}</p>
        <div className="mt-4 grid gap-2">
          <button className="btn btn-coral w-full" onClick={() => onAdd(producto)}>
            <ShoppingBag size={16} />
            Agregar al Carrito
          </button>
          <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
            <button className="btn btn-ghost w-full px-2 text-xs sm:text-sm" onClick={() => onChat({ producto })}>
              <MessageCircle size={15} />
              Chatear con Emprendedor
            </button>
            <button className="btn btn-ghost w-full px-2 text-xs sm:text-sm" onClick={() => onAffiliate(producto)}>
              <Link2 size={15} />
              Generar Link de Afiliado
            </button>
          </div>
        </div>
      </div>
    </article>
  )
}
