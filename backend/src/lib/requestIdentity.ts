type Reference = { institution?:{code?:string}|null;programme?:{code?:string}|null }|null|undefined;
export function requestIdentity(programme:string, reference:Reference) {
  if(reference?.institution?.code && reference.programme?.code)return JSON.stringify(['catalogue',reference.institution.code,reference.programme.code]);
  const name=programme.normalize('NFC').trim().replace(/\s+/g,' ').toLowerCase();
  return JSON.stringify([reference?.institution?.code?'institution':'manual',reference?.institution?.code || '',name]);
}
export function storedRequestReference(json:unknown):Reference {
  if(typeof json!=='string')return null;
  try {const parsed=JSON.parse(json);return parsed&&typeof parsed==='object'?parsed:null;}catch{return null;}
}
