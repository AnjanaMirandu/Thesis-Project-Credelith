import publishedLinks from '../data/catalogue-links.json'

type InstitutionLinks = { record?: string; programmes?: string }
type ProgrammeLink = { institutionCode: string; url: string }
type SourceChoice = { href: string; label: string; kind: 'record' | 'list' | 'dataset' }
const institutions = publishedLinks.institutions as Record<string, InstitutionLinks>
const programmes = publishedLinks.programmes as Record<string, ProgrammeLink>
export const institutionDataset = 'https://data.gov.lt/datasets/2024/'
export const programmeDataset = 'https://data.gov.lt/datasets/3918/'

// Keep the original API URLs in the dated source snapshot. Browser links use
// verified human-readable register pages, or an honestly labelled dataset.
export function institutionSource(code: string): SourceChoice {
  const href = institutions[code]?.record
  return href ? { href, label: 'Institution record (AIKOS)', kind: 'record' }
    : { href: institutionDataset, label: 'Institution dataset', kind: 'dataset' }
}

export function programmeSource(code: string, institutionCode: string): SourceChoice {
  const record = programmes[code]
  if (record?.institutionCode === institutionCode) return { href: record.url, label: 'Programme record (AIKOS)', kind: 'record' }
  const list = institutions[institutionCode]?.programmes
  if (list) return { href: list, label: 'Institution programmes (AIKOS)', kind: 'list' }
  return { href: programmeDataset, label: 'Programme dataset', kind: 'dataset' }
}

export function browserSourceUrl(source: string): string {
  try {
    const url = new URL(source)
    if (url.hostname === 'get.data.gov.lt') {
      if (url.pathname.startsWith('/datasets/gov/lsd/svietimo_istaigos/')) return institutionDataset
      if (url.pathname.startsWith('/datasets/gov/nsa/smpkr/')) return programmeDataset
    }
  } catch { /* Existing attributed non-API links keep their supplied value. */ }
  return source
}
