import {forward, transform, ftWindow} from './engine.mjs';

// Peak-based initialization is a visible selection aid. Membership is never a
// Reff cut; every enabled path is retained in the forward sum.
export function groupRangeMetrics(data,state,cfg){
 const d={...data,window:ftWindow(data.k,cfg.kmin,cfg.kmax,cfg.dk,cfg.window),ftConfig:cfg};
 const result=forward(d,state),step=Math.PI/(d.nfft*d.kstep);
 // Same discrete half-open index interval as Larch's R residual.
 const lo=Math.max(0,Math.floor(.01+cfg.rmin/step)),hi=Math.min(d.nfft/2,Math.floor(.01+cfg.rmax/step));
 return d.groups.filter(g=>state.groups[g.id].enabled).map(g=>{
  const ft=transform(d,result.contributions[g.id],cfg.kweight,result.valid,Infinity);
  if(!ft.valid)return {id:g.id,valid:false,peak:null,rms:null};
  let peak=0,sum=0;
  for(let i=0;i<ft.r.length;i++){if(ft.mag[i]>ft.mag[peak])peak=i;if(i>=lo&&i<hi)sum+=ft.re[i]**2+ft.im[i]**2;}
  return {id:g.id,valid:true,peak:ft.r[peak],rms:Math.sqrt(sum/Math.max(1,hi-lo)),
    peakInInterval:ft.mag[peak]>0&&ft.r[peak]>=cfg.rmin&&ft.r[peak]<=cfg.rmax};
 });
}

export function ensureFitScope(record,data){
 if(!record?.state||!data?.groups?.length)return;
 const cfg=record.fitConfig,enabled=data.groups.filter(g=>record.state.groups[g.id].enabled).map(g=>g.id);
 if(data.ensemble){cfg.fit_groups=enabled;cfg.group_selection='ensemble_shared';return;}
 cfg.group_selection??='peak_in_interval';
 const key=JSON.stringify([record.modelId,record.dataRevision,cfg.kmin,cfg.kmax,cfg.kweight,cfg.dk,cfg.window,cfg.rmin,cfg.rmax,enabled]);
 if(record._fitScopeKey!==key){
  // The initial/reference parameter state makes automatic selection stable
  // during slider interaction and fitting. Use current model inclusion flags.
  const reference=structuredClone(record.baseline??record.state);
  for(const id of Object.keys(reference.groups))reference.groups[id].enabled=record.state.groups[id].enabled;
  record._fitScopeMetrics=groupRangeMetrics(data,reference,cfg);record._fitScopeKey=key;
 }
 if(cfg.group_selection==='peak_in_interval')cfg.fit_groups=record._fitScopeMetrics.filter(g=>g.peakInInterval).map(g=>g.id);
 else cfg.fit_groups=(cfg.fit_groups??[]).filter(id=>enabled.includes(id));
}

const num=v=>Number.isFinite(v)?Number(v.toPrecision(4)).toString():'—';
export function scopePanel(record,data){
 if(!record?.state)return '';
 const cfg=record.fitConfig;
 if(data.ensemble)return '<h3>Shared ensemble parameters</h3><p>ΔE₀ · ΔR · σ²</p><p class="note">Shared across all configurations and absorber sites.</p><a href="./fit-range.html" target="_blank" rel="noopener">Fit interval and parameter scope</a>';
 return '<h3>Groups for parameter fitting</h3><label class="field">Group selection<select id="fit-group-selection" title="The automatic selection uses reference Fourier peaks inside the chosen R interval."><option value="peak_in_interval" '+(cfg.group_selection==='peak_in_interval'?'selected':'')+'>Automatic selection</option><option value="manual" '+(cfg.group_selection==='manual'?'selected':'')+'>Choose groups manually</option></select></label><div class="fit-scope-list">'+data.groups.filter(g=>record.state.groups[g.id].enabled).map(g=>{
  const m=record._fitScopeMetrics?.find(x=>x.id===g.id);
  return '<label class="group-item" title="R peak = '+num(m?.peak)+' Å"><input type="checkbox" data-fit-group="'+g.id+'" '+(cfg.fit_groups.includes(g.id)?'checked':'')+'><span><span>Path group '+(data.groups.indexOf(g)+1)+'</span> · '+g.type+'</span></label>';
 }).join('')+'</div><p class="note">Other groups keep their current structural parameters.</p><a class="small" href="./fit-range.html" target="_blank" rel="noopener">Fit interval and parameter scope</a>';
}

export function fitRangeSummary(f){
 const a=f.interval_analysis;if(!a)return '';
 return '<section class="fit-range-summary"><h3>Fitted R interval</h3><p>'+num(a.rmin)+'–'+num(a.rmax)+' Å · <span>Real and imaginary parts</span></p><p><span>'+(a.parameter_scope==='ensemble_shared'?'Shared ensemble parameters':'Selected path groups')+'</span>: '+(a.parameter_scope==='ensemble_shared'?'ΔE₀, ΔR, σ²':a.fit_groups.map(id=>f.groups.findIndex(g=>g.id===id)+1).join(', '))+'</p></section>';
}
