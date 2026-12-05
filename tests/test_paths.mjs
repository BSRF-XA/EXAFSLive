import fs from 'node:fs';
import assert from 'node:assert/strict';
import {forward,canonicalState,transform,pathChi} from '../dist/engine.mjs';
import {pathGeometry,pathLength,geometryScale} from '../dist/path-geometry.mjs';
const data=JSON.parse(fs.readFileSync(new URL('../dist/data.json',import.meta.url))),state=canonicalState(data),ids=data.paths.map(p=>p.id);
state.de0=4;for(const g of data.groups){state.groups[g.id].dr=.01*g.reff/data.groups[0].reff;state.groups[g.id].sigma2=.004;}
const total=forward(data,state,ids),ft=transform(data,total.chi,2,total.valid);let maxChi=0,maxRe=0,maxIm=0;
const parts=ids.map(id=>total.pathContributions[id]),fts=parts.map(p=>transform(data,p.chi,2,p.valid));
for(let i=0;i<data.k.length;i++)maxChi=Math.max(maxChi,Math.abs(total.chi[i]-parts.reduce((v,p)=>v+p.chi[i],0)));
for(let i=0;i<ft.r.length;i++){maxRe=Math.max(maxRe,Math.abs(ft.re[i]-fts.reduce((v,p)=>v+p.re[i],0)));maxIm=Math.max(maxIm,Math.abs(ft.im[i]-fts.reduce((v,p)=>v+p.im[i],0)));}
assert(maxChi<1e-12);assert(maxRe<1e-10);assert(maxIm<1e-10);
const subset=forward(data,state,[ids[1]]);assert.equal(Object.keys(subset.pathContributions).length,1);assert.deepEqual(subset.chi,total.chi);
for(const p of data.paths){const g=pathGeometry(p);assert.equal(g.length,p.nleg+1);assert(Math.abs(pathLength(p)/2-p.reff)<.0002,p.id+' length mismatch');assert.deepEqual(g[0].xyz,g.at(-1).xyz);}
const textOnly={...data.paths[0],geometry:undefined,feff_text:fs.readFileSync(new URL('../reference/feff/'+ids[0]+'.dat',import.meta.url),'utf8')};assert.equal(pathGeometry(textOnly).length,3);
assert(geometryScale(data,state).uniform);const de0=structuredClone(state);de0.de0=10;assert.deepEqual(geometryScale(data,state),geometryScale(data,de0));
const independent=structuredClone(state);independent.groups[data.groups[1].id].dr=.06;assert.equal(geometryScale(data,independent).uniform,false);assert.equal(geometryScale(data,independent).scale,1);
state.groups[data.paths[0].group].enabled=false;const disabled=forward(data,state,[ids[0]]);assert(disabled.pathContributions[ids[0]].chi.every(v=>v===0));
console.log(JSON.stringify({paths:data.paths.length,maxChi,maxRe,maxIm,closed_geometry:true,selection_preserves_total:true,disabled_contribution_zero:true,independent_geometry_reference:true}));
