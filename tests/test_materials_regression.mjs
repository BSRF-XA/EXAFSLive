import fs from 'node:fs';
import assert from 'node:assert/strict';
import {forward,transform} from '../dist/engine.mjs';
const cases=JSON.parse(fs.readFileSync(new URL('./fixtures/materials-larch-reference.json',import.meta.url))),results=[];
for(const c of cases){
 const b=JSON.parse(fs.readFileSync(new URL('../dist/examples/'+c.name+'.json',import.meta.url))),d={...b.processed,paths:b.model.paths,groups:b.model.groups};
 const calc=forward(d,c.state),ft=transform(d,calc.chi,2,calc.valid);
 const error=(x,y,start=0)=>Math.max(...y.slice(start,Math.min(x.length,y.length)).map((v,j)=>Math.abs(v-x[j+start])));
 assert(error(ft.r,c.r)<1e-12);
 const maxChi=error(calc.chi,c.chi,3),maxRe=error(ft.re,c.re),maxIm=error(ft.im,c.im);
 assert(maxChi<1e-10&&maxRe<1e-8&&maxIm<1e-8,JSON.stringify({name:c.name,maxChi,maxRe,maxIm}));results.push({name:c.name,de0:c.state.de0,maxChi,maxRe,maxIm});
}
console.log(JSON.stringify(results));
