import { createServer as createViteServer } from 'vite'

// These tests load modules in Node; browser sockets and dependency scans are unused.
export function createServer(options) {
  return createViteServer({
    ...options,
    optimizeDeps: { ...options.optimizeDeps, noDiscovery: true, include: [] },
    server: { ...options.server, ws: false },
  })
}
