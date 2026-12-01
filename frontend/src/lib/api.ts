import axios from 'axios'

export const TOKEN_KEY = 'ppdacv.token'
export const SESSION_EVENT = 'ppdacv-session-change'
const api = axios.create({ timeout: 15000 })
api.interceptors.request.use(config => {
  const token = localStorage.getItem(TOKEN_KEY)
  const publicRequest = /\/api\/(auth\/(login|register)|public\/verify)(\/|$)/.test(config.url || '')
  if (token && !publicRequest) config.headers.Authorization = `Bearer ${token}`
  return config
})
api.interceptors.response.use(response => response, error => {
  if (error.response?.status === 401 && !/\/api\/(auth\/|public\/)/.test(error.config?.url || '')) {
    const currentToken = localStorage.getItem(TOKEN_KEY)
    if (currentToken && error.config?.headers?.Authorization === `Bearer ${currentToken}`) {
      localStorage.removeItem(TOKEN_KEY)
      window.dispatchEvent(new Event(SESSION_EVENT))
    }
  }
  return Promise.reject(error)
})
export const errorMessage = (error: any, fallback: string) => error.response?.data?.error
  || (error.code === 'ECONNABORTED' ? 'The request timed out. Please try again.' : !error.response ? 'The service is unavailable. Please try again shortly.' : fallback)
export default api
