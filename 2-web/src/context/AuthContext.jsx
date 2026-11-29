import { createContext, useContext, useEffect, useMemo, useState } from 'react'
import { api } from '../api'

const AuthContext = createContext(null)

export function AuthProvider({ children }) {
  const [usuario, setUsuario] = useState(null)
  const [listo, setListo] = useState(false)

  useEffect(() => {
    api('/sesion')
      .then((data) => setUsuario(data.usuario || null))
      .catch(() => setUsuario(null))
      .finally(() => setListo(true))
  }, [])

  async function registrar(datos) {
    const data = await api('/usuarios', { method: 'POST', body: datos })
    setUsuario(data.usuario)
    return data.usuario
  }

  async function entrar(datos) {
    const data = await api('/sesion', { method: 'POST', body: datos })
    setUsuario(data.usuario)
    return data.usuario
  }

  async function salir() {
    await api('/sesion', { method: 'DELETE' })
    setUsuario(null)
  }

  async function actualizar(datos) {
    const data = await api('/usuarios/yo', { method: 'PUT', body: datos })
    setUsuario(data.usuario)
    return data.usuario
  }

  const value = useMemo(
    () => ({ usuario, listo, registrar, entrar, salir, actualizar }),
    [usuario, listo]
  )

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}

export function useAuth() {
  const context = useContext(AuthContext)
  if (!context) throw new Error('useAuth debe usarse dentro de AuthProvider')
  return context
}
