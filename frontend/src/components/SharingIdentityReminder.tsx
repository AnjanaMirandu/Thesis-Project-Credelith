import {fieldName} from '../lib/workspace'
import {t,useLanguage} from '../lib/i18n'

export default function SharingIdentityReminder({fields,onRemove}:{fields:string[];onRemove:()=>void}) {
  useLanguage()
  if(!fields.length)return null
  return <aside className="notice identity-reminder" aria-label={t('Check your identity details')}>
    <div role="status"><strong>{t('Does your recipient need these identity details?')}</strong><p>{fields.map(fieldName).join(' · ')}</p><p>{t('Keep them selected only when they are needed for your purpose.')}</p></div>
    <button type="button" className="secondary-link" onClick={onRemove}>{t('Remove identity details')}</button>
  </aside>
}
