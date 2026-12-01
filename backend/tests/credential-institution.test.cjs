const test=require('node:test');
const assert=require('node:assert/strict');
const {academicUniversity,referencedUniversity}=require('../dist/lib/credentialInstitution');

test('a stored catalogue university overrides any submitted name, while manual issuance needs a real name',()=>{
  const reference=JSON.stringify({version:1,institution:{code:'111950243',name:'Vilniaus Gedimino technikos universitetas',alias:'Vilnius Gediminas Technical University VILNIUS TECH'}});
  assert.equal(academicUniversity(reference,'Wrong submitted university'),'Vilnius Gediminas Technical University VILNIUS TECH');
  assert.equal(academicUniversity(null,'  Vilnius University  '),'Vilnius University');
  for(const name of ['',null,'Vilnius Demo University','Northbridge University','Test University','x'.repeat(301),'University\nInjected'])assert.equal(academicUniversity(null,name),null);
  assert.equal(referencedUniversity('invalid-json'),null);
  assert.equal(academicUniversity('{"version":1,"institution":{"code":"211950810","name":"Vilniaus universitetas"}}',null),'Vilniaus universitetas');
});
