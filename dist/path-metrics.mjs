// Display metric: unwindowed RMS on the current FT interval, for every path.
// The path's contribution already includes its amplitude/coordination scale.
export function pathMetrics(data, source, weight, config={kmin:data.k[0],kmax:data.k.at(-1)}){
 return data.paths.map(path=>{
  const result=source?.pathContributions[path.id];let sum=0,count=0,total=0;
  for(let i=0;i<data.k.length;i++)if(data.k[i]>=config.kmin&&data.k[i]<=config.kmax){
   total++;if(result&&result.valid[i]&&source.valid[i]&&Number.isFinite(result.chi[i])){sum+=(data.k[i]**weight*result.chi[i])**2;count++;}
  }
  return {id:path.id,rms:count&&count===total?Math.sqrt(sum/count):null,count,total};
 });
}
