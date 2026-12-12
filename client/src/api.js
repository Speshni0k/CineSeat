const BASE = (import.meta.env.VITE_API_URL || 'http://localhost:5080').replace(/\/$/, '')
const TOKEN_KEY = 'cineseat.auth'

// sessionStorage: the login ends when the tab closes, and other sites can never read it.
export function loadAuth() {
  try {
    const auth = JSON.parse(sessionStorage.getItem(TOKEN_KEY))
    return auth && new Date(auth.expiresAt) > new Date() ? auth : null
  } catch {
    return null
  }
}
export const saveAuth = (auth) =>
  auth ? sessionStorage.setItem(TOKEN_KEY, JSON.stringify(auth)) : sessionStorage.removeItem(TOKEN_KEY)

export class ApiError extends Error {
  constructor(status, message, fields) {
    super(message)
    this.status = status
    this.fields = fields || {}
  }
}

let onUnauthorized = () => {}
export const setUnauthorizedHandler = (fn) => { onUnauthorized = fn }

export async function api(path, { method = 'GET', body } = {}) {
  const headers = {}
  const auth = loadAuth()
  if (auth) headers.Authorization = `Bearer ${auth.token}`
  if (body !== undefined) headers['Content-Type'] = 'application/json'

  let res
  try {
    res = await fetch(BASE + path, { method, headers, body: body === undefined ? undefined : JSON.stringify(body) })
  } catch {
    throw new ApiError(0, 'Cannot reach the server. Check your connection and try again.')
  }
  if (res.status === 204) return null
  const data = await res.json().catch(() => null)
  if (res.ok) return data

  if (res.status === 401 && auth) onUnauthorized()
  // ASP.NET returns RFC 7807 problem details; validation errors come in `errors`.
  const fields = {}
  for (const [k, v] of Object.entries(data?.errors || {})) fields[k.toLowerCase()] = v[0]
  const message = data?.detail || Object.values(fields)[0] || data?.title || 'Something went wrong. Please try again.'
  throw new ApiError(res.status, message, fields)
}
