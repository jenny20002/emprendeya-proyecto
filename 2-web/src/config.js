const host = typeof window === 'undefined' ? 'localhost' : window.location.hostname
const local = `http://${host}:3000/api`
export const API_URL = import.meta.env.VITE_API_URL || (import.meta.env.DEV ? local : '/api')
