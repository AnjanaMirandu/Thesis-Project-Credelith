import { useEffect, useRef } from 'react'

export function useRefreshOnReturn(refresh: () => void) {
  const latest = useRef(refresh)
  latest.current = refresh
  useEffect(() => {
    const returned = () => { if (document.visibilityState !== 'hidden') latest.current() }
    window.addEventListener('focus', returned)
    window.addEventListener('pageshow', returned)
    document.addEventListener('visibilitychange', returned)
    return () => {
      window.removeEventListener('focus', returned)
      window.removeEventListener('pageshow', returned)
      document.removeEventListener('visibilitychange', returned)
    }
  }, [])
}
