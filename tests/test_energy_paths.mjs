import fs from 'node:fs';
import assert from 'node:assert/strict';
import {forward,canonicalState,absorption,energyContribution} from '../dist/engine.mjs';
for(const name of ['feo','pt']){
 const b=JSON.parse(fs.readFileSync(new URL('../dist/examples/'+name+'.json',import.meta.url))),d={...b.processed,paths:b.model.paths,groups:b.model.groups},state=canonicalState(d);
 state.de0=4;for(const g of d.groups)state.groups[g.id].dr=.02*g.reff/d.groups[0].reff;
 const out=forward(d,state,d.paths.map(p=>p.id)),total=absorption(d,out),parts=Object.values(out.pathContributions).map(p=>energyContribution(d,p));
 let maxError=0,count=0;
 total.forEach((v,i)=>{if(Number.isFinite(v)&&parts.every(p=>Number.isFinite(p[i]))){maxError=Math.max(maxError,Math.abs(v-d.experiment.bkg_norm[i]-parts.reduce((s,p)=>s+p[i],0)));count++;}});
 assert(count>50);assert(maxError<1e-12);console.log(JSON.stringify({material:name,energy_points:count,maxError}));
}
