import { t, useLanguage } from '../lib/i18n'
import { useEffect, useRef, useState } from 'react'
import api, { errorMessage } from '../lib/api'
import { Link, useParams, useSearchParams } from 'react-router-dom'
import { credentialPayload } from '../lib/privacy'
import { Credential, credentialStatus, credentialTitle, fieldName, formatDate, timestamp, useNow } from '../lib/workspace'
import { purposes, presetSelection, selectedDisclosures, selectedIdentityFields, sharingPurposeAvailable, SharingPurpose } from '../lib/sharing'
import { Icon, LoadState, RefreshButton, StatusBadge, WorkspaceHeader } from '../components/WorkspaceUI'
import RecipientPreview from '../components/RecipientPreview'
import SharingMessage from '../components/SharingMessage'
import SharingIdentityReminder from '../components/SharingIdentityReminder'
import SharingPurposeRecovery from '../components/SharingPurposeRecovery'
import { useRefreshOnReturn } from '../lib/useRefreshOnReturn'

export default function CredentialDetail() {
  useLanguage()
  const { id } = useParams()
  const [params] = useSearchParams()
  const requestedPurpose = params.get('purpose')
  const [credential, setCredential] = useState<Credential | null>(null)
  const [walletCredentials, setWalletCredentials] = useState<Credential[]>([])
  const [loading, setLoading] = useState(true), [error, setError] = useState(''), [revision, setRevision] = useState(0)
  const [refreshing, setRefreshing] = useState(false)
  const [selected, setSelected] = useState<Record<string, boolean>>({}), [purpose, setPurpose] = useState<SharingPurpose>('custom')
  const [expiresMinutes, setExpiresMinutes] = useState(15), [singleUse, setSingleUse] = useState(false), [generating, setGenerating] = useState(false)
  const [share, setShare] = useState<{ id: string; url: string; expiresAt: string; qr: string } | null>(null), [copied, setCopied] = useState(false)
  const [approvalMode,setApprovalMode]=useState(false),[approvalNote,setApprovalNote]=useState(''),[approvalSubmitted,setApprovalSubmitted]=useState('')
  const now = useNow()
  const generation = useRef(0)
  const createdSection=useRef<HTMLElement>(null)
  const reloadWallet = useRef<() => void>(() => {})
  useRefreshOnReturn(() => reloadWallet.current())
  useEffect(()=>{if(share?.id){createdSection.current?.scrollIntoView({behavior:'smooth',block:'start'});createdSection.current?.focus({preventScroll:true})}},[share?.id])
  useEffect(() => {
    const controller = new AbortController()
    generation.current++; setGenerating(false)
    setApprovalMode(false);setApprovalNote('');setApprovalSubmitted('')
    setLoading(true); setCredential(null); setWalletCredentials([]); setSelected({}); setPurpose('custom'); setShare(null); setError(''); setCopied(false)
    let requestNumber = 0, snapshot: string | undefined
    const reload = async () => {
      const request = ++requestNumber
      setRefreshing(true)
      try {
        const response = await api.get('/api/student/credentials', {signal:controller.signal})
        if (controller.signal.aborted || request !== requestNumber) return
        if (!Array.isArray(response.data)) throw new Error('Invalid wallet response')
        const record = response.data.find((row: Credential) => row.id === id) || null
        const nextSnapshot = JSON.stringify(record)
        if (snapshot === undefined || snapshot !== nextSnapshot) {
          generation.current++; setGenerating(false); setSelected({}); setPurpose('custom'); setShare(null); setCopied(false)
          setApprovalMode(false); setApprovalNote(''); setApprovalSubmitted('')
          if (record && (requestedPurpose === 'degree' || requestedPurpose === 'enrolment')) {
            setPurpose(requestedPurpose)
            setSelected(presetSelection(credentialPayload(record), requestedPurpose))
          }
        }
        snapshot = nextSnapshot
        setWalletCredentials(response.data); setCredential(record)
        setError(record ? '' : 'This credential is not available in your wallet.')
      } catch (failure) {
        if (!controller.signal.aborted && request === requestNumber) setError(errorMessage(failure, 'Unable to load this credential.'))
      } finally {
        if (!controller.signal.aborted && request === requestNumber) { setLoading(false); setRefreshing(false) }
      }
    }
    reloadWallet.current = () => { void reload() }
    void reload()
    return () => { controller.abort(); generation.current++; reloadWallet.current = () => {} }
  }, [id, revision, requestedPurpose])
  const payload = credentialPayload(credential)
  const purposeAvailable = sharingPurposeAvailable(payload, purpose)
  const disclosures = selectedDisclosures(payload, selected)
  const identityFields=selectedIdentityFields(disclosures)
  const withheld = Object.keys(payload).filter(key => !selected[key])
  const state = credential ? credentialStatus(credential, now) : 'unknown'
  function clearShare() { setShare(null); setCopied(false); setError('');setApprovalSubmitted('') }
  function choosePurpose(value: SharingPurpose) {
    setPurpose(value); if (value !== 'custom') setSelected(presetSelection(payload, value)); clearShare()
  }
  async function generate() {
    if (!purposeAvailable || !disclosures.length || generating || state !== 'active') return
    setGenerating(true); setError(''); setCopied(false)
    const currentGeneration = generation.current
    try {
      if(approvalMode){
        const response=await api.post('/api/sharing-approvals',{credentialId:id,attributes:disclosures.map(attribute=>attribute.attribute_name),expiresMinutes,singleUse,purpose,note:approvalNote})
        if(currentGeneration===generation.current)setApprovalSubmitted(response.data.id)
        return
      }
      const response = await api.post('/api/verification/create', { credentialId:id, attributes:disclosures.map(attribute => attribute.attribute_name), expiresMinutes, singleUse, purpose })
      if (currentGeneration !== generation.current) return
      const created = { id:response.data.id, url:window.location.origin + response.data.url, expiresAt:response.data.expiresAt, qr:'' }
      setShare(created)
      try { const qr = await import('qrcode'); const image = await qr.toDataURL(created.url); if (currentGeneration === generation.current) setShare({...created, qr:image}) }
      catch { /* The sharing link remains usable when QR generation is unavailable. */ }
    } catch (failure) { if (currentGeneration === generation.current) setError(errorMessage(failure,approvalMode?'Unable to submit sharing approval.':'Unable to create a sharing link.')) }
    finally { if (currentGeneration === generation.current) setGenerating(false) }
  }
  return <div className="workspace sharing-page">
    <Link className="text-link" to="/student/credentials">{t("← My credentials")}</Link>
    <WorkspaceHeader eyebrow={t("Selective sharing")} title={credential ? credentialTitle(credential) : t("Share a credential")} description={t("A sharing link includes exactly the attributes you choose.")}>{credential && <StatusBadge credential={credential} now={now}/>}<RefreshButton loading={loading || refreshing} onClick={() => reloadWallet.current()}/></WorkspaceHeader>
    {loading ? <LoadState loading error="" retry={() => setRevision(value => value + 1)}/> : !credential ? <LoadState loading={false} error={t(error)} retry={() => setRevision(value => value + 1)}/> : <>
      {state !== 'active' && <div className="attention-notice" role="status">{t('Sharing is unavailable for this credential ({status}).',{status:t(state === 'unknown' ? 'Check expiry' : state[0].toUpperCase()+state.slice(1))})}</div>}
      <div className="sharing-layout"><section className="sharing-editor"><fieldset disabled={generating}><legend className="sr-only">{t("Sharing selection")}</legend><div className="sharing-section-heading"><p className="eyebrow">{t("Purpose")}</p><h2>{t("What would you like to share?")}</h2></div><div className="purpose-options" role="group" aria-label={t("Sharing purpose")}>{purposes.map(option => <button type="button" key={option.id} aria-pressed={purpose === option.id} disabled={generating} aria-controls={purpose === option.id && !purposeAvailable ? 'sharing-purpose-recovery' : undefined} onClick={() => choosePurpose(option.id)}><span className="purpose-indicator" aria-hidden="true"/><span><strong>{t(option.title)}</strong><small>{t(option.detail)}</small>{!sharingPurposeAvailable(payload, option.id) && <small className="purpose-unavailable-reason">{t(option.id === 'degree' ? 'Choose or request an issued qualification record.' : 'Choose or request an issued enrolment record.')}</small>}</span></button>)}</div>
        {purpose !== 'custom' && !purposeAvailable && <SharingPurposeRecovery credentials={walletCredentials} purpose={purpose} now={now}/>}
        <div className="sharing-section-heading attribute-section-heading"><div><p className="eyebrow">{t("Your full record")}</p><h2>{t("Attribute selection")}</h2></div><span>{t('Included: {included} · withheld: {withheld}',{included:disclosures.length,withheld:withheld.length})}</span></div>
        <div className="attribute-choices">{Object.entries(payload).map(([key, value]) => <label className={`attribute-choice ${selected[key] ? 'is-selected' : ''}`} key={key}><input type="checkbox" aria-label={t('Share {field}',{field:fieldName(key)})} checked={!!selected[key]} onChange={() => { setSelected(current => ({...current, [key]:!current[key]})); setPurpose('custom'); clearShare() }}/><span><strong>{fieldName(key)}</strong><span>{typeof value === 'object' ? JSON.stringify(value) : String(value)}</span></span><small>{selected[key] ? t("Included") : t("Withheld")}</small></label>)}</div>
        <SharingIdentityReminder fields={identityFields} onRemove={()=>{setSelected(current=>({...current,...Object.fromEntries(identityFields.map(key=>[key,false]))}));setPurpose('custom');clearShare()}}/>
        <div className="sharing-access"><p className="eyebrow">{t("Access controls")}</p><div><label htmlFor="sharing-expiry">{t("Link lifetime")}<select id="sharing-expiry" value={expiresMinutes} onChange={event => { setExpiresMinutes(Number(event.target.value)); clearShare() }}><option value={15}>{t("15 minutes")}</option><option value={60}>{t("1 hour")}</option><option value={1440}>{t("24 hours")}</option></select></label><label className="single-use-control"><input type="checkbox" checked={singleUse} onChange={event => { setSingleUse(event.target.checked); clearShare() }}/><span>{t("Single-use link")}<small>{t("Available until the first access")}</small></span></label></div></div>
        <div className="sharing-approval-option"><label><input id="sharing-request-approval" type="checkbox" checked={approvalMode} onChange={event=>{setApprovalMode(event.target.checked);clearShare()}}/><span><strong>{t('Ask the host to approve this link (optional)')}</strong><small>{t('Leave this off to create your own link immediately.')}</small></span></label>{approvalMode && <label htmlFor="sharing-approval-note">{t('Message for the administrator (optional)')}<textarea id="sharing-approval-note" rows={3} maxLength={1000} value={approvalNote} onChange={event=>setApprovalNote(event.target.value)}/></label>}</div>
        {state==='active' && !disclosures.length && <p className="notice sharing-selection-help" id="sharing-selection-help" role="status">{t(purposeAvailable ? 'Select at least one detail above to enable link creation. You can also choose Degree details or Enrolment details when available.' : 'Choose an issued record above, or select individual details from this document.')}</p>}
        <button type="button" className="primary-link create-share-button" aria-describedby={state==='active' && !disclosures.length?'sharing-selection-help':undefined} disabled={generating || state !== 'active' || !purposeAvailable || !disclosures.length || !!approvalSubmitted} onClick={generate}>{t(generating?approvalMode?'Submitting…':'Creating link…':approvalMode?'Request sharing approval':'Create sharing link')}<Icon name="arrow"/></button>{approvalSubmitted && <p className="success-message" role="status">{t('Your sharing selection was sent for approval. No public link exists until the host approves it.')} <Link className="text-link" to="/student/links?review=approvals">{t('View approval status')}</Link></p>}<p className="sharing-selection-note">{t("Existing links keep their original selection. Manage them in") + " "}<Link to="/student/links">{t("Shared links")}</Link>.</p>
      </fieldset>{error && <div role="alert" className="notice notice-error">{t(error)}</div>}</section>
      <aside className="sharing-preview"><div aria-live="polite"><RecipientPreview disclosures={disclosures} preview/></div>{withheld.length > 0 && <div className="withheld-summary"><Icon name="shield"/><div><strong>{t("Stays in your wallet")}</strong><p>{withheld.map(fieldName).join(' · ')}</p></div></div>}<p className="recipient-identity-note">{t("Sharing degree details does not establish the holder’s identity. Include identity attributes only when they are required.")}</p></aside></div>
      {share && <section ref={createdSection} tabIndex={-1} className="created-share workspace-panel" aria-label={t("Created sharing link")}><div><p className="eyebrow">{t("Sharing link created")}</p><h2>{t("Ready for your recipient")}</h2><p>{t("Expires") + " "}{formatDate(share.expiresAt, true)}{singleUse ? t(" · Single use") : ''}</p><output className="share-url">{share.url}</output>{['localhost','127.0.0.1','[::1]'].includes(window.location.hostname) && <p className="notice">{t('This address works on this computer. To share with people on other devices, Credelith needs a publicly hosted address.')}</p>}<div className="share-actions"><button className="primary-link" onClick={async () => { try { await navigator.clipboard.writeText(share.url); setCopied(true) } catch { setError('Copy the displayed link to share it.') } }}>{copied ? t("Link copied") : t("Copy sharing link")}</button><Link className="secondary-link" to={`/student/links?receipt=${share.id}`}>{t("View selection receipt")}</Link></div>{copied && <span role="status" className="sr-only">{t("Sharing link copied")}</span>}{state==='active'&&timestamp(share.expiresAt)>now&&<SharingMessage key={share.id} url={share.url} expiresAt={share.expiresAt} singleUse={singleUse}/>}</div>{share.qr && <img src={share.qr} width="160" height="160" alt={t("QR code for the created sharing link")}/>}</section>}
    </>}
  </div>
}
