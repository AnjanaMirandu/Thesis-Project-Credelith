import { createContext, useCallback, useContext, useEffect, useRef, useState, ReactNode } from 'react'
import api, { TOKEN_KEY, SESSION_EVENT } from './api'

type User = { id: string; email: string; role: 'admin' | 'student' }
const Context = createContext<{ user: User | null; loading: boolean; refresh: () => Promise<User | null>; logout: () => void }>({ user: null, loading: true, refresh: async () => null, logout() {} })
export function SessionProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null)
  const [loading, setLoading] = useState(Boolean(localStorage.getItem(TOKEN_KEY)))
  const generation = useRef(0)
  const refresh = useCallback(async () => {
    const request = ++generation.current
    const token = localStorage.getItem(TOKEN_KEY)
    if (!token) { setUser(null); setLoading(false); return null }
    setLoading(true)
    try {
      const { data } = await api.get('/api/student/me')
      if (request !== generation.current || localStorage.getItem(TOKEN_KEY) !== token) return null
      setUser(data); return data as User
    }
    catch { if (request === generation.current && localStorage.getItem(TOKEN_KEY) === token) setUser(null); return null }
    finally { if (request === generation.current && localStorage.getItem(TOKEN_KEY) === token) setLoading(false) }
  }, [])
  useEffect(() => {
    refresh()
    const changed = () => { void refresh() }
    const stored = (event: StorageEvent) => { if (event.key === TOKEN_KEY || event.key === null) void refresh() }
    window.addEventListener(SESSION_EVENT, changed)
    window.addEventListener('storage', stored)
    return () => { generation.current++; window.removeEventListener(SESSION_EVENT, changed); window.removeEventListener('storage', stored) }
  }, [refresh])
  const logout = () => { generation.current++; localStorage.removeItem(TOKEN_KEY); setUser(null); setLoading(false) }
  return <Context.Provider value={{ user, loading, refresh, logout }}>{children}</Context.Provider>
}
export const useSession = () => useContext(Context)
