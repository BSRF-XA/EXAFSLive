import fs from 'node:fs';
import {forward,transform,ftWindow,canonicalState} from '../dist/engine.mjs';
import {scatteringFactors} from '../dist/path-factors.mjs';
const request=JSON.parse(fs.readFileSync(0,'utf8'));
const answer={};
if(request.factors)answer.factors=request.factors.map(p=>scatteringFactors(p,request.grid));
if(request.windows)answer.windows=request.windows.map(c=>{const window=ftWindow(request.k,c.kmin,c.kmax,c.dk,c.window),data={k:request.k,kstep:.05,nfft:2048,window,ftConfig:c},ft=transform(data,request.chi,c.kweight);return {window:Array.from(window),re:Array.from(ft.re),im:Array.from(ft.im)};});
if(request.data)answer.models=request.states.map(s=>{const state=canonicalState(request.data);state.de0=s.de0;for(const g of Object.values(state.groups))Object.assign(g,{amplitude:s.amplitude,dr:s.dr,sigma2:s.sigma2});const out=forward(request.data,state,request.data.paths.map(p=>p.id));return {chi:Array.from(out.chi),valid:Array.from(out.valid),paths:Object.fromEntries(Object.entries(out.pathContributions).map(([id,p])=>[id,Array.from(p.chi)]))};});
process.stdout.write(JSON.stringify(answer));
