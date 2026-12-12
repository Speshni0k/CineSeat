import { createContext, useCallback, useContext, useEffect, useState } from 'react'
import { api, loadAuth, saveAuth, setUnauthorizedHandler } from './api'

const AuthContext = createContext(null)

export function AuthProvider({ children }) {
  const [auth, setAuth] = useState(loadAuth)

  const logout = useCallback(() => {
    saveAuth(null)
    setAuth(null)
  }, [])

  useEffect(() => { setUnauthorizedHandler(logout) }, [logout])

  // Log out exactly when the token expires.
  useEffect(() => {
    if (!auth) return
    const ms = new Date(auth.expiresAt) - new Date()
    const t = setTimeout(logout, Math.min(ms, 2 ** 31 - 1))
    return () => clearTimeout(t)
  }, [auth, logout])

  const signIn = async (path, body) => {
    const res = await api(path, { method: 'POST', body })
    saveAuth(res)
    setAuth(res)
    return res
  }

  return (
    <AuthContext.Provider
      value={{
        user: auth?.user ?? null,
        login: (email, password) => signIn('/api/auth/login', { email, password }),
        register: (email, password, displayName) => signIn('/api/auth/register', { email, password, displayName }),
        logout,
      }}
    >
      {children}
    </AuthContext.Provider>
  )
}

// eslint-disable-next-line react-refresh/only-export-components
export const useAuth = () => useContext(AuthContext)
