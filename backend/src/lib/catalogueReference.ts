import fs from 'fs';
import path from 'path';

type Institution = {code:string;name:string;alias:string;group:string;entryRole:string;source:string};
type Programme = {code:string;name:string;nameLt:string;institutionCode:string;institution:string;studyType:string;level:string;awardFamily:string;eqf:number|null;faculty:string|null;award:string|null;source:string;facultySource:string|null;awardSource:string|null;levelSource:string};
type Catalogue = {metadata:{version:number;retrievedOn:string;summary:{institutionEntries:number;programmeEntries:number}};institutions:Institution[];programmes:Programme[]};
export type CatalogueReference = {
  version:1;retrievedOn:string;relation:'institution-programme'|'national-curriculum'|'institution-only';
  institution:{code:string;name:string;alias:string;group:string;source:string};
  programme:Omit<Programme,'institutionCode'|'institution'|'studyType'>|null;
};
export class CatalogueReferenceError extends Error { constructor(public status:number,message:string){super(message)} }
let cached:{file:string;mtime:number;size:number;data:Catalogue}|null=null;
function loadCatalogue():Catalogue {
  const file=process.env.CATALOGUE_FILE || path.resolve(__dirname,'../../../frontend/public/reference/education-catalogue.json');
  try {
    const stat=fs.statSync(file);
    if(cached?.file===file && cached.mtime===stat.mtimeMs && cached.size===stat.size)return cached.data;
    const data=JSON.parse(fs.readFileSync(file,'utf8')) as Catalogue;
    if(data.metadata?.version!==1 || !Array.isArray(data.institutions) || !Array.isArray(data.programmes) || data.metadata.summary?.institutionEntries!==data.institutions.length || data.metadata.summary?.programmeEntries!==data.programmes.length)throw new Error('Incomplete catalogue');
    cached={file,mtime:stat.mtimeMs,size:stat.size,data};return data;
  } catch {throw new CatalogueReferenceError(503,'Catalogue unavailable. Enter the programme manually or try again.');}
}
export function resolveCatalogueReference(selection:unknown):CatalogueReference|null {
  if(selection===undefined || selection===null)return null;
  if(typeof selection!=='object' || Array.isArray(selection))throw new CatalogueReferenceError(400,'Choose a current catalogue institution.');
  const input=selection as Record<string,unknown>;
  if(typeof input.institutionCode!=='string' || input.institutionCode.length>100 || input.programmeCode!==undefined && input.programmeCode!==null && (typeof input.programmeCode!=='string' || input.programmeCode.length>100))throw new CatalogueReferenceError(400,'Choose a current catalogue institution.');
  const catalogue=loadCatalogue();
  const institution=catalogue.institutions.find(entry=>entry.code===input.institutionCode && entry.group==='university' && ['Institution','Foreign university branch'].includes(entry.entryRole));
  if(!institution)throw new CatalogueReferenceError(400,'Choose a current catalogue institution.');
  const programme=input.programmeCode ? catalogue.programmes.find(entry=>entry.code===input.programmeCode) : null;
  if(input.programmeCode && (!programme || programme.studyType!=='University studies' || programme.institutionCode!==institution.code))throw new CatalogueReferenceError(400,'Choose a programme listed for the selected institution.');
  return {
    version:1,retrievedOn:catalogue.metadata.retrievedOn,relation:!programme?'institution-only':'institution-programme',
    institution:{code:institution.code,name:institution.name,alias:institution.alias,group:institution.group,source:institution.source},
    programme:programme ? {code:programme.code,name:programme.name,nameLt:programme.nameLt,level:programme.level,awardFamily:programme.awardFamily,eqf:programme.eqf,faculty:programme.faculty,award:programme.award,source:programme.source,facultySource:programme.facultySource,awardSource:programme.awardSource,levelSource:programme.levelSource} : null,
  };
}
