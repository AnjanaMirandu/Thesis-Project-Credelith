import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import { createRequire } from 'node:module'
const { localApiPlugin } = createRequire(import.meta.url)('../tools/local-api-supervisor.cjs')
const proxy = { '/api': { target: 'http://127.0.0.1:4000', changeOrigin: true, proxyTimeout: 15000 } }
export default defineConfig({
  plugins: [react(), localApiPlugin()],
  build: {
    rollupOptions: {
      output: {
        manualChunks(id) {
          if (/\/node_modules\/(react|react-dom|react-router|react-router-dom|scheduler)\//.test(id.replace(/\\/g, '/'))) return 'react-vendor'
        }
      }
    }
  },
  server: { host: '127.0.0.1', port: 5173, strictPort: true, proxy },
  preview: { host: '127.0.0.1', port: 4173, strictPort: true, proxy }
})
