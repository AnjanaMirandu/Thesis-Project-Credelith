import {useId,useState} from 'react'
import {sharingMessage} from '../lib/sharing'
import {t,useLanguage} from '../lib/i18n'

export default function SharingMessage({url,expiresAt,singleUse}:{url:string;expiresAt:string;singleUse:boolean}) {
  useLanguage()
  const id=useId(),[edited,setEdited]=useState<string|null>(null),[status,setStatus]=useState('')
  const message=edited??sharingMessage(url,expiresAt,singleUse)
  async function copy(){
    try {await navigator.clipboard.writeText(message);setStatus('Message copied. You can paste it into your own email or message.')}
    catch {setStatus('Select and copy the message below. Automatic copying is unavailable.')}
  }
  return <details className="sharing-message">
    <summary>{t('Prepare a sharing message')}</summary>
    <p>{t('This message contains your private sharing link. Send it only to your intended recipient.')}</p>
    <label htmlFor={id}>{t('Message you can edit')}<textarea id={id} rows={8} maxLength={4000} value={message} onChange={event=>{setEdited(event.target.value);setStatus('')}}/></label>
    <button type="button" className="secondary-link" disabled={!message.trim()} onClick={copy}>{t('Copy sharing message')}</button>
    {status&&<p role="status">{t(status)}</p>}
  </details>
}
