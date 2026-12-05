import fs from 'node:fs';
import {forward,transform,ftWindow,absorption} from '../dist/engine.mjs';
import {difference,energyCurve} from '../dist/spectrum-difference.mjs';
const {data,state}=JSON.parse(fs.readFileSync(0,'utf8'));
const result=forward(data,state), ex=data.experiment, out=[];
for(const weight of [1,2,3]){
 data.window=ftWindow(data.k,2.5,12,1,'hanning');
 const model=transform(data,result.chi,weight,result.valid),exp=transform(data,ex.chi,weight);
 const energy=absorption(data,result);
 out.push({norm:difference(ex.norm,energy),raw:difference(ex.mu,energyCurve(ex,energy,true)),k:difference(ex.chi,Array.from(result.chi,(v,i)=>result.valid[i]?v:NaN),data.k,weight),
 re:difference(exp.re,model.re),im:difference(exp.im,model.im)});
}
process.stdout.write(JSON.stringify(out));
