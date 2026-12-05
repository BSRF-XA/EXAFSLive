import fs from 'node:fs';
import path from 'node:path';
import assert from 'node:assert/strict';
import {canonicalState,forward,transform,hanning} from '../dist/engine.mjs';
const root=path.resolve(process.argv[2]);
const files=fs.readdirSync(path.join(root,'datasets')).filter(s=>s.endsWith('.json'));
const datasets=new Map(files.map(f=>[f.slice(0,-5),JSON.parse(fs.readFileSync(path.join(root,'datasets',f)))]));
let tested=0,worstChi=0,worstFT=0;
for(const id of fs.readdirSync(path.join(root,'jobs'))){
 const file=path.join(root,'jobs',id,'result.json');if(!fs.existsSync(file))continue;
 const result=JSON.parse(fs.readFileSync(file));if(result.kind!=='fit'||!result.curves)continue;
 const data=datasets.get(result.provenance.dataset_id);if(!data)continue;
 const cfg=result.config,model=forward(data,canonicalState(data,result.state));
 for(let i=0;i<data.k.length;i++)if(model.valid[i])worstChi=Math.max(worstChi,Math.abs(model.chi[i]-result.curves.chi[i]));
 const ft=transform({...data,window:hanning(data.k,cfg.kmin,cfg.kmax,cfg.dk)},model.chi,cfg.kweight,model.valid);
 for(const [local,remote]of [['re','model_re'],['im','model_im']])for(let i=0;i<ft.r.length;i++)worstFT=Math.max(worstFT,Math.abs(ft[local][i]-result.curves[remote][i]));
 tested++;
}
assert(tested>0);assert(worstChi<1e-8);assert(worstFT<1e-8);
console.log(JSON.stringify({fit_results:tested,worstChi,worstFT,shared_fit_and_browser_model:true},null,2));
