const COMISION_AFILIADO = 0.02;
const COMISION_PLATAFORMA = 0.08;

function redondear(valor) {
  return Math.round((Number(valor) + Number.EPSILON) * 100) / 100;
}

function texto(valor) {
  return typeof valor === 'string' ? valor.trim() : '';
}

function normalizarTipo(tipo) {
  if (tipo === undefined || tipo === null || tipo === '') return null;
  const limpio = String(tipo)
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .trim();
  if (limpio === 'fisico') return 'fisico';
  if (limpio === 'digital') return 'digital';
  return undefined;
}

module.exports = {
  COMISION_AFILIADO,
  COMISION_PLATAFORMA,
  redondear,
  texto,
  normalizarTipo,
};
