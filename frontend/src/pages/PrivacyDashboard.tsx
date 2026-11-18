import { t, useLanguage } from '../lib/i18n'
import { Link } from 'react-router-dom'
import { privacyStats, credentialPayload } from '../lib/privacy'
import { credentialTitle, fieldName, useWorkspaceData } from '../lib/workspace'
import { EmptyState, Icon, LoadState, Metric, RefreshButton, WorkspaceHeader } from '../components/WorkspaceUI'

export default function PrivacyDashboard() {
  useLanguage()
  const { credentials, history, loading, error, refresh } = useWorkspaceData('student')
  const stats = privacyStats(credentials, history)
  return <div className="workspace">
    <WorkspaceHeader eyebrow={t("Personal control")} title={t("Privacy overview")} description={t("Visibility into the attributes disclosed through successful verification checks.")}><RefreshButton loading={loading} onClick={refresh}/></WorkspaceHeader>
    <LoadState loading={loading} error={t(error)} retry={refresh}/>
    {!loading && !error && <>
      <div className="metrics-grid privacy-metrics"><Metric label={t("Available attributes")} value={stats.totalAvailable} detail={t('Across {count} credentials',{count:credentials.length})} icon="record"/><Metric label={t("Disclosed attributes")} value={stats.totalSelected} detail={t("Unique fields in successful checks")} icon="activity"/><Metric label={t("Not disclosed")} value={stats.totalHidden} detail={t("No successful disclosure recorded here")} icon="shield" tone="teal"/></div>
      <div className="dashboard-columns">
        <section className="workspace-panel"><div className="panel-heading"><div><p className="eyebrow">{t("Attribute visibility")}</p><h2>{t("Disclosure by credential")}</h2></div></div>
          {credentials.length === 0 ? <EmptyState title={t("No credentials yet")}>{t("Disclosure totals become available when a credential is issued.")}</EmptyState> : <div className="privacy-records">{credentials.map(credential => {
            const recordStats = privacyStats([credential], history)
            const disclosed = new Set(history.filter(event => event.credential_id === credential.id && event.verification_status === 'valid').flatMap(event => event.attributes || []))
            return <div className="privacy-record" key={credential.id}><div className="privacy-record-heading"><Link to={`/student/credentials/${credential.id}`}>{credentialTitle(credential)}</Link><span>{t('{selected} / {available} disclosed',{selected:recordStats.totalSelected,available:recordStats.totalAvailable})}</span></div><div className="disclosure-progress light-progress"><span style={{ width: `${recordStats.percent}%` }}/></div><ul className="attribute-tags">{Object.keys(credentialPayload(credential)).map(attribute => <li className={disclosed.has(attribute) ? 'attribute-disclosed' : ''} key={attribute}><span aria-hidden="true">{disclosed.has(attribute) ? '✓' : '−'}</span>{fieldName(attribute)}<span className="sr-only">: {disclosed.has(attribute) ? t("disclosed") : t("not disclosed")}</span></li>)}</ul></div>
          })}</div>}
        </section>
        <aside className="privacy-feature"><div className="feature-icon"><Icon name="shield"/></div><p className="eyebrow">{t("Unique disclosure rate")}</p><div className="privacy-percentage">{stats.percent}<span>%</span></div><h2>{t("Clear visibility.")}</h2><p>{stats.totalAvailable ? t('{selected} of {available} credential attributes have been disclosed at least once.',{selected:stats.totalSelected,available:stats.totalAvailable}) : t("No attribute disclosures are available yet.")}</p><p className="privacy-method">{t("Each field is counted once per credential. Repeated checks do not increase the rate. This overview covers activity recorded on this platform.")}</p><Link to="/student/history">{t("Review verification history") + " "}<Icon name="arrow"/></Link></aside>
      </div>
    </>}
  </div>
}
