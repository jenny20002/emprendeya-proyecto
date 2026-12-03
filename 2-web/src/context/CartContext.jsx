import { createContext, useContext, useMemo, useState } from 'react'

const CartContext = createContext(null)
const CLAVE_REF = 'emprendeya-ref'

function leerGuardado() {
  try {
    return sessionStorage.getItem(CLAVE_REF) || ''
  } catch {
    return ''
  }
}

function guardarReferencia(valor) {
  try {
    if (valor) sessionStorage.setItem(CLAVE_REF, valor)
    else sessionStorage.removeItem(CLAVE_REF)
  } catch {
    /* el navegador puede bloquear sessionStorage */
  }
}

function tomarReferencia() {
  const guardado = leerGuardado()
  if (guardado) return guardado
  const desdeUrl = new URLSearchParams(window.location.search).get('ref') || ''
  if (desdeUrl) guardarReferencia(desdeUrl)
  return desdeUrl
}

export function CartProvider({ children }) {
  const [items, setItems] = useState([])
  const [open, setOpen] = useState(false)
  const [codigoAfiliado, setCodigoEstado] = useState(tomarReferencia)
  const [comprador, setComprador] = useState('')

  function setCodigoAfiliado(valor) {
    setCodigoEstado(valor)
    guardarReferencia(valor)
  }

  function add(producto) {
    setItems((prev) => {
      const existe = prev.find((item) => item.productoId === producto.id)
      if (existe) {
        return prev.map((item) =>
          item.productoId === producto.id ? { ...item, cantidad: item.cantidad + 1 } : item
        )
      }
      return [
        ...prev,
        {
          productoId: producto.id,
          nombre: producto.nombre,
          precio: producto.precio,
          imagen: producto.imagen,
          tienda: producto.tienda?.nombre || '',
          tipo: producto.tipo,
          cantidad: 1,
        },
      ]
    })
    setOpen(true)
  }

  function setCantidad(productoId, cantidad) {
    setItems((prev) => {
      if (cantidad < 1) return prev.filter((item) => item.productoId !== productoId)
      return prev.map((item) => (item.productoId === productoId ? { ...item, cantidad } : item))
    })
  }

  function quitar(productoId) {
    setItems((prev) => prev.filter((item) => item.productoId !== productoId))
  }

  function vaciar() {
    setItems([])
  }

  const subtotal = items.reduce((suma, item) => suma + item.precio * item.cantidad, 0)
  const cantidad = items.reduce((suma, item) => suma + item.cantidad, 0)

  const value = useMemo(
    () => ({
      items,
      add,
      setCantidad,
      quitar,
      vaciar,
      open,
      setOpen,
      codigoAfiliado,
      setCodigoAfiliado,
      comprador,
      setComprador,
      subtotal,
      cantidad,
    }),
    [items, open, codigoAfiliado, comprador, subtotal, cantidad]
  )

  return <CartContext.Provider value={value}>{children}</CartContext.Provider>
}

export function useCart() {
  const context = useContext(CartContext)
  if (!context) throw new Error('useCart debe usarse dentro de CartProvider')
  return context
}
