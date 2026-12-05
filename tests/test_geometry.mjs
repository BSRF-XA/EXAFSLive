import fs from 'node:fs';
import assert from 'node:assert/strict';
import {pathAudit,pathGeometry} from '../dist/path-geometry.mjs';
const data=JSON.parse(fs.readFileSync(new URL('../dist/data.json',import.meta.url))),checked=[];
for(const original of data.paths){const path={...original,feff_text:fs.readFileSync(new URL('../reference/feff/'+original.id+'.dat',import.meta.url),'utf8')},a=pathAudit(path,data);assert(a.valid,path.id+': '+a.errors.join('; '));assert(a.environmentChecked);assert.equal(a.route.length,path.nleg+1);assert(a.atomIndices.every(n=>n!==null));assert(Math.abs(a.halfLength-path.reff)<5e-4);const fallback=pathAudit({...path,geometry:undefined},data);assert(fallback.valid);assert.deepEqual(fallback.legs,a.legs);checked.push({id:path.id,half_length:a.halfLength,reference:path.reff,max_tolerance:5e-4});}
const row=(z,x,y=0,p=1)=>[z===29?'Cu':'O',z,p,1,x,y,0];
const ss={id:'ss',nleg:2,reff:2,degen:1,geometry:[row(29,0,0,0),row(8,2)]};const env={local_environment:{absorber_z:29,neighbor_z:[8],relative_positions:[[2,0,0]]}};
const single=pathAudit(ss,env);assert(single.valid);assert.equal(single.angles[0].degrees,180);assert.deepEqual(single.names,['A','B','A']);assert.deepEqual(single.legs.map(l=>l.length),[2,2]);
const triangle={nleg:3,reff:3,degen:6,geometry:[row(29,0,0,0),row(8,2),row(8,1,Math.sqrt(3))]};const tri=pathAudit(triangle);assert(tri.valid);assert(tri.angles.every(a=>Math.abs(a.degrees-120)<1e-8));
const linear={nleg:3,reff:4,degen:1,geometry:[row(29,0,0,0),row(8,2),row(8,4)]};const forward=pathAudit(linear);assert(forward.valid);assert.deepEqual(forward.angles.map(a=>a.degrees),[0,180]);
assert(!pathAudit({...ss,reff:3},env).valid,'Mismatched half length must fail');
assert(!pathAudit({...ss,nleg:3},env).valid,'Wrong leg count must fail');
assert(!pathAudit({...ss,geometry:[row(29,0,0,0),row(29,2)]},env).valid,'Element mismatch must fail');
assert.equal(pathGeometry({...ss,geometry:[row(29,1,0,0),row(8,3)]}).length,0,'Do not silently recenter a wrong absorber');
assert(!pathAudit({...ss,geometry:[row(29,0,0,0),row(8,20)]},env).valid,'Unit/coordinate corruption must fail');
const original=data.paths[2],moved=structuredClone(original);moved.geometry[1][4]=Number(moved.geometry[1][4])+.01;assert(!pathAudit(moved,data).valid);
console.log(JSON.stringify({checked_paths:checked.length,max_half_length_error:Math.max(...checked.map(p=>Math.abs(p.half_length-p.reference))),single_backscatter_degrees:180,triangle_scattering_degrees:120,forward_scattering_degrees:0,corruption_checks:6}));
