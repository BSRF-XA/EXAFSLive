import fs from 'node:fs';import assert from 'node:assert/strict';
import {canonicalState,forward,ftWindow,transform} from '../dist/engine.mjs';
import {checkFourierConfig} from '../dist/fourier-controls.mjs';
import {pathMetrics} from '../dist/path-metrics.mjs';
import {routeAtomNumbers,symmetryAtomLabels} from '../dist/atom-labels.mjs';
import {pathGeometry,pathLength} from '../dist/path-geometry.mjs';
const d=JSON.parse(fs.readFileSync(new URL('../dist/data.json',import.meta.url))),s=canonicalState(d),ids=d.paths.map(p=>p.id),cfg={kmin:2.5,kmax:13,dk:1,window:'hanning',kweight:2};
for(const w of ['hanning','parzen','welch','sine','kaiser']){const config={...cfg,window:w,kmax:d.k.at(-1)-.5};assert(checkFourierConfig(d,s,config).ok);d.window=ftWindow(d.k,config.kmin,config.kmax,config.dk,w);d.ftConfig=config;assert(transform(d,d.experiment.chi,2).valid!==false);assert(!checkFourierConfig(d,s,{...config,kmax:config.kmax+.1}).ok);}
for(const p of d.paths){const route=pathGeometry(p),labels=routeAtomNumbers(route);assert.equal(labels[0],'0');assert.equal(labels.at(-1),'0');assert(Math.abs(pathLength(p)/2-p.reff)<.0005);}
const out=forward(d,s,ids),a=pathMetrics(d,out,2,cfg),g=d.paths.find(p=>p.nleg>2).group,id=d.paths.find(p=>p.group===g).id;
const scaled=structuredClone(s);scaled.groups[g].amplitude=s.groups[g].amplitude*.7032;const b=forward(d,scaled,ids);for(let i=1;i<d.k.length;i++)assert(Math.abs(b.pathContributions[id].chi[i]-.7032*out.pathContributions[id].chi[i])<1e-11);
const disabled=structuredClone(s);disabled.groups[g].enabled=false;assert.equal(pathMetrics(d,forward(d,disabled,ids),2,cfg).find(x=>x.id===id).rms,0);
assert.equal(a.length,d.paths.length);assert(a.every(x=>Number.isFinite(x.rms)));assert.equal(symmetryAtomLabels({symmetry:{status:'unresolved'}},d,1),null);
console.log(JSON.stringify({paths:d.paths.length,windowTypes:5,repeatedAtomIdentity:true,msMultiplierLinear:true,disabledPathZero:true,unresolvedSymmetryNotInvented:true}));
