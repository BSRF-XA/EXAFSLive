export function activeTaskKind(r){return r?.job?.kind??(r?.submitting?(r.submittingKind??'fit'):null);}
export function taskConflict(r){const kind=activeTaskKind(r),err=Error(kind==='preprocess'?'Spectrum preprocessing is in progress. Wait for it to finish or stop the calculation.':kind==='model'?'FEFF calculation is in progress. Wait for it to finish or stop the calculation.':'Fitting is in progress. Wait for it to finish or stop the fit.');err.code='TASK_BUSY';return err;}
export function fitStateChanged(r,f){
 if(f.dataRevision!==undefined&&r.dataRevision!==undefined&&f.dataRevision!==r.dataRevision)return true;
 if(JSON.stringify(r.state)!==JSON.stringify(f.state))return true;
 if(f.config&&['kmin','kmax','rmin','rmax','kweight','window','dk','calibrated_s02'].some(k=>r.fitConfig[k]!==f.config[k]))return true;
 if(JSON.stringify(r.fitConfig?.fit_groups??null)!==JSON.stringify(f.config?.fit_groups??null))return true;
 if(r.specs?.length&&f.parameters?.length)return r.specs.length!==f.parameters.length||r.specs.some(p=>{const saved=f.parameters.find(s=>s.role===p.role&&s.scope===p.scope);return !saved||['vary','minimum','maximum'].some(k=>p[k]!==saved[k]);});
 return false;
}
export function fitStatus(r){
 const kind=activeTaskKind(r);
 if(kind&&kind!=='fit')return {state:r.cancelRequested?'stopping':'running',title:r.cancelRequested?'Stopping calculation':kind==='preprocess'?'Preprocessing spectrum':'Calculating FEFF paths',detail:r.cancelRequested?'Waiting for the calculation to stop.':r.submitting?'Submitting the calculation.':'Preprocessing and structure changes are available when this calculation finishes.',active:true,elapsed:r.job?.status?.elapsed_seconds};
 if(r?.submitting&&!r.job)return {state:'running',title:'Preparing fit',detail:'Submitting the selected spectrum and parameters.',active:true};
 if(r?.job?.kind==='fit'){
  const s=r.job.status??{};
  return {state:r.cancelRequested?'stopping':'running',title:r.cancelRequested?'Stopping fit':s.status==='queued'?'Fit queued':'Fit in progress',detail:r.cancelRequested?'Waiting for the calculation to stop; the current best result will be retained.':'',active:true,elapsed:s.elapsed_seconds,evaluations:s.evaluations};
 }
 const last=r?.lastJob;
 if(last&&['preprocess','model'].includes(last.kind)){
  const status=last.status?.status;
  if(status==='succeeded')return {state:'complete',title:last.kind==='preprocess'?'Spectrum preprocessing completed.':'FEFF model ready.',detail:''};
  if(status==='cancelled')return {state:'stopped',title:'Calculation stopped.',detail:''};
  if(status==='failed')return {state:'failed',title:'Calculation failed.',detail:'See the error message.'};
  if(status==='interrupted')return {state:'review',title:'Calculation interrupted.',detail:''};
 }
 const outcome=r?.fitOutcome,history=outcome?r?.fitHistory?.at(-1):null,f=r?.pendingFit??r?.fit??(history&&history.dataRevision===r.dataRevision?history:null);
 if(outcome?.status==='interrupted'||f?.termination==='interrupted')return {state:'review',title:'Fit interrupted',detail:''};
 if(outcome?.status==='failed')return {state:'failed',title:'Fit failed',detail:'See the error message.'};
 if(outcome?.status==='cancelled'||f?.status==='cancelled')return {state:'stopped',title:'Fit stopped',detail:f?'View the saved result in Results.':''};
 if(r?.pendingFit)return {state:'review',title:'Fit result saved',detail:'Review the saved result in Results before applying it.'};
 if(f){
  if(r.fit&&fitStateChanged(r,r.fit))return {state:'modified',title:'Fit settings changed',detail:'Current parameters or fit settings differ from the saved result.'};
  if(f.converged===false)return {state:'partial',title:'Fit ended · not converged',detail:f.termination==='budget_exhausted'?'Time limit reached.':'View the saved result in Results.'};
  if(f.converged!==true)return {state:'review',title:'Fit ended',detail:'Convergence not recorded.'};
  return {state:'complete',title:'Fit completed',detail:'View parameters and residuals in Results.',elapsed:f.elapsed_seconds,evaluations:f.evaluations};
 }
 return {state:'idle',title:'Fit not started',detail:!r?.state?'Preprocess a spectrum and attach a structure to fit.':r.fitMode!=='effective'&&!r.fitConfig.calibrated_s02?'Set fixed S₀² to enable coordination-number fitting.':'Select the parameters, then start fitting.'};
}

export function taskSummary(r){
 if(activeTaskKind(r))return fitStatus(r).title;
 const job=r?.lastJob,status=job?.status?.status;
 if(job&&['preprocess','model'].includes(job.kind)){
  if(status==='succeeded')return job.kind==='preprocess'?'Spectrum preprocessing completed.':'FEFF model ready.';
  if(status==='cancelled')return 'Calculation stopped.';
  if(status==='failed')return 'Calculation failed.';
  if(status==='interrupted')return 'Calculation interrupted.';
 }
 if(r?.fit||r?.pendingFit||r?.fitOutcome)return fitStatus(r).title;
 return r?'Ready for calculation.':'Import a spectrum to start.';
}

export function renderFitStatus(host,r){
 const s=fitStatus(r);host.dataset.state=s.state;host.setAttribute('aria-busy',String(!!s.active));
 const icon=document.createElement('span');icon.className='fit-state-icon';icon.setAttribute('aria-hidden','true');icon.textContent=({complete:'✓',failed:'!',partial:'!',stopped:'■',review:'↗',modified:'↻',idle:'○'})[s.state]??'◌';
 const content=document.createElement('div'),title=document.createElement('strong'),detail=document.createElement('p');title.textContent=s.title;detail.textContent=s.detail;content.append(title,detail);
 if(Number.isFinite(s.elapsed)||Number.isFinite(s.evaluations)){
  const metrics=document.createElement('div');metrics.className='fit-state-metrics';
  for(const [name,value,unit]of [['Elapsed',s.elapsed,'s']])if(Number.isFinite(value)){const label=document.createElement('span'),v=document.createElement('b');label.textContent=name;v.textContent=(name==='Elapsed'?value.toFixed(1):value)+' '+unit;metrics.append(label,v);}
  content.append(metrics);
 }
 host.replaceChildren(icon,content);
 if(s.active){const progress=document.createElement('progress');progress.setAttribute('aria-label',s.title);host.append(progress);}
 return s;
}
