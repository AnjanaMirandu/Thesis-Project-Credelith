import { Link } from 'react-router-dom'
import { ProgrammeEntry } from '../lib/education'
import { t, useLanguage } from '../lib/i18n'
import { studyRequestLink } from '../lib/studyOptions'
import { Icon } from './WorkspaceUI'

export default function RequestDocumentLink({programme,existingStudies=false}:{programme:ProgrammeEntry;existingStudies?:boolean}) {
  const language=useLanguage()
  return <Link className="primary-link programme-request-button" to={studyRequestLink(programme)} aria-label={t(existingStudies?'Request proof of existing studies for {programme}':'Request a document for {programme}',{programme:language==='lt'?programme.nameLt:programme.name})}><Icon name="record"/><span>{t(existingStudies?'Request proof of existing studies':'Request a document')}</span><Icon name="arrow"/></Link>
}
