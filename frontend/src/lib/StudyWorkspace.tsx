import {createContext,Dispatch,ReactNode,SetStateAction,useContext,useState} from 'react'
import type {PlanEntry} from './studyPlan'
import {EducationCatalogue,isSupportedUniversity,ProgrammeEntry} from './education'

type State<T>=[T,Dispatch<SetStateAction<T>>]
type Workspace={entries:State<PlanEntry[]>;remember:State<boolean>;ready:State<boolean>;storageError:State<string>;comparison:State<string[]>}
export const StudyWorkspaceContext=createContext<Workspace|null>(null)
export function StudyWorkspaceProvider({children}:{children:ReactNode}) {
  const entries=useState<PlanEntry[]>([]),remember=useState(false),ready=useState(false),storageError=useState(''),comparison=useState<string[]>([])
  return <StudyWorkspaceContext.Provider value={{entries,remember,ready,storageError,comparison}}>{children}</StudyWorkspaceContext.Provider>
}
export function useStudyComparison(data:EducationCatalogue) {
  const context=useContext(StudyWorkspaceContext),local=useState<string[]>([])
  const [keys,setKeys]=context?.comparison||local
  const institutions=new Set(data.institutions.filter(isSupportedUniversity).map(i=>i.code))
  const supported=data.programmes.filter(p=>institutions.has(p.institutionCode)&&p.studyType==='University studies')
  const key=(p:ProgrammeEntry)=>`${p.institutionCode}:${p.code}`
  const selected=keys.flatMap(id=>{const p=supported.find(p=>key(p)===id);return p?[p]:[]}).slice(0,3)
  function toggle(programme:ProgrammeEntry) {
    if(!supported.some(p=>key(p)===key(programme)))return
    setKeys(current=>current.includes(key(programme))?current.filter(id=>id!==key(programme)):current.length<3?[...current,key(programme)]:current)
  }
  return {selected,has:(p:ProgrammeEntry)=>selected.some(item=>key(item)===key(p)),toggle,clear:()=>setKeys([]),full:selected.length>=3}
}
