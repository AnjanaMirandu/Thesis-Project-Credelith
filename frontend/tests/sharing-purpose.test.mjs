import test from 'node:test'
import assert from 'node:assert/strict'
import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { MemoryRouter } from 'react-router-dom'
import { createServer } from './helpers/server.mjs'
import react from '@vitejs/plugin-react'

test('sharing purposes offer a valid issued record or the correct document request', async suite => {
  globalThis.localStorage = { getItem() { return null } }
  const server = await createServer({ configFile: false, plugins: [react()], server: { middlewareMode: true, hmr: false, watch: null }, appType: 'custom' })
  try {
    const sharing = await server.ssrLoadModule('/src/lib/sharing.ts')
    const { default: Recovery } = await server.ssrLoadModule('/src/components/SharingPurposeRecovery.tsx')
    const { setLanguage } = await server.ssrLoadModule('/src/lib/i18n.ts')
    const now = Date.parse('2026-12-01T10:00:00Z')
    const award = { id: 'issued-award', user_id: 'owner', payload_json: JSON.stringify({ degree: 'Bachelor of Computing', programme: 'Computing', university: 'Vilnius University', qualificationLevel: 'EQF 6', studentId: 'PRIVATE-ID' }), issued_at: '2026-11-30T10:00:00Z', expires_at: null, revoked: 0 }
    const enrolment = { ...award, id: 'enrolment', payload_json: JSON.stringify({ documentType: 'enrolment', programme: 'Computing', university: 'Vilnius University', status: 'Active' }) }
    const render = (credentials, purpose = 'degree') => renderToStaticMarkup(createElement(MemoryRouter, {}, createElement(Recovery, { credentials, purpose, now })))
    await suite.test('an enrolment or missing award never becomes a degree disclosure', () => {
      for (const payload of [{ university: 'Vilnius University' }, { degree: '' }, { degree: '  ' }, { degree: null }, { degree: 6 }, { degree: 'Bachelor', documentType: 'enrolment' }]) {
        assert.equal(sharing.sharingPurposeAvailable(payload, 'degree'), false)
        assert.deepEqual(sharing.selectedDisclosures(payload, sharing.presetSelection(payload, 'degree')), [])
      }
      const payload = JSON.parse(award.payload_json)
      assert.equal(sharing.sharingPurposeAvailable(payload, 'degree'), true)
      assert.deepEqual(sharing.selectedDisclosures(payload, sharing.presetSelection(payload, 'degree')).map(value => value.attribute_name), ['degree', 'university', 'qualificationLevel'])
    })
    await suite.test('the chooser offers only active awarded records and preserves the requested purpose', () => {
      const html = render([enrolment, award, { ...award, id: 'revoked-award', revoked: 1 }, { ...award, id: 'expired-award', expires_at: '2026-11-30T10:00:00Z' }])
      assert.match(html, /href="\/student\/credentials\/issued-award\?purpose=degree"/)
      assert.match(html, /Use this qualification record/)
      assert.doesNotMatch(html, /credentials\/(?:enrolment|revoked-award|expired-award)|PRIVATE-ID/)
    })
    await suite.test('without an issued award the recovery requests a qualification instead of another enrolment', () => {
      const html = render([enrolment])
      assert.match(html, /Your wallet has no active qualification record yet/)
      assert.match(html, /href="\/student\/requests\?type=degree"/)
      assert.doesNotMatch(html, /Use this qualification record|credentials\/enrolment/)
      assert.match(render([], 'enrolment'), /href="\/student\/requests\?type=enrolment"/)
    })
    await suite.test('record recovery and request actions are available in Lithuanian', () => {
      setLanguage('lt')
      assert.match(render([award]), /Pasirinkite išduotą kvalifikacijos įrašą/)
      assert.match(render([award]), /Naudoti šį kvalifikacijos įrašą/)
      assert.match(render([]), /Prašyti kvalifikacijos įrašo/)
      setLanguage('en')
    })
  } finally { await server.close(); delete globalThis.localStorage }
})
