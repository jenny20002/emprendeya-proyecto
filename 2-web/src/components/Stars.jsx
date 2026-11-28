import { Star } from 'lucide-react'

export default function Stars({ value }) {
  const llenas = Math.round(Number(value) || 0)
  return (
    <span className="inline-flex items-center gap-0.5" aria-label={`${value} de 5`}>
      {Array.from({ length: 5 }, (_, index) => (
        <Star
          key={index}
          size={14}
          className={index < llenas ? 'fill-[#F97316] text-[#F97316]' : 'fill-slate-200 text-slate-200'}
        />
      ))}
    </span>
  )
}
