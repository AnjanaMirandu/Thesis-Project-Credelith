export function credentialPayload(credential: any): Record<string, unknown> {
  try {
    const value = JSON.parse(credential?.payload_json || '{}')
    return value && typeof value === 'object' && !Array.isArray(value) ? value : {}
  } catch { return {} }
}
export function privacyStats(credentials: any[], history: any[]) {
  const available = new Map<string, Set<string>>(credentials.map(credential => [credential.id, new Set(Object.keys(credentialPayload(credential)))]))
  const disclosed = new Set<string>()
  for (const event of history) {
    if (event.verification_status !== 'valid' || !Array.isArray(event.attributes)) continue
    for (const attribute of event.attributes) if (available.get(event.credential_id)?.has(attribute)) disclosed.add(JSON.stringify([event.credential_id, attribute]))
  }
  const totalAvailable = [...available.values()].reduce((count, fields) => count + fields.size, 0)
  const totalSelected = disclosed.size
  return { totalAvailable, totalSelected, totalHidden: totalAvailable - totalSelected,
    percent: totalAvailable ? Math.round(totalSelected / totalAvailable * 100) : 0,
    attributes: [...new Set([...available.values()].flatMap(fields => [...fields]))], credentialCount: credentials.length }
}
