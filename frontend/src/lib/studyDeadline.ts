import {t} from './i18n'

export function validDeadline(value:unknown):value is string {
  if(typeof value!=='string'||!/^\d{4}-\d\d-\d\d$/.test(value)||value<'2000-01-01'||value>'2100-12-31')return false
  const date=new Date(value+'T00:00:00Z')
  return Number.isFinite(date.getTime())&&date.toISOString().slice(0,10)===value
}

export function deadlineDays(value:string,now=new Date()) {
  if(!validDeadline(value))return null
  const today=Date.UTC(now.getFullYear(),now.getMonth(),now.getDate())
  return Math.round((Date.parse(value+'T00:00:00Z')-today)/86400000)
}

function calendarText(value:string) {
  return value.replace(/\\/g,'\\\\').replace(/\r\n|\r|\n/g,'\\n').replace(/;/g,'\\;').replace(/,/g,'\\,')
}
function foldCalendarLine(line:string) {
  let result='',bytes=0
  const encoder=new TextEncoder()
  for(const character of line){
    const size=encoder.encode(character).length
    if(bytes+size>75){result+='\r\n ';bytes=1}
    result+=character;bytes+=size
  }
  return result
}

export function deadlineCalendar(entry:{institutionCode:string;programmeCode:string;deadline?:string},programme:string,university:string,officialUrl:string,now=new Date()) {
  if(!validDeadline(entry.deadline))throw new Error('A valid personal deadline is required')
  const start=entry.deadline.replace(/-/g,'')
  const end=new Date(Date.parse(entry.deadline+'T00:00:00Z')+86400000).toISOString().slice(0,10).replace(/-/g,'')
  let guidance=''
  try {const url=new URL(officialUrl);if(url.protocol==='https:'&&!url.username&&!url.password)guidance=url.href}catch {/* The reminder works without an official link. */}
  const description=[t('Personal deadline entered by you. Confirm the date and exact cutoff time with the university.'),university,guidance,t('Credelith does not submit applications or confirm admission decisions.')].filter(Boolean).join('\n')
  return ['BEGIN:VCALENDAR','VERSION:2.0','PRODID:-//Credelith//Personal study plan//EN','CALSCALE:GREGORIAN','BEGIN:VEVENT',
    `UID:${encodeURIComponent(entry.institutionCode)}.${encodeURIComponent(entry.programmeCode)}@credelith.local`,
    'DTSTAMP:'+now.toISOString().replace(/[-:]|\.\d{3}/g,''),'DTSTART;VALUE=DATE:'+start,'DTEND;VALUE=DATE:'+end,
    'SUMMARY:'+calendarText(t('Application deadline: {programme}',{programme})),'DESCRIPTION:'+calendarText(description),'TRANSP:TRANSPARENT',
    'BEGIN:VALARM','TRIGGER:-P1D','ACTION:DISPLAY','DESCRIPTION:'+calendarText(t('Check your saved application deadline.')),'END:VALARM','END:VEVENT','END:VCALENDAR'
  ].map(foldCalendarLine).join('\r\n')+'\r\n'
}
