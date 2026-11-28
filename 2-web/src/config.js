const local = 'http://localhost:3000/api'
export const API_URL = import.meta.env.VITE_API_URL || (import.meta.env.DEV ? local : '/api')
