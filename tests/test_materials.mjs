import assert from 'node:assert/strict';
import fs from 'node:fs';
import {measurementMetadata,elementSymbol} from '../dist/materials.mjs';
import {parseTable,mapSpectrum} from '../dist/imports.mjs';
import {pathAudit} from '../dist/path-geometry.mjs';
for(const id of ['feo','pt']){
 const file=id==='feo'?'feo_rt1.xdi':'pt_metal_rt.xdi',text=fs.readFileSync(new URL('../examples/'+file,import.meta.url),'utf8');
 const metadata=measurementMetadata(text),bundle=JSON.parse(fs.readFileSync(new URL('../dist/examples/'+id+'.json',import.meta.url),'utf8'));
 assert.equal(metadata.element,id==='feo'?'Fe':'Pt');assert.equal(metadata.edge,id==='feo'?'K':'L3');
 const raw=mapSpectrum(parseTable(text),metadata.mapping);
 assert.equal(raw.energy.length,bundle.raw.energy.length);assert(Math.max(...raw.mu.map((v,i)=>Math.abs(v-bundle.raw.mu[i])))<1e-12);
 for(const p of bundle.model.paths){const audit=pathAudit(p,bundle.model);assert(audit.valid,JSON.stringify({id,p:p.id,audit}));}
 console.log(id,metadata.element,metadata.edge,bundle.model.paths.length,'verified paths');
}
assert.equal(elementSymbol('fe'),'Fe');assert.equal(elementSymbol('Platinum'),'');
assert.equal(measurementMetadata('# arbitrary text\n9000 1').element,'');
assert.equal(measurementMetadata('# Element.symbol: Cu\n# Element.edge: K\n').element,'Cu');
console.log('Measured metadata, transmission mapping and non-Cu path geometry passed.');
