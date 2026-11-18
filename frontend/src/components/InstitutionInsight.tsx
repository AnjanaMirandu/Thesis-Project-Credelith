import { t, useLanguage } from '../lib/i18n'
import { insights, institutionInsight, nationalRanking } from '../lib/studyOptions'

export default function InstitutionInsight({code}:{code:string}) {
  const language=useLanguage(),profile=institutionInsight(code),national=nationalRanking(code)
  return <div className="institution-insight">
    <div className="study-ranking">{national ? <><strong>{t('Lithuania #{position}',{position:national.position})}</strong><span>{t('Universities · overall')}</span><a href={insights.nationalSource} target="_blank" rel="noopener noreferrer">{t('Reitingai {year} · ranking source',{year:insights.rankingYear})} ↗</a></> : <strong className="rank-unverified">{t('National position not verified')}</strong>}</div>
    {profile && <div className="study-benefit"><strong>{t('What the institution offers')}</strong><p>{profile[language]}</p><a href={profile.source} target="_blank" rel="noopener noreferrer">{t('Institution-reported feature · source')} ↗</a></div>}
  </div>
}
