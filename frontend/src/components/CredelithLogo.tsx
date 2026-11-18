import { t, useLanguage } from '../lib/i18n'

export default function CredelithLogo({ tagline = true }: { tagline?: boolean }) {
  useLanguage()
  return <>
    <img className="brand-emblem" src="/brand/credelith-layered-mark.png" width="54" height="54" alt="" aria-hidden="true" decoding="async"/>
    <span className="brand-copy"><strong className="brand-wordmark">Credelith</strong>{tagline && <small>{t('Your qualifications. Your control.')}</small>}</span>
  </>
}
