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
