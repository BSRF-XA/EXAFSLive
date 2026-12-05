export function energyCurve(experiment, normalized, raw){
 if(!raw)return normalized;
 return Array.from(normalized,(value,i)=>Number.isFinite(value)&&Number.isFinite(experiment.pre_edge?.[i])
  ?value*experiment.edge_step+experiment.pre_edge[i]:NaN);
}
export function difference(measured,model,k=null,weight=0){
 return Array.from(model,(value,i)=>Number.isFinite(value)&&Number.isFinite(measured?.[i])
  ?(measured[i]-value)*(k?k[i]**weight:1):NaN);
}
