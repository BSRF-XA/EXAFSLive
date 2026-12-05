// Present results without duplicating table entries or inferring causes from
// heuristic thresholds. Numerical results and saved diagnostics stay intact.
export function boundaryLabel(p){
 if(!p.at_bound)return '';
 if([p.value,p.minimum,p.maximum].every(Number.isFinite))return Math.abs(p.value-p.minimum)<=Math.abs(p.maximum-p.value)?'Near lower bound':'Near upper bound';
 return 'At bound';
}
export function missingStandardErrors(f){return (f.parameters??[]).some(p=>p.vary!==false&&!Number.isFinite(p.stderr));}
export function convergenceLabel(f){return f.converged===true?'Local convergence reached':f.converged===false?'Current best · not converged':'Convergence not recorded';}
export function fitNotes(f){
 const notes=[];
 for(const text of f.diagnostics??[]){
  if(text.startsWith('Reduced chi-square >10:'))continue;
  if(text.startsWith('Large R-factor (>0.05):'))continue;
  if(text.startsWith('Parameters at bounds:')&&(f.parameters??[]).some(p=>p.at_bound))continue;
  if(text.startsWith('Approximate errors unavailable:')){if(!f.parameters?.length)notes.push('Standard errors not reported.');continue;}
  if(text.startsWith('Rank-deficient Jacobian:')){notes.push('Jacobian rank is below the number of fitted parameters.');continue;}
  if(text.startsWith('S02 is not calibrated.')&&(f.groups??[]).some(g=>g.type==='SS'))continue;
  const replacements={
   'The FEFF path set is truncated; assess path coverage and model adequacy.':'Fit uses a selected subset of FEFF paths.',
   'Different initializations found materially different parameters with similar residuals.':'Multiple parameter sets have similar residuals.',
   'GP fitting failed in some iterations; exploratory candidates were used. See search_details in the saved result.':'Some Bayesian steps used exploratory samples.',
   'Bayesian optimization used differential evolution after repeated GP failures.':'Search switched from Bayesian optimization to differential evolution.',
   'No Bayesian candidate was evaluated; retained initial exploration and local refinement.':'Search used initial sampling and local refinement.'
  };
  notes.push(replacements[text]??text.replace('Strong parameter correlations (|r| >= 0.9):','Correlated parameters (|r| ≥ 0.9):'));
 }
 return notes;
}
