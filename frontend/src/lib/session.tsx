import { createContext, useCallback, useContext, useEffect, useState, ReactNode } from 'react'
import api, { TOKEN_KEY, SESSION_EVENT } from './api'

type User = { id: string; email: string; role: 'admin' | 'student' }
const Context = createContext<{ user: User | null; loading: boolean; refresh: () => Promise<User | null>; logout: () => void }>({ user: null, loading: true, refresh: async () => null, logout() {} })
export function SessionProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null)
  const [loading, setLoading] = useState(Boolean(localStorage.getItem(TOKEN_KEY)))
  const refresh = useCallback(async () => {
    if (!localStorage.getItem(TOKEN_KEY)) { setUser(null); setLoading(false); return null }
    setLoading(true)
    try { const { data } = await api.get('/api/student/me'); setUser(data); return data as User }
    catch { setUser(null); return null }
    finally { setLoading(false) }
  }, [])
  useEffect(() => {
    refresh()
    const changed = () => { if (!localStorage.getItem(TOKEN_KEY)) setUser(null); else refresh() }
    window.addEventListener(SESSION_EVENT, changed)
    return () => window.removeEventListener(SESSION_EVENT, changed)
  }, [refresh])
  const logout = () => { localStorage.removeItem(TOKEN_KEY); setUser(null) }
  return <Context.Provider value={{ user, loading, refresh, logout }}>{children}</Context.Provider>
}
export const useSession = () => useContext(Context)
