import { useEffect, useState } from 'react'
import AffiliateModal from './components/AffiliateModal'
import CartDrawer from './components/CartDrawer'
import ChatModal from './components/ChatModal'
import Footer from './components/Footer'
import Navbar from './components/Navbar'
import { AuthProvider } from './context/AuthContext'
import { CartProvider, useCart } from './context/CartContext'
import Admin from './sections/Admin'
import Afiliados from './sections/Afiliados'
import Contacto from './sections/Contacto'
import Cuenta from './sections/Cuenta'
import CrearTienda from './sections/CrearTienda'
import Home from './sections/Home'
import HojaRuta from './sections/HojaRuta'
import Marketplace from './sections/Marketplace'
import Mensajes from './sections/Mensajes'
import Pedidos from './sections/Pedidos'
import Nosotros from './sections/Nosotros'
import Planes from './sections/Planes'
import Tiendas from './sections/Tiendas'

const vistas = {
  inicio: Home,
  marketplace: Marketplace,
  crear: CrearTienda,
  afiliados: Afiliados,
  planes: Planes,
  tiendas: Tiendas,
  nosotros: Nosotros,
  ruta: HojaRuta,
  contacto: Contacto,
  cuenta: Cuenta,
  mensajes: Mensajes,
  pedidos: Pedidos,
  admin: Admin,
}

function Shell() {
  const inicial = window.location.hash.replace('#', '')
  const [seccion, setSeccion] = useState(vistas[inicial] ? inicial : 'inicio')
  const [chat, setChat] = useState(null)
  const [afiliado, setAfiliado] = useState(null)
  const cart = useCart()

  useEffect(() => {
    function alCambiarHash() {
      const id = window.location.hash.replace('#', '')
      if (vistas[id]) setSeccion(id)
    }
    window.addEventListener('hashchange', alCambiarHash)
    return () => window.removeEventListener('hashchange', alCambiarHash)
  }, [])

  useEffect(() => {
    const hash = `#${seccion}`
    const siguiente = `${window.location.pathname}${window.location.search}${hash}`
    if (`${window.location.pathname}${window.location.search}${window.location.hash}` !== siguiente) {
      window.history.replaceState(null, '', siguiente)
    }
    window.scrollTo({ top: 0, behavior: 'smooth' })
  }, [seccion])

  useEffect(() => {
    const bloqueado = cart.open || chat || afiliado
    document.body.style.overflow = bloqueado ? 'hidden' : ''
    return () => {
      document.body.style.overflow = ''
    }
  }, [cart.open, chat, afiliado])

  const Vista = vistas[seccion] || Home

  return (
    <div className="min-h-screen">
      <Navbar seccion={seccion} onNavigate={setSeccion} />
      <main>
        <Vista
          onNavigate={setSeccion}
          onAdd={cart.add}
          onChat={setChat}
          onAffiliate={setAfiliado}
        />
      </main>
      <Footer onNavigate={setSeccion} />
      <CartDrawer onNavigate={setSeccion} />
      {chat && (
        <ChatModal
          producto={chat.producto}
          tienda={chat.tienda}
          conversacionId={chat.conversacionId}
          onClose={() => setChat(null)}
          onNavigate={setSeccion}
        />
      )}
      {afiliado && <AffiliateModal producto={afiliado} onClose={() => setAfiliado(null)} onNavigate={setSeccion} />}
    </div>
  )
}

export default function App() {
  return (
    <AuthProvider>
      <CartProvider>
        <Shell />
      </CartProvider>
    </AuthProvider>
  )
}
