import {pathMetrics} from './path-metrics.mjs';
import {forward,transform,absorption,energyContribution,ftWindow} from './engine.mjs';
let datasetKey=null,data=null,cache=new Map();
const mask=r=>Array.from(r.chi,(x,i)=>r.valid[i]?x:NaN);
function evaluate(state,weight,selected=[]){const result=forward(data,state,selected);return {chi:mask(result),energy:absorption(data,result),ft:transform(data,result.chi,weight,result.valid),contributions:result.contributions,pathContributions:result.pathContributions,valid:result.valid};}
self.onmessage=event=>{
  const m=event.data,start=performance.now();
  try{
    if(m.dataset){data=m.dataset;datasetKey=m.datasetKey;cache.clear();}
    if(!data||datasetKey!==m.datasetKey)return;
    const windowKey=JSON.stringify(m.window),key=m.weight+windowKey;
    if(m.window){data.window=ftWindow(data.k,m.window.kmin,m.window.kmax,m.window.dk,m.window.window);data.ftConfig=m.window;}
    function cached(name,state){const k=name+key+JSON.stringify(state);if(!cache.has(k)){if(cache.size>16)cache.clear();cache.set(k,evaluate(state,m.weight));}return cache.get(k);}
    const allPathIds=data.paths.map(p=>p.id);
    const current=data.paths.length?evaluate(m.state,m.weight,allPathIds):null;
    const baseline=m.baseline&&data.paths.length?cached('base',m.baseline):null;
    const fitted=m.fit&&data.paths.length?cached('fit',m.fit):null;
    const candidate=m.candidate&&data.paths.length?evaluate(m.candidate,m.weight):null;
    const expkey='exp'+key;if(!cache.has(expkey))cache.set(expkey,transform(data,data.experiment.chi,m.weight));
    let contributions=[];
    if(m.contributions&&current)contributions=data.groups.filter(g=>m.state.groups[g.id].enabled).map(g=>{
      const chi=Array.from(current.contributions[g.id],(v,i)=>current.valid[i]?v:NaN);
      return {id:g.id,label:g.label,chi,ft:transform(data,current.contributions[g.id],m.weight,current.valid)};
    });
    const pathContributions=[],pathSource=m.displayMode==='fitted'&&m.fit?evaluate(m.fit,m.weight,allPathIds):m.displayMode==='comparison'&&m.candidate?evaluate(m.candidate,m.weight,allPathIds):current;
    const metrics=pathSource?pathMetrics(data,pathSource,m.weight,m.window):[];
    if(pathSource)for(const p of data.paths){if(!(m.selectedPathIds??[]).includes(p.id))continue;const result=pathSource.pathContributions[p.id];if(result){result.valid=Uint8Array.from(result.valid,(v,i)=>v&&pathSource.valid[i]?1:0);pathContributions.push({id:p.id,chi:mask(result),energy:energyContribution(data,result),ft:transform(data,result.chi,m.weight,result.valid)});}}
    for(const result of [current,baseline,fitted,candidate])if(result){delete result.contributions;delete result.pathContributions;delete result.valid;}
    self.postMessage({id:m.id,recordId:m.recordId,revision:m.revision,displayMode:m.displayMode,datasetKey,weight:m.weight,current,baseline,fitted,candidate,experimentFT:cache.get(expkey),contributions,pathContributions,pathMetrics:metrics,milliseconds:performance.now()-start});
  }catch(error){self.postMessage({id:m.id,error:error.message});}
};
