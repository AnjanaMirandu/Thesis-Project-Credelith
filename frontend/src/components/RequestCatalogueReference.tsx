import { CatalogueReference } from '../lib/requests'
import { t, useLanguage } from '../lib/i18n'
import { institutionSource, programmeSource } from '../lib/catalogueLinks'

export default function RequestCatalogueReference({reference}:{reference:CatalogueReference}) {
  useLanguage()
  const source = reference.programme ? programmeSource(reference.programme.code, reference.institution.code) : institutionSource(reference.institution.code)
  return <div className="request-reference-summary"><p className="eyebrow">{t('Catalogue reference')}</p><p><strong>{reference.institution.name}</strong>{reference.programme && <> · {reference.programme.code}</>}</p>{reference.programme && <p>{t(reference.programme.level)}{reference.programme.faculty && <> · {t(reference.programme.faculty)}</>}</p>}{reference.relation==='national-curriculum' && <p>{t('School options are national curricula. Delivery at your school must be confirmed during review.')}</p>}<a href={source.href} target="_blank" rel="noopener noreferrer">{t(source.label)} ↗</a></div>
}
