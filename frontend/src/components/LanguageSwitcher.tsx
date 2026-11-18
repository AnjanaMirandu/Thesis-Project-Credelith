import { setLanguage, t, useLanguage } from '../lib/i18n'

export default function LanguageSwitcher() {
  const language = useLanguage()
  return <div className="language-switcher" role="group" aria-label={t('Interface language')}>
    <button type="button" lang="en" title="English" aria-label="English" aria-pressed={language === 'en'} onClick={() => setLanguage('en')}>EN</button>
    <button type="button" lang="lt" title="Lietuvių" aria-label="Lietuvių" aria-pressed={language === 'lt'} onClick={() => setLanguage('lt')}>LT</button>
  </div>
}
