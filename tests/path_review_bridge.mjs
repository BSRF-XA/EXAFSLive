import fs from 'node:fs';
import {forward,canonicalState} from '../dist/engine.mjs';
import {pathMetrics} from '../dist/path-metrics.mjs';
import {routeAtomNumbers,symmetryAtomLabels} from '../dist/atom-labels.mjs';
import {pathGeometry} from '../dist/path-geometry.mjs';
const q=JSON.parse(fs.readFileSync(0,'utf8')),out={};
if(q.data){const s=canonicalState(q.data);s.de0=3.2;for(const g of Object.values(s.groups))Object.assign(g,{amplitude:.7032,dr:.021,sigma2:.0048});out.metrics=[1,2,3].map(w=>pathMetrics(q.data,forward(q.data,s,q.data.paths.map(p=>p.id)),w,{kmin:2.5,kmax:12}));out.routes=q.data.paths.map(p=>routeAtomNumbers(pathGeometry(p)));}
if(q.inspection){const a=symmetryAtomLabels(q.inspection,q.structure,q.absorber);out.labels=a?[...a.labels.values()]:null;}
process.stdout.write(JSON.stringify(out));
