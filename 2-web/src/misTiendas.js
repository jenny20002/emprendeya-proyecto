const CLAVE = 'emprendeya-mis-tiendas'

export function leerMisTiendas() {
  try {
    const lista = JSON.parse(localStorage.getItem(CLAVE) || '[]')
    return Array.isArray(lista) ? lista : []
  } catch {
    return []
  }
}

export function guardarMiTienda(tienda) {
  const lista = leerMisTiendas().filter((item) => item.id !== tienda.id)
  lista.unshift({
    id: tienda.id,
    codigoDueno: tienda.codigoDueno,
    nombre: tienda.nombre,
  })
  localStorage.setItem(CLAVE, JSON.stringify(lista))
  return lista
}
