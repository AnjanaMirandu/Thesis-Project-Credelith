import test from 'node:test'
import assert from 'node:assert/strict'
import { createServer } from './helpers/server.mjs'

test('session failures only invalidate the account that made the failed request', async suite => {
  const saved = new Map()
  const events = []
  const previousStorage = globalThis.localStorage, previousWindow = globalThis.window
  globalThis.localStorage = { getItem: key => saved.get(key) || null, removeItem: key => saved.delete(key), setItem: (key, value) => saved.set(key, value) }
  globalThis.window = { dispatchEvent: event => events.push(event.type) }
  const server = await createServer({ configFile: false, server: { middlewareMode: true, hmr: false, watch: null }, appType: 'custom' })
  try {
    const { default: api, TOKEN_KEY, SESSION_EVENT } = await server.ssrLoadModule('/src/lib/api.ts')
    await suite.test('a delayed rejection from an earlier login cannot sign out the new account', async () => {
      saved.set(TOKEN_KEY, 'earlier-session')
      let failedConfig, rejectRequest
      api.defaults.adapter = config => { failedConfig = config; return new Promise((_, reject) => { rejectRequest = reject }) }
      const request = api.get('/api/student/credentials')
      const rejected = assert.rejects(request)
      while (!rejectRequest) await new Promise(resolve => setImmediate(resolve))
      assert.equal(failedConfig.headers.Authorization, 'Bearer earlier-session')
      saved.set(TOKEN_KEY, 'new-session')
      rejectRequest({ config: failedConfig, response: { status: 401 } })
      await rejected
      assert.equal(saved.get(TOKEN_KEY), 'new-session')
      assert.deepEqual(events, [])
    })
    await suite.test('an invalid current login is cleared and the application is notified', async () => {
      api.defaults.adapter = async config => { throw { config, response: { status: 401 } } }
      saved.set(TOKEN_KEY, 'current-session')
      await assert.rejects(api.get('/api/student/credentials'))
      assert.equal(saved.has(TOKEN_KEY), false)
      assert.deepEqual(events, [SESSION_EVENT])
    })
    await suite.test('incorrect login credentials and unavailable public links do not clear a current session', async () => {
      saved.set(TOKEN_KEY, 'valid-session')
      for (const url of ['/api/auth/login', '/api/public/verify/fixture']) await assert.rejects(api.post(url, {}))
      assert.equal(saved.get(TOKEN_KEY), 'valid-session')
      assert.deepEqual(events, [SESSION_EVENT])
    })
  } finally { await server.close(); globalThis.localStorage = previousStorage; globalThis.window = previousWindow }
})
