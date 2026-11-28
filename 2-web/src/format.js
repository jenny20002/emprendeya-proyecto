import { API_URL } from './config'

export function urlImagen(imagen) {
  if (!imagen) return ''
  if (imagen.startsWith('/uploads/')) {
    return `${API_URL.replace(/\/api\/?$/, '')}${imagen}`
  }
  return imagen
}

export function lempiras(valor) {
  const numero = Number(valor) || 0
  return `L. ${numero.toLocaleString('es-HN', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`
}

export function tipoLabel(tipo) {
  return tipo === 'digital' ? 'Digital' : 'Físico'
}
