import {admissionsCheckedOn,admissionsGuide} from '../lib/studyOptions'
import {t,useLanguage} from '../lib/i18n'
export default function AdmissionsGuide({institutionCode,actionLabel='Official admissions guide'}:{institutionCode:string;actionLabel?:string}) {
  useLanguage();const guide=admissionsGuide(institutionCode)
  if(!guide)return <p className="study-note">{t('Admissions guidance has not been verified for this institution.')}</p>
  return <div className="study-admissions"><a className="primary-link official-admissions-link" href={guide.url} target="_blank" rel="noopener noreferrer">{t(actionLabel)} ↗</a><p>{t('Guide language: {language}. Link checked: {date}.',{language:t(guide.language),date:admissionsCheckedOn})}</p><small>{t('Check current fees, deadlines and entry requirements on the university’s site. This is institution-level guidance, not a submitted application.')}</small>{guide.specialist && <p>{t('Specialist admission route. Check the institution’s conditions directly.')}</p>}{guide.notice && <p>{t(guide.notice)}</p>}</div>
}
