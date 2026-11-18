import { t, useLanguage } from '../lib/i18n'
import { Icon } from './WorkspaceUI'

export default function SharingPreview() {
  useLanguage()
  return <aside className="home-sharing-preview" aria-labelledby="sharing-preview-title">
    <div className="sharing-preview-heading">
      <p className="sharing-preview-kicker"><Icon name="shield"/>{t('Sharing preview')}</p>
      <h2 id="sharing-preview-title">{t('Share the qualification.')}</h2>
      <p>{t('Keep personal details private.')}</p>
    </div>
    <div className="sharing-preview-body">
      <div className="preview-record-heading">
        <span className="preview-record-icon"><Icon name="record"/></span>
        <div><strong>{t('Academic credential')}</strong><span>{t('Recipient preview')}</span></div>
      </div>
      <dl className="preview-shared-fields">
        {['Degree','Programme'].map(field=><div key={field}>
          <dt>{t(field)}</dt>
          <dd><svg aria-hidden="true" viewBox="0 0 20 20" fill="none"><circle cx="10" cy="10" r="8"/><path d="m6.5 10 2.25 2.25 4.75-4.75"/></svg>{t('Shared')}</dd>
        </div>)}
      </dl>
      <div className="preview-private-fields">
        <div className="preview-private-heading">
          <svg aria-hidden="true" viewBox="0 0 24 24" fill="none"><rect x="5" y="10" width="14" height="11" rx="3"/><path d="M8 10V7a4 4 0 0 1 8 0v3M12 14v3"/></svg>
          <strong>{t('Personal details')}</strong><span>{t('Private')}</span>
        </div>
        <p>{t('Full name')}<span aria-hidden="true"> · </span>{t('Student ID')}</p>
      </div>
    </div>
    <div className="sharing-preview-footer"><Icon name="shield"/><p>{t('Only selected details reach your recipient.')}</p></div>
  </aside>
}
