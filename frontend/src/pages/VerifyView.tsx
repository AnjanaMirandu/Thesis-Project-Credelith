import { t, useLanguage } from '../lib/i18n'
import { useEffect, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import api, { errorMessage } from '../lib/api'
import { formatDate } from '../lib/workspace'
import { Icon } from '../components/WorkspaceUI'
import RecipientPreview from '../components/RecipientPreview'

type Result = { credentialId: string; disclosures: { attribute_name: string; attribute_value: string }[]; valid: boolean; revocationReason?: string; checkedAt: string }
export default function VerifyView() {
  useLanguage()
  const { token } = useParams()
  const [result, setResult] = useState<Result | null>(null), [error, setError] = useState('')
  useEffect(() => {
    const controller = new AbortController(); setResult(null); setError('')
    if (!token) { setError('The sharing link is incomplete.'); return }
    api.get(`/api/public/verify/${encodeURIComponent(token)}`, {signal:controller.signal}).then(response => { if (!controller.signal.aborted) setResult(response.data) })
      .catch(failure => { if (!controller.signal.aborted) setError(errorMessage(failure, 'This sharing link is not available.')) })
    return () => controller.abort()
  }, [token])
  return <div className="verification-page">
    <p className="eyebrow">{t("Shared academic record")}</p><h1>{error ? t("Link unavailable") : result ? result.valid ? t("Selected information, clearly shared.") : t("Record unavailable") : t("Checking sharing access…")}</h1>
    {error ? <div className="verification-message" role="alert"><Icon name="clock"/><h2>{t("This link cannot be opened")}</h2><p>{t(error)}</p><p>{t("No credential attributes are displayed.")}</p></div> : !result ? <div className="loading-workspace" role="status">{t("Checking the link and credential record…")}</div> : <>
      <div className={`verification-result ${result.valid ? 'result-available' : 'result-unavailable'}`}><Icon name="shield"/><div><strong>{result.valid ? t("Platform record available") : t("Platform record is not available for sharing")}</strong><span>{t("Checked") + " "}{formatDate(result.checkedAt, true)}</span></div></div>
      {result.valid ? <RecipientPreview disclosures={result.disclosures}/> : <div className="verification-message"><p>{t(result.revocationReason || 'The credential may have expired or been revoked.')}</p><p>{t("No attributes disclosed.")}</p></div>}
      <section className="verification-scope"><h2>{t("What this result confirms")}</h2><p>{result.valid ? t("The link was available and the stored credential was neither expired nor revoked at the time of this check.") : t("The stored credential did not pass the platform’s availability checks.")}</p><p>{t("This is a platform record check. The university’s signature and institutional identity have not been independently verified, and this result does not establish the holder’s identity.")}</p><details><summary>{t("Record reference")}</summary><p>{result.credentialId}</p></details></section>
    </>}
    <Link className="text-link" to="/">{t("Return to Credelith") + " "}<Icon name="arrow"/></Link>
  </div>
}
