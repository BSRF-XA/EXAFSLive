import fs from 'node:fs';import assert from 'node:assert/strict';
import {coordinationShell} from '../dist/coordination-shell.mjs';
const {model:d}=JSON.parse(fs.readFileSync(new URL('../dist/examples/ni.json',import.meta.url)));
const state={calibrated_s02:.9,groups:Object.fromEntries(d.groups.map(g=>[g.id,{amplitude:.9,enabled:true}]))};
for(const [id,n]of [['g1',12],['g2',6],['g5',24]]){const s=coordinationShell(d,state,id);assert(s.complete);assert.equal(s.count,n);assert.equal(s.coordination,n);}
const before=JSON.stringify(d);state.groups.g2.amplitude=.45;const half=coordinationShell(d,state,'g2');assert.equal(half.coordination,3);assert.equal(half.ratio,.5);assert.equal(half.count,6);assert.equal(JSON.stringify(d),before);
const missing=structuredClone(d);missing.local_environment.relative_positions=[];assert.equal(coordinationShell(missing,state,'g2').complete,false);
const wrong=structuredClone(d);wrong.paths.find(p=>p.group==='g2').degen=5;assert.equal(coordinationShell(wrong,state,'g2').complete,false);
assert.equal(coordinationShell(d,state,'g3').complete,false);assert.equal(coordinationShell(d,state,'g3').coordination,null);
assert.equal(coordinationShell(d,{...state,calibrated_s02:null},'g2').coordination,null);
console.log('Reference shells 12/6/24; fractional N preserves geometry; incomplete and MS cases rejected');
