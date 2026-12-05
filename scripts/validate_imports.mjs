import fs from 'node:fs';
import assert from 'node:assert/strict';
import {parseTable,mapSpectrum} from '../dist/imports.mjs';
import {initialState,forward,applyParameters} from '../dist/engine.mjs';
const rows=Array.from({length:60},(_,i)=>`${9+i*.001},100,50`).reverse().join('\n');
const table=parseTable('Energy,I0,It\n'+rows);
const spectrum=mapSpectrum(table,{mode:'transmission',unit:'keV'});
assert.equal(spectrum.energy[0],9000);assert(Math.abs(spectrum.mu[0]-Math.log(2))<1e-12);
assert.throws(()=>parseTable(rows+'\n1,2'));
assert.throws(()=>mapSpectrum(table,{energy:1,signal:1}));
assert.throws(()=>mapSpectrum(parseTable(rows.replace('100,50','100,0')),{mode:'transmission'}));
const reports=[];
for(const name of ['Cu_fcc','Fe_bcc','ZnS_zincblende','ZnN4_cluster','Pt_fcc_L3']){
 const data=JSON.parse(fs.readFileSync(`${process.argv[2]}/${name}.json`));
 const state=initialState(data),ref=forward(data,state);
 const worst=Math.max(...ref.chi.map((v,i)=>Math.abs(v-data.validation_chi[i])));
 assert(worst<1e-8);
 applyParameters(data,state,{s02:.6});const changed=forward(data,state);
 assert(changed.chi.every((v,i)=>Math.abs(v-ref.chi[i]*2/3)<1e-10));
 for(let i=0;i<data.k.length;i++)assert(Math.abs(data.groups.reduce((s,g)=>s+ref.contributions[g.id][i],0)-ref.chi[i])<1e-10);
 for(const params of [{de0:3},{dr:.025},{sigma2:.007},{nscale:.7}]){
  const s=initialState(data);applyParameters(data,s,params);const result=forward(data,s);
  assert(result.chi.every(Number.isFinite));assert(result.chi.some((v,i)=>Math.abs(v-ref.chi[i])>1e-5));
 }
 reports.push({system:name,larch_chi_max_error:worst,parameter_response:true,path_sum:true});
}
console.log(JSON.stringify({spectrum_import:true,systems:reports},null,2));
