import { API_URL } from './config'

export async function api(path, { method = 'GET', body } = {}) {
  const response = await fetch(`${API_URL}${path}`, {
    method,
    credentials: 'include',
    headers: body ? { 'Content-Type': 'application/json' } : undefined,
    body: body ? JSON.stringify(body) : undefined,
  })

  let data = null
  try {
    data = await response.json()
  } catch {
    data = null
  }

  if (!response.ok) {
    throw new Error(data?.error || 'No se pudo conectar con EmprendeYa')
  }

  return data
}

export async function subirImagen(archivo) {
  const form = new FormData()
  form.append('imagen', archivo)
  const response = await fetch(`${API_URL}/imagenes`, { method: 'POST', body: form, credentials: 'include' })
  let data = null
  try {
    data = await response.json()
  } catch {
    data = null
  }
  if (!response.ok) {
    throw new Error(data?.error || 'No se pudo subir la imagen')
  }
  return data
}
