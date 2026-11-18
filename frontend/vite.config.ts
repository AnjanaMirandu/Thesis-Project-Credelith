import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import { createRequire } from 'node:module'
const { localApiPlugin } = createRequire(import.meta.url)('../tools/local-api-supervisor.cjs')
const proxy = { '/api': { target: 'http://127.0.0.1:4000', changeOrigin: true, proxyTimeout: 15000 } }
export default defineConfig({
  plugins: [react(), localApiPlugin()],
  server: { host: '127.0.0.1', port: 5173, strictPort: true, proxy },
  preview: { host: '127.0.0.1', port: 4173, strictPort: true, proxy }
})
