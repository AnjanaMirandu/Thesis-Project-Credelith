import type {ProgrammeEntry} from '../lib/education'
import {t,useLanguage} from '../lib/i18n'
import AdmissionsGuide from './AdmissionsGuide'
import RequestDocumentLink from './RequestDocumentLink'

export default function ProgrammeNextSteps({programme}:{programme:ProgrammeEntry}) {
  useLanguage()
  return <section id="programme-documents" className="portal-detail-panel">
    <p className="eyebrow">{t('Choose your next step')}</p>
    <h2>{t('Apply or request a document')}</h2>
    <div className="programme-next-steps">
      <article>
        <h3>{t('Want to study this programme?')}</h3>
        <p>{t('Check the requirements and apply on the university’s website. The university reviews your application and makes the admission decision.')}</p>
        <AdmissionsGuide institutionCode={programme.institutionCode} actionLabel="Apply on the university website"/>
      </article>
      <article>
        <h3>{t('Already studying or graduated?')}</h3>
        <p>{t('Ask your platform administrator for a qualification record or enrolment confirmation for your existing studies. After review, an issued document appears in your credential wallet.')}</p>
        <RequestDocumentLink programme={programme} existingStudies/>
        <p className="study-note">{t('Document requests are for records you already hold. They are not admission applications and are reviewed by your platform administrator.')}</p>
      </article>
    </div>
  </section>
}
