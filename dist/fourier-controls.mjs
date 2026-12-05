import {ftWindow} from './engine.mjs';

export function fourierCoverage(data,state,config){
 const measured=data?.k?.at(-1);if(!Number.isFinite(measured))return null;
 let model=Infinity,modelMin=0;
 for(const path of data.paths??[])if(state?.groups[path.group]?.enabled){
  const limit=Math.min(path.kmax,data.provenance?.feff_settings?.kmax??Infinity);
  model=Math.min(model,Math.sqrt(Math.max(0,limit**2+(state.de0??0)/data.ktoe)));
  modelMin=Math.sqrt(Math.max(0,(state.de0??0)/data.ktoe));
 }
 const upper=Math.min(measured,model),maximum=Math.floor((upper-config.dk/2+1e-8)*1000)/1000;
 return {measured,model,modelMin,upper,maximum};
}
export function checkFourierConfig(data,state,config){
 const c=fourierCoverage(data,state,config);if(!c)return {ok:true};
 if(config.kmax+config.dk/2>c.measured+1e-8)return {ok:false,kind:'measured',...c};
 if(config.kmin>=config.kmax)return {ok:false,kind:'order',...c};
 const win=ftWindow(data.k,config.kmin,config.kmax,config.dk,config.window);
 if(data.k.some((k,i)=>win[i]>1e-14&&(k<c.modelMin-1e-8||k>c.model+1e-8)))return {ok:false,kind:'model',...c};
 return {ok:true,...c};
}
export function initialFourierConfig(data,defaults){
 const p=data?.provenance?.preprocessing??{};
 return {kmin:p.ft_kmin??defaults.kmin,kmax:p.ft_kmax??defaults.kmax,dk:p.dk??defaults.dk,kweight:defaults.kweight,window:defaults.window};
}
