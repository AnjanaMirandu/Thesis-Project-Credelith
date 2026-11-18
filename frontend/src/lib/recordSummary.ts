import {fieldName,formatDate} from './workspace'
import {getLanguage,t} from './i18n'
import {sharingReceipt,SharedLink,currentLinkStatus} from './sharing'

function escapeHtml(value:unknown) {
  return String(value??'').replace(/[&<>"']/g,character=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[character]!))
}

export function recordSummaryHtml(link:SharedLink,now=new Date().toISOString()) {
  const receipt=sharingReceipt(link,now)
  const labels:Record<string,string>={active:'Active',cancelled:'Cancelled',expired:'Link expired',used:'Used',revoked:'Credential revoked',credential_expired:'Credential expired',unavailable:'Unavailable'}
  const rows=receipt.selectedAttributes.map(attribute=>`<div><dt>${escapeHtml(fieldName(attribute.name))}</dt><dd>${escapeHtml(attribute.value)}</dd></div>`).join('')
  return `<!doctype html><html lang="${getLanguage()}"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta http-equiv="Content-Security-Policy" content="default-src 'none'; style-src 'unsafe-inline'"><title>${escapeHtml(t('Credelith record summary'))}</title><style>
    @page{size:A4;margin:18mm}*{box-sizing:border-box}body{font:14px/1.6 Arial,sans-serif;color:#203746;background:#fff;margin:32px auto;padding:0 24px;max-width:760px}h1{font-size:26px;margin-bottom:6px}h2{font-size:18px}p{overflow-wrap:anywhere}.brand{color:#087b87;font-weight:bold;font-size:20px}.notice{border:1px solid #c5d7df;padding:14px;border-radius:8px}dl{margin:24px 0}dl>div{padding:12px 0;border-bottom:1px solid #dce6ea;break-inside:avoid}dt{font-size:12px;color:#526570}dd{margin:4px 0 0;font-weight:bold;overflow-wrap:anywhere;white-space:pre-wrap}.meta{font-size:12px;color:#526570}@media print{body{padding:0;margin:0;max-width:none}}
    </style></head><body><p class="brand">Credelith</p><h1>${escapeHtml(t('Credelith record summary'))}</h1>
    <p class="notice">${escapeHtml(t('A snapshot of selected details, not an official university diploma or independent signature verification. Printed copies do not update when a record changes.'))}</p>
    <p class="meta">${escapeHtml(t('Summary created'))}: ${escapeHtml(formatDate(now,true))}<br>${escapeHtml(t('Sharing link status at export'))}: ${escapeHtml(t(labels[currentLinkStatus(link,Date.parse(now))]||'Unavailable'))}</p>
    <h2>${escapeHtml(t('Selected information'))}</h2><dl>${rows}</dl>
    <p class="meta">${escapeHtml(t('Selection receipt reference'))}: ${escapeHtml(receipt.receiptId)}</p>
    <p>${escapeHtml(t('This summary contains only the saved selection. It does not include the sharing link or access token.'))}</p></body></html>`
}

export function printRecordSummary(link:SharedLink) {
  const popup=window.open('','_blank')
  if(!popup)throw new Error('Print window blocked')
  popup.opener=null
  popup.document.open()
  popup.document.write(recordSummaryHtml(link))
  popup.document.close()
  popup.focus()
  window.setTimeout(()=>{if(!popup.closed)popup.print()},150)
}
