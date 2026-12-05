import fs from 'node:fs';
import assert from 'node:assert/strict';
import {initialState,applyParameters,forward,transform,absorption} from '../dist/engine.mjs';
const data=JSON.parse(fs.readFileSync(new URL('../dist/data.json',import.meta.url)));
const cases=JSON.parse(fs.readFileSync(new URL('../reference/validation.json',import.meta.url)));
let worstChi=0,worstFT=0;
for(const c of cases){
  const state=initialState(data);applyParameters(data,state,c.params);
  const result=forward(data,state);
  for(let i=0;i<data.k.length;i++)if(result.valid[i])worstChi=Math.max(worstChi,Math.abs(c.chi[i]-result.chi[i]));
  for(const w of [1,2,3]){const ft=transform(data,result.chi,w,result.valid),ref=c.ft[w];
    assert.equal(ft.r.length,ref.r.length);
    for(const name of ['re','im','mag'])for(let i=0;i<Math.min(ft.r.length,ref.r.length);i++)worstFT=Math.max(worstFT,Math.abs(ft[name][i]-ref[name][i]));
  }
  for(let i=0;i<data.k.length;i++){let sum=0;for(const g of data.groups)sum+=result.contributions[g.id][i];assert(Math.abs(sum-result.chi[i])<1e-10);}
  const e=absorption(data,result);for(let i=0;i<e.length;i++)if(data.experiment.energy[i]<data.experiment.e0+80)assert(Number.isNaN(e[i]));
}
assert(worstChi<1e-8,`Larch chi discrepancy ${worstChi}`);
assert(worstFT<1e-8,`Larch FFT discrepancy ${worstFT}`);
const state=initialState(data),original=JSON.stringify(state);
assert.throws(()=>applyParameters(data,state,{s02:.8,sigma2:-.1}));assert.equal(JSON.stringify(state),original);
assert.throws(()=>applyParameters(data,state,{scope:'invalid'}));
applyParameters(data,state,{scope:'ss1',nscale:.5});
assert.equal(state.groups.ss1.nscale,.5);assert.equal(state.groups.ss2.nscale,1);
for(const g of data.groups)state.groups[g.id].enabled=false;
assert(forward(data,state).chi.every(x=>x===0));
assert(data.experiment.energy[0]<data.experiment.e0-150);
const files=['index.html','workbench.css','main.mjs','dialogs.mjs','plots.mjs','compute-worker.mjs','engine.mjs','data.json','cu.xmu'];for(const f of files)assert(fs.existsSync(new URL('../dist/'+f,import.meta.url)));
console.log(JSON.stringify({comparisonCases:cases.length,kWeights:[1,2,3],worstChi,worstFT,pathSum:true,preEdgeMask:true,scopeIsolation:true,atomicValidation:true,allPathsOff:true,assets:true},null,2));
