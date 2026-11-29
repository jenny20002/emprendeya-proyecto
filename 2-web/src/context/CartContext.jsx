import { createContext, useContext, useMemo, useState } from 'react'

const CartContext = createContext(null)

const codigoInicial = new URLSearchParams(window.location.search).get('ref') || ''

export function CartProvider({ children }) {
  const [items, setItems] = useState([])
  const [open, setOpen] = useState(false)
  const [codigoAfiliado, setCodigoAfiliado] = useState(codigoInicial)
  const [comprador, setComprador] = useState('')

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
