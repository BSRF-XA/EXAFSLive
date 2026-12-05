import {saveSession,readSession,operationText,detailsText,localTime} from './operation-log.mjs';
import {ensureFitScope,scopePanel,fitRangeSummary} from './fit-scope.mjs';
import {installPathRmsHelp} from './path-rms-help.mjs';
import {checkFourierConfig,fourierCoverage,initialFourierConfig} from './fourier-controls.mjs';
import {symmetryAtomLabels} from './atom-labels.mjs';
import {boundaryLabel,missingStandardErrors,fitNotes,convergenceLabel} from './fit-notes.mjs';
import {algorithmLabels,algorithmShortLabels} from './optimizer-labels.mjs';
import {scatteringFactors} from './path-factors.mjs';
import {pathFactorHelp} from './path-factor-help.mjs';
import {groupInterpretation} from './fit-interpretation.mjs';
import {renderFitStatus,activeTaskKind} from './fit-status.mjs';
import {fitReport} from './report.mjs';
import {energyCurve,difference} from './spectrum-difference.mjs';
import {canonicalState,transform,ftWindow,spline} from './engine.mjs';
import {parseTable,mapSpectrum,mergeSpectra,csv} from './imports.mjs';
import {Plot,download as downloadFile} from './plots.mjs';
import {installDialogs} from './dialogs.mjs';
import {installStructureControls} from './structure-controls.mjs';
import {StructureView} from './structure-view.mjs';
import {pathGeometry,pathColor,pathDash,pathAudit,geometryScale} from './path-geometry.mjs';
const $=s=>document.querySelector(s), $$=s=>[...document.querySelectorAll(s)],clone=v=>structuredClone(v);
let serviceVersion=null, emptyMode='forward', historyResult=null;
function workMode(){return record()?.workMode??emptyMode;}
function chosenFit(r){return historyResult??r?.fit;}
function plotRecord(r){
 if(!r||$('#model-display').value!=='fitted')return r;
 const f=chosenFit(r);if(!f)return r;
 const input=r.fitInputs?.[f.inputKey];
 return {...r,processed:input?.processed??r.processed,modelId:input?.modelId??r.modelId,
   dataRevision:f.dataRevision??r.dataRevision,fit:f,fitConfig:{...r.fitConfig,...f.config},state:f.state};
}
function canPlotFit(r,f){
 return !!f?.state&&(!!r.fitInputs?.[f.inputKey]||f.dataRevision===undefined||f.dataRevision===r.dataRevision);
}
function useCurrent(){historyResult=null;$('#model-display').value='current';}
function download(name,data,type,runId=null){downloadFile(name,data,type);const r=record();if(r)logEvent(r,'export',{file:name},null,runId);}

function recordId(){
 if(typeof crypto.randomUUID==='function')return crypto.randomUUID();
 const bytes=crypto.getRandomValues(new Uint8Array(16));
 bytes[6]=(bytes[6]&15)|64;bytes[8]=(bytes[8]&63)|128;
 const h=Array.from(bytes,b=>b.toString(16).padStart(2,'0'));
 return h.slice(0,4).join('')+'-'+h.slice(4,6).join('')+'-'+h.slice(6,8).join('')+'-'+h.slice(8,10).join('')+'-'+h.slice(10).join('');
}
export const escape=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const configDefaults={window:'hanning',kmin:2.5,kmax:13,rmin:1,rmax:3,kweight:2,dk:1,budget_seconds:0,seed:2026,algorithm:'differential_evolution',max_evaluations:2048,calibrated_s02:.9,s02_basis:'assumed'};
const roleLabels={amplitude:'Amplitude multiplier A',coordination:'Coordination number N',de0:'Energy shift ΔE₀ · eV',dr:'Path length change ΔR · Å',sigma2:'Mean-square relative displacement σ² · Å²'};
let records=[],models={},activeId=null,sequence=0,lastDatasetKey=null,lastComputed=null,workerBusy=false,workerQueued=false;
let connection={url:location.origin,token:''},activeTab='explore',toastTimer,mutationStart=null,navigationRevision=0;
const overlayCache=new Map();
const worker=new Worker(new URL('./compute-worker.mjs',import.meta.url),{type:'module'});
const plots={e:new Plot($('#plot-e'),{label:'Absorption spectrum',xlabel:'Energy (eV)'}),k:new Plot($('#plot-k'),{label:'EXAFS oscillation',xlabel:'k (Å⁻¹)'}),r:new Plot($('#plot-r'),{label:'Fourier transform',xlabel:'R (Å)'}),residual:new Plot($('#plot-residual'),{label:'Residual',xlabel:'R (Å)'})};
const structureView=new StructureView($('#structure-viewport'));
// Keep fitting actions alongside parameters; Fourier settings belong to R view.
 const fitActions=document.createElement('div');fitActions.className='fit-actions';const fitHeader=document.createElement('div');fitHeader.className='fit-header';$('.controls').prepend(fitHeader);fitHeader.append(fitActions);const fitStatusBox=document.createElement('section');fitStatusBox.id='fit-status';fitStatusBox.className='fit-state';fitStatusBox.setAttribute('role','status');fitStatusBox.setAttribute('aria-live','polite');fitHeader.append(fitStatusBox);for(const id of ['strategy-shortcut','run-fit','cancel-fit'])fitActions.append($('#'+id));
 $('#fourier-controls').append($('#fit-kmin').closest('.row'),$('#fit-kweight').closest('.row'),$('#fit-window').closest('.field'));
 plots.eResidual=new Plot($('#plot-e-residual'),{label:'Absorption residual',xlabel:'Energy (eV)'});
 plots.kResidual=new Plot($('#plot-k-residual'),{label:'EXAFS residual',xlabel:'k (Å⁻¹)'});
 $('#structure-cutoff').onchange=e=>{const v=+e.target.value;if(Number.isFinite(v)&&v>=.5&&v<=12){structureView.configure({cutoff:v});updateStructure();}};
 $('#chart-kweight').onchange=e=>{const r=record();if(!r)return;useCurrent();remember(r);r.fitConfig.kweight=+e.target.value;logEvent(r,'settings',{kweight:r.fitConfig.kweight});changed(r);renderControls();};
 $('#model-display').onchange=()=>{historyResult=null;const r=record();if(r)r.showDifference=$('#model-display').value==='fitted';if($('#model-display').value==='comparison'&&r?.snapshots.length&&!r.snapshots.some(s=>s.show)){r.snapshots.at(-1).show=true;renderSnapshots();}lastComputed=null;schedule();renderPlots();};
 function setFitRange(range){const r=record();if(!r||range[1]-range[0]<.0999)return;useCurrent();remember(r);r.fitConfig.rmin=Number(Math.max(0,range[0]).toFixed(2));r.fitConfig.rmax=Number(Math.min(8,range[1]).toFixed(2));logEvent(r,'settings',{rmin:r.fitConfig.rmin,rmax:r.fitConfig.rmax});for(const p of [plots.r,plots.residual])p.setMode('inspect');changed(r);renderControls();showTab('fit');renderPlots();}
 for(const p of [plots.r,plots.residual])p.onRangeSelect=setFitRange;
 $('#select-r-range').onclick=()=>{useCurrent();renderPlots();schedule();plots.r.setMode('range');plots.residual.setMode('range');};
let structureKey=null;
const pathAudits=new Map();
const record=()=>records.find(r=>r.id===activeId);
function toast(message){$('#toast').textContent=message;$('#toast').hidden=false;clearTimeout(toastTimer);toastTimer=setTimeout(()=>$('#toast').hidden=true,2200);}
function error(err){if(err.code==='TASK_BUSY'){toast(err.message);return;}$('#main-error').textContent=err.message??String(err);$('#main-error').hidden=false;toast(err.message??String(err));}
function clearError(){$('#main-error').hidden=true;}
async function api(path,body,options={}){const conn=options.connection??connection;const headers={'X-EXAFS-Token':conn.token};if(body!==undefined&&!options.binary)headers['Content-Type']='application/json';const response=await fetch(conn.url+path,{signal:options.timeout?AbortSignal.timeout(options.timeout):undefined,method:body===undefined?'GET':'POST',headers,body:body===undefined?undefined:options.binary?body:JSON.stringify(body)});
 if(!response.ok){let value;try{value=await response.json();}catch{}const failure=Error(value?.error??('Service returned '+response.status));failure.httpStatus=response.status;throw failure;}return options.blob?response.blob():response.json();}
async function connect(conn){connection=conn;await api('/api/v1/check',undefined,{timeout:8000});const health=await api('/api/v1/health',undefined,{timeout:8000});serviceVersion=health.version;$('#connection').textContent='Service ready · '+health.version;$('#offline').hidden=true;return health;}
function newRecord(name,raw,source={}){return {id:recordId(),name,raw,source,processing:{element:'',edge:'K',settings:{}},processed:null,modelId:null,state:null,baseline:null,fit:null,pendingFit:null,fitHistory:[],fitConfig:clone(configDefaults),fitMode:'coordination',fitOutcome:null,cancelRequested:false,links:{amplitude:true,dr:true,sigma2:true},specs:[],snapshots:[],undo:[],redo:[],revision:0,dataRevision:0,overlay:false,job:null};}
function dataset(r=record()){if(!r?.processed)return null;const m=models[r.modelId]?.result;if(!m)return r.processed;return {...r.processed,paths:m.paths,groups:m.groups,provider:m.provider,local_environment:m.local_environment,catalog:m.catalog,metadata:{...r.processed.metadata,...m.metadata},provenance:{...r.processed.provenance,...m.provenance}};}
function attachModel(r,m,source){if(!r.processed)throw Error('Preprocess this spectrum before attaching a model.');if(r.processed.metadata.absorber!==m.metadata.absorber||r.processed.metadata.edge!==m.metadata.edge)throw Error('The model absorber and edge must match the spectrum.');models[m.metadata.model_id]={result:m,source};r.modelId=m.metadata.model_id;r.state=canonicalState(dataset(r));r.state.calibrated_s02=r.fitConfig.calibrated_s02;r.state.amplitude_mode=r.fitConfig.calibrated_s02?'calibrated':'effective';r.fitOutcome=null;r.baseline=clone(r.state);r.fitConfig.group_selection='peak_in_interval';r._fitScopeKey=null;r.specs=[];r.fit=null;r.pendingFit=null;r.snapshots=[];r.undo=[];r.redo=[];r.dataRevision++;r.revision++;rebuildSpecs(r);logEvent(r,'attach',{model:m.metadata.model_id,structure:source?.structure_name,absorber:source?.absorber_index,format:source?.format,radius:source?.radius,paths:m.paths.length,feff:source?.feff_settings,reused:m.metadata.feff_reused});}
function rebuildSpecs(r){const d=dataset(r);if(!d?.groups.length||!r.state)return;ensureFitScope(r,d);const old=new Map(r.specs.map(p=>[p.role+'__'+p.scope,p]));const enabled=d.groups.filter(g=>r.state.groups[g.id].enabled&&r.fitConfig.fit_groups.includes(g.id)),first=d.groups[0];const out=[];
 const add=(role,scope,value,lo,hi)=>{const previous=old.get(role+'__'+scope);out.push({role,scope,value,minimum:Math.min(previous?.minimum??lo,value),maximum:Math.max(previous?.maximum??hi,value),vary:previous?.vary??(role!=='amplitude')});};
 add('de0','all',r.state.de0,-15,15);
 for(const role of ['amplitude','dr','sigma2'])for(const g of role==='amplitude'&&(r.fitMode!=='effective'||r.fitConfig.calibrated_s02)?enabled:r.links[role]?enabled.slice(0,1):enabled){if(role==='amplitude'&&r.fitConfig.calibrated_s02&&g.type==='SS'){const factor=g.degen/r.fitConfig.calibrated_s02;add('coordination',g.id,r.state.groups[g.id].amplitude*factor,0,Math.min(4*factor,Math.ceil(1.25*g.degen)));continue;}const scale=g.reff/first.reff,bounds={amplitude:[0,2.4],dr:[-.08,.08],sigma2:[0,.02]}[role];let value=r.state.groups[g.id][role];if(role==='dr'&&r.links[role])value/=scale;add(role,r.links[role]&&!(role==='amplitude'&&(r.fitMode!=='effective'||r.fitConfig.calibrated_s02))?'all':g.id,value,bounds[0]*(role==='dr'&&!r.links[role]?scale:1),bounds[1]*(role==='dr'&&!r.links[role]?scale:1));}
 r.specs=out.sort((a,b)=>(a.scope!=='all')-(b.scope!=='all'));
}
function capture(r){return {state:clone(r.state),links:clone(r.links),specs:clone(r.specs),fitConfig:clone(r.fitConfig),fitMode:r.fitMode};}
function parameterLimits(r,p){if(p.role==='coordination')return [0,4*dataset(r).groups.find(g=>g.id===p.scope).degen/r.fitConfig.calibrated_s02];if(p.role==='dr'){const d=dataset(r),scale=p.scope==='all'?1:d.groups.find(g=>g.id===p.scope).reff/d.groups[0].reff;return [-.15*scale,.15*scale];}return {amplitude:[0,4],sigma2:[0,.05],de0:[-30,30]}[p.role];}
function remember(r,before=capture(r)){r.undo.push(before);if(r.undo.length>60)r.undo.shift();r.redo=[];if(activeId===r.id){$('#undo').disabled=false;$('#redo').disabled=true;}}
function changed(r){r.revision++;clearError();updateStructure();schedule();renderTag();}
function setParameter(r,spec,value){const d=dataset(r);if(!Number.isFinite(value)||value<spec.minimum||value>spec.maximum)throw Error('Parameter is outside its bounds.');useCurrent();if(spec.role==='de0')r.state.de0=value;else for(const g of d.groups){if(!r.state.groups[g.id].enabled||!['all',g.id].includes(spec.scope)||(workMode()==='fit'&&!r.fitConfig.fit_groups?.includes(g.id)))continue;const scale=spec.role==='dr'&&spec.scope==='all'?g.reff/d.groups[0].reff:1;if(spec.role==='coordination')r.state.groups[g.id].amplitude=value*r.fitConfig.calibrated_s02/g.degen;else r.state.groups[g.id][spec.role]=value*scale;}spec.value=value;changed(r);}
function stateMatches(a,b){return JSON.stringify(a)===JSON.stringify(b);}
function renderTag(){const r=record(),status=renderFitStatus($('#fit-status'),r);$('#state-tag').textContent=!r?'No data':!r.processed?'Raw data':!r.state?'Processed':r.fit&&status.state!=='modified'?(r.fit.converged===true?'Fit solution':r.fit.converged===false?'Current best':'Fit saved'):r.fit?'Modified since fit':'Exploring';}
function renderLibrary(){$('#spectrum-list').innerHTML=records.map(r=>'<div class="spectrum '+(r.id===activeId?'active':'')+'" data-record="'+r.id+'"><input type="checkbox" aria-label="Compare '+escape(r.name)+'" '+(r.overlay?'checked':'')+'><div><div class="name">'+escape(r.name)+'</div><div class="meta">'+escape(r.processing.element+' '+r.processing.edge)+' · '+(r.job?'Computing':r.fit?'Fit saved':r.state?'Model ready':r.processed?'Processed':'Raw data')+'</div></div></div>').join('');
 $$('#spectrum-list .spectrum').forEach(el=>{el.onclick=e=>{const r=records.find(r=>r.id===el.dataset.record);if(e.target.tagName==='INPUT'){r.overlay=e.target.checked;schedule();return;}if(activeId!==r.id){navigationRevision++;useCurrent();activeTab=r.workMode==='fit'?'fit':'explore';showTab(activeTab);}activeId=r.id;lastComputed=null;for(const p of Object.values(plots))p.reset();render();};});}
function syncWorkMode(){
 const mode=workMode(),fitting=mode==='fit';document.body.dataset.workMode=mode;
 $$('[data-mode]').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.mode===mode)));
 $('#amplitude-setup .field').firstChild.textContent=fitting?'Fit amplitude as':'Amplitude parameter';$('#calibration-state').hidden=!fitting;$('#mode-heading').textContent=fitting?'Fit settings':'Model parameters';
 fitHeader.hidden=!fitting&&!activeTaskKind(record());
 $('#run-fit').hidden=!fitting;$('#strategy-shortcut').hidden=!fitting;
 $('#panel-fit').hidden=!fitting||activeTab!=='fit';
 if(!fitting)showTab('explore');
}
function switchMode(mode){
 const r=record();emptyMode=mode;if(r)r.workMode=mode;
 useCurrent();
 if(mode==='fit'&&canPlotFit(r,r?.fit))$('#model-display').value='fitted';
 if(r){r.spectrumView=mode==='fit'?'r':'all';r.showDifference=mode==='fit'&&!!r.fit;}
 showTab(mode==='fit'?'fit':'explore');render();
}
$$('[data-mode]').forEach(b=>b.onclick=()=>switchMode(b.dataset.mode));
function showTab(name){activeTab=name;$$('[data-tab]').forEach(b=>b.classList.toggle('active',b.dataset.tab===name));for(const s of ['explore','fit','results'])$('#panel-'+s).hidden=s!==name;}
function render(){
 const r=record(),d=dataset();syncWorkMode();renderLibrary();renderTag();
 $('#spectrum-title').textContent=r?.name??'Start with an experimental spectrum';
 $('#spectrum-meta').textContent=r?(r.processing.element+' '+r.processing.edge+' edge · '+r.raw.energy.length+' raw points'+(r.processed?' · E₀ '+r.processed.experiment.e0.toFixed(3)+' eV':'')+(d?.paths.length?' · '+d.paths.length+' paths':' · No structure required for preprocessing')):'Import μ(E), transmission, fluorescence or yield data. Choose an example to explore the full workflow.';
 for(const id of ['process','structure','merge','save-project','export'])$('#'+id).disabled=!r;
 for(const id of ['process','structure','edit-structure'])$('#'+id).disabled=!r||!!activeTaskKind(r);
 $('#run-fit').disabled=!r?.state||!!r?.job||!!r?.submitting;
 $('#cancel-fit').disabled=!r?.job||!!r?.cancelRequested;$('#run-fit').textContent=activeTaskKind(r)==='fit'?'Fitting…':r?.fit||r?.fitHistory?.length?'Fit again':'Start fit';$('#cancel-fit').textContent=r?.cancelRequested?'Stopping…':activeTaskKind(r)&&activeTaskKind(r)!=='fit'?'Stop calculation':'Stop fit';
 $('#restore-fit').disabled=!r?.fit;
 $('#undo').disabled=!r?.undo.length;$('#redo').disabled=!r?.redo.length;$('#snapshot').disabled=!r?.state;
 $('#model-note').textContent=d?.paths.length?(d.metadata.feff_reused?'Cached FEFF model':'FEFF model')+' · '+(d.metadata.structure_name??d.metadata.formula):'Attach a matching structure to enable forward calculation and Fit.';
 setSpectrumView(r?.spectrumView??(workMode()==='fit'?'r':'all'));$('#strategy-shortcut').textContent=algorithmShortLabels[r?.fitConfig.algorithm??configDefaults.algorithm];renderControls();renderResults();renderSnapshots();updateStructure();renderPaths();schedule();
}
function renderControls(){
 const r=record(),d=dataset();ensureFitScope(r,d);const display=$('#model-display');display.querySelector('[value=fitted]').disabled=!canPlotFit(r,chosenFit(r));display.querySelector('[value=comparison]').disabled=!r?.snapshots?.length;if(display.selectedOptions[0]?.disabled)display.value='current';$('#links').innerHTML=r?['amplitude','dr','sigma2'].filter(role=>role!=='amplitude'||r.fitMode==='effective').map(role=>'<label class="check"><input type="checkbox" data-link="'+role+'" '+(r.links[role]?'checked':'')+'>Share '+escape(roleLabels[role])+' across fit groups</label>').join(''):'';
 $$('[data-link]').forEach(el=>el.onchange=()=>{remember(r);r.links[el.dataset.link]=el.checked;logEvent(r,'settings',{parameter:el.dataset.link,shared:el.checked});rebuildSpecs(r);if(el.checked){const p=r.specs.find(p=>p.role===el.dataset.link);if(p)setParameter(r,p,p.value);}changed(r);renderControls();});
 const scope=$('#scope'),prev=scope.value;scope.innerHTML='<option value="all">All parameters</option>'+(d?.groups??[]).filter(g=>r?.state?.groups[g.id].enabled&&(workMode()==='forward'||r.fitConfig.fit_groups?.includes(g.id))).map(g=>'<option value="'+g.id+'">'+escape(g.label)+'</option>').join('');scope.value=[...scope.options].some(o=>o.value===prev)?prev:'all';$('#scope-field').hidden=!r||workMode()==='fit'&&Object.values(r.links).every(Boolean)&&!r.fitConfig.calibrated_s02;
 $('#coordination-setup').querySelector('p.note').hidden=true;$('#s02').value=r?.fitConfig.calibrated_s02??.9;$('#s02-basis').value=r?.fitConfig.s02_basis==='reference'?'reference':'assumed';$('#fit-quantity').value=r?.fitMode??'coordination';$('#coordination-setup').hidden=r?.fitMode==='effective';$('#effective-setup').hidden=r?.fitMode!=='effective';$('#calibration-state').textContent=r?.fitConfig.calibrated_s02?'S₀² is fixed while N is fitted for selected single-scattering groups.':'Set fixed S₀² to enable coordination-number fitting.';
 $('#path-groups').innerHTML=(d?.groups??[]).map(g=>'<label class="group-item"><input type="checkbox" data-group="'+g.id+'" '+(r.state?.groups[g.id].enabled?'checked':'')+'><span>'+escape(g.label)+'</span><small>'+g.count+' '+g.type+'</small></label>').join('');
 $$('[data-group]').forEach(el=>el.onchange=()=>{remember(r);r.state.groups[el.dataset.group].enabled=el.checked;logEvent(r,'inclusion',{group:el.dataset.group,enabled:el.checked});rebuildSpecs(r);changed(r);renderControls();});
 for(const[key,val]of Object.entries(r?.fitConfig??configDefaults)){const el=$('#fit-'+key);if(el)el.value=typeof val==='number'?Number(val.toPrecision(6)):val;}
 $('#model-group-settings summary').textContent=workMode()==='forward'?'Model groups':'Parameter sharing & model groups';renderFitScope(r,d);$('#chart-kweight').value=r?.fitConfig.kweight??2;$('#fit-dk').parentElement.firstChild.textContent=r?.fitConfig.window==='kaiser'?'Kaiser window parameter dk':r?.fitConfig.window==='sine'?'Sine window extension dk (Å⁻¹)':'Window taper dk (Å⁻¹)';renderParameters();updateFourierControls();
}
function renderFitScope(r,d){
 const host=$('#fit-group-scope');host.innerHTML=scopePanel(r,d);
 $('#fit-group-selection')?.addEventListener('change',e=>{remember(r);r.fitConfig.group_selection=e.target.value;logEvent(r,'settings',{group_selection:e.target.value});ensureFitScope(r,d);rebuildSpecs(r);changed(r);renderControls();});
 $$('[data-fit-group]').forEach(el=>el.onchange=()=>{remember(r);r.fitConfig.group_selection='manual';const ids=new Set(r.fitConfig.fit_groups);el.checked?ids.add(el.dataset.fitGroup):ids.delete(el.dataset.fitGroup);r.fitConfig.fit_groups=[...ids];logEvent(r,'settings',{fit_groups:[...ids]});rebuildSpecs(r);changed(r);renderControls();});
}
function forwardParameters(r,d){
 const specs=[{role:'de0',scope:'all',value:r.state.de0,minimum:-30,maximum:30}];
 for(const g of d.groups){
  const s=r.state.groups[g.id];if(!s.enabled)continue;
  const factor=r.fitConfig.calibrated_s02&&g.type==='SS'?g.degen/r.fitConfig.calibrated_s02:0;
  for(const [role,value,lo,hi] of [[factor?'coordination':'amplitude',factor?s.amplitude*factor:s.amplitude,0,factor?Math.ceil(1.25*g.degen):4],['dr',s.dr,-.15*g.reff/d.groups[0].reff,.15*g.reff/d.groups[0].reff],['sigma2',s.sigma2,0,.05]])
   specs.push({role,scope:g.id,value,minimum:Math.min(lo,value),maximum:Math.max(hi,value)});
 }
 return specs;
}
function renderParameters(){
 const r=record(),d=dataset(),scope=$('#scope').value;if(!r?.state){$('#parameters').innerHTML='<p class="note">Preprocess a spectrum and attach a structure to enable parameters.</p>';return;}
 rebuildSpecs(r);
 const forward=workMode()==='forward';
 const specs=forward?forwardParameters(r,d):r.specs;
 const make=p=>{const i=specs.indexOf(p),title=(p.role==='amplitude'&&d.groups.find(g=>g.id===p.scope)?.type==='MS'?'Multiple-scattering signal multiplier A':roleLabels[p.role])+(p.scope==='all'?'':(' · Path group '+(d.groups.findIndex(g=>g.id===p.scope)+1)));return '<div class="param" data-parameter-scope="'+p.scope+'"><div class="param-title"><label for="value-'+i+'">'+escape(title)+'</label><input id="value-'+i+'" aria-label="Value '+escape(title)+'" data-number="'+i+'" type="number" step="any" min="'+Number(p.minimum.toPrecision(5))+'" max="'+Number(p.maximum.toPrecision(5))+'" value="'+Number(p.value.toPrecision(5))+'"></div><input aria-label="'+escape(title)+'" data-slider="'+i+'" type="range" min="'+Number(p.minimum.toPrecision(5))+'" max="'+Number(p.maximum.toPrecision(5))+'" step="'+(p.maximum-p.minimum)/1000+'" value="'+p.value+'"><div class="parameter-options"><label><input aria-label="Vary '+escape(title)+'" type="checkbox" data-vary="'+i+'" '+(p.vary?'checked':'')+'>Fit this parameter</label><details><summary>Bounds</summary><div class="bounds"><input aria-label="Lower bound '+escape(title)+'" data-bound="minimum" data-index="'+i+'" type="number" step="any" value="'+Number(p.minimum.toPrecision(5))+'"><span>to</span><input aria-label="Upper bound '+escape(title)+'" data-bound="maximum" data-index="'+i+'" type="number" step="any" value="'+Number(p.maximum.toPrecision(5))+'"></div></details></div></div>';};
 const pendingN=r.fitMode!=='effective'&&!r.fitConfig.calibrated_s02;
 const pending=pendingN?d.groups.filter(g=>g.type==='SS'&&r.state.groups[g.id].enabled&&(scope==='all'||scope===g.id)).map(g=>'<div class="param pending-coordination" data-coordination-pending><strong>Coordination number N</strong><span> · Path group '+(d.groups.indexOf(g)+1)+'</span><p class="note">Fix S₀² above to enable this parameter.</p><small><span>Reference structure coordination N₀</span> = '+Number(g.degen.toPrecision(5))+'</small></div>').join(''):'';
 const visible=specs.filter(p=>(scope==='all'||p.scope==='all'||p.scope===scope)&&!(pendingN&&p.role==='amplitude'&&d.groups.find(g=>g.id===p.scope)?.type==='SS'));
 const global=visible.filter(p=>p.scope==='all');
 const groups=d.groups.filter(g=>visible.some(p=>p.scope===g.id));
 $('#parameters').innerHTML='<section class="global-parameters"><h3>Global parameters</h3>'+global.map(make).join('')+'</section>'+pending+groups.map(g=>'<section class="group-parameters" data-parameter-group="'+g.id+'"><button class="group-focus" data-focus-group="'+g.id+'" title="Show this group in the structure"><span>Path group '+(d.groups.indexOf(g)+1)+'</span><strong>'+escape(g.label)+'</strong><small>Show in structure</small></button>'+visible.filter(p=>p.scope===g.id).map(make).join('')+'</section>').join('');
 $$('button[data-focus-group]').forEach(el=>el.onclick=()=>focusParameterGroup(el.dataset.focusGroup,true));
 $$('[data-parameter-group]').forEach(el=>el.onfocusin=e=>{if(!e.target.closest('button,summary'))focusParameterGroup(el.dataset.parameterGroup);});
 syncGroupHighlight();
 $$('[data-number]').forEach(el=>el.onchange=()=>{try{const before=capture(r);const p=specs[+el.dataset.number],previous=p.value;setParameter(r,p,Number(el.value));logParameter(r,p,previous);remember(r,before);renderParameters();$('#undo').disabled=false;}catch(e){error(e);renderParameters();}});
 $$('[data-slider]').forEach(el=>{el.onpointerdown=()=>{mutationStart={id:r.id,before:capture(r),previous:specs[+el.dataset.slider].value};};el.oninput=()=>{try{if(!mutationStart){mutationStart={id:r.id,before:capture(r),previous:specs[+el.dataset.slider].value};}const i=+el.dataset.slider;setParameter(r,specs[i],+el.value);$$('[data-number="'+i+'"]').forEach(n=>n.value=Number((+el.value).toPrecision(5)));}catch(e){error(e);}};el.onchange=()=>{if(mutationStart){remember(r,mutationStart.before);logParameter(r,specs[+el.dataset.slider],mutationStart.previous);mutationStart=null;}renderParameters();$('#undo').disabled=false;};});
 $$('[data-vary]').forEach(el=>el.onchange=()=>{remember(r);r.specs[+el.dataset.vary].vary=el.checked;logEvent(r,'settings',{parameter:r.specs[+el.dataset.vary].role,group:r.specs[+el.dataset.vary].scope,vary:el.checked});changed(r);renderParameters();});
 $$('[data-bound]').forEach(el=>el.onchange=()=>{try{const p=r.specs[+el.dataset.index],v=+el.value,lo=el.dataset.bound==='minimum'?v:p.minimum,hi=el.dataset.bound==='maximum'?v:p.maximum;if(!Number.isFinite(v)||lo>=hi||p.value<lo||p.value>hi)throw Error('Bounds must be finite, ordered and include the current value.');const limits=parameterLimits(r,p);if(lo<limits[0]||hi>limits[1])throw Error('Supported '+p.role+' bounds: '+limits[0]+' to '+limits[1]+'.');remember(r);p[el.dataset.bound]=v;logEvent(r,'settings',{parameter:p.role,group:p.scope,minimum:lo,maximum:hi});changed(r);renderParameters();}catch(e){error(e);renderParameters();}});
}
function renderSnapshots(){const r=record();$('#snapshots').innerHTML=r?.snapshots.length?r.snapshots.map((s,i)=>'<div class="snapshot"><input type="checkbox" data-snapshot-show="'+i+'" '+(s.show?'checked':'')+'><span>'+escape(s.name)+'</span><button class="small" data-snapshot-restore="'+i+'">Restore</button></div>').join(''):'No snapshots yet.';
 $$('[data-snapshot-show]').forEach(el=>el.onchange=()=>{r.snapshots.forEach((s,i)=>s.show=i===+el.dataset.snapshotShow&&el.checked);$('#model-display').value=el.checked?'comparison':'current';lastComputed=null;renderSnapshots();renderControls();schedule();});
 $$('[data-snapshot-restore]').forEach(el=>el.onclick=()=>{const s=r.snapshots[+el.dataset.snapshotRestore];remember(r);r.state=clone(s.state);changed(r);render();});
}
function schedule(){if(workerBusy){workerQueued=true;return;}const r=plotRecord(record()),d=dataset(r);if(!d){lastComputed=null;renderPlots();return;}workerBusy=true;workerQueued=false;const key=r.id+':'+r.dataRevision+':'+r.modelId;const candidate=r.snapshots.find(s=>s.show)?.state;
 worker.postMessage({id:++sequence,recordId:r.id,revision:r.revision,displayMode:$('#model-display').value,datasetKey:key,...(key!==lastDatasetKey?{dataset:d}:{}),state:r.state,weight:r.fitConfig.kweight,window:r.fitConfig,baseline:r.baseline,fit:r.fit?.state,candidate,selectedPathIds:pathSelection(r,d),contributions:false});lastDatasetKey=key;
}
worker.onmessage=e=>{workerBusy=false;const m=e.data,r=plotRecord(record());if(m.error){error(Error(m.error));}else if(r?.id===m.recordId&&m.datasetKey===r.id+':'+r.dataRevision+':'+r.modelId&&m.revision===r.revision&&m.displayMode===$('#model-display').value){lastComputed=m;renderPlots();$('#compute-time').textContent='';}if(workerQueued)schedule();};
worker.onerror=e=>{workerBusy=false;error(Error('Forward worker: '+e.message));};
function sessionKey(){
 const scope='exafs-session-'+connection.workspaceId;
 let key=sessionStorage.getItem(scope);if(!key){key=recordId();sessionStorage.setItem(scope,key);}return scope+'-'+key;
}
let saveChain=Promise.resolve();
function persist(){
 if(!records.length||!connection.workspaceId)return;
 saveChain=saveChain.catch(()=>{}).then(()=>saveSession(sessionKey(),project(true))).catch(()=>{
  $('#main-error').textContent='The operation log could not be saved.';$('#main-error').hidden=false;
 });
}
function logEvent(r,step,details={},status=null,runId=null,started=null){
 if(!r)return;
 const times=r.job&&r.job.id===runId?r.job.status:null;
 const timestamp=status==='running'?times?.started_at:['succeeded','partial','cancelled','interrupted','failed'].includes(status)?times?.finished_at:null;
 const at=timestamp?new Date(timestamp):new Date(),event={id:recordId(),time:localTime(at),spectrum:r.name,spectrumId:r.id,modelId:r.modelId,step,status,runId,
  ...(started?{started:localTime(new Date(started)),durationSeconds:Math.max(0,(at.getTime()-started)/1000)}:{}),details:clone(details),...(times?.started_at?{executionStarted:times.started_at}:{}),...(times?.finished_at?{executionEnded:times.finished_at}:{})};
 (r.events??=[]).push(event);persist();return event;
}
function logParameter(r,p,previous){
 if(p.value!==previous)logEvent(r,'parameter',{parameter:p.role,group:p.scope,previous,value:p.value,unit:({de0:'eV',dr:'Å',sigma2:'Å²'})[p.role]??'1'});
}
function importEvent(r){
 logEvent(r,'import',{points:r.raw.energy.length,energyMin:r.raw.energy[0],energyMax:r.raw.energy.at(-1),mapping:r.source?.mapping,element:r.processing.element,edge:r.processing.edge});
}
function showJournal(){
 const r=record();if(!r)return;
 const events=r.events??[],runs=[...new Set(events.filter(e=>e.step==='fit'&&e.runId).map(e=>e.runId))];
 const opts=runs.map((id,i)=>'<option value="'+escape(id)+'">'+(i+1)+' · '+escape(events.find(e=>e.runId===id).time)+'</option>').join('');
 const selected=()=>events.filter(e=>!$('#log-run').value||e.runId===$('#log-run').value);
 const zh=()=>$('#language').value==='zh';
 function exportLog(type){
  const rows=selected(),data=type==='json'?JSON.stringify(rows,null,2):rows.map(e=>operationText(e,zh())+'\n'+detailsText(e,zh())).join('\n\n');
  download(safeName(r.name)+'-log.'+type,data,type==='txt'?'text/plain;charset=utf-8':'application/json');
 }
 dialog('Operation log','<label class="field"><span>Fit run</span><select id="log-run"><option value="">All operations</option>'+opts+'</select></label><div class="journal-list"></div>',[
  {label:'Export text',run:()=>exportLog('txt')},{label:'Export JSON',run:()=>exportLog('json')}],()=>$('#language').removeEventListener('change',paint));
 function paint(){const host=$('.journal-list');if(!host)return;host.innerHTML=selected().map(e=>'<details data-user-text><summary>'+escape(operationText(e,zh()))+'</summary><pre>'+escape(detailsText(e,zh()))+'</pre></details>').join('')||'<p>No recorded operations.</p>';}
 $('#log-run').onchange=paint;$('#language').addEventListener('change',paint);paint();
}
function renderLegend(host,lines,key,r){
 host.replaceChildren();
 for(const line of lines){
  const shown=!r?.hiddenSeries?.[key]?.includes(line.id),button=document.createElement('button');button.type='button';button.className='legend-toggle'+(shown?'':' is-hidden');button.dataset.legendSeries=line.id;button.dataset.legendPlot=key;button.setAttribute('aria-pressed',String(shown));button.title=shown?'Hide curve (display only)':'Show curve (display only)';
  button.innerHTML='<svg width="28" height="12" aria-hidden="true"><line x1="0" x2="28" y1="6" y2="6" stroke="'+line.color+'" stroke-width="2" stroke-dasharray="'+(line.dash??'')+'"/></svg><span>'+escape(line.label)+'</span>';
  button.onclick=()=>{if(!r)return;r.hiddenSeries??={};const target=record();target.hiddenSeries??={};for(const plot of key==='all'?['all','e','k','r']:[key]){const hidden=target.hiddenSeries[plot]??[];target.hiddenSeries[plot]=shown?[...new Set([...hidden,line.id])]:hidden.filter(id=>id!==line.id);}renderPlots();[...host.querySelectorAll('button')].find(el=>el.dataset.legendSeries===line.id)?.focus({preventScroll:true});};host.append(button);
 }
}
function renderPlots(){updateFourierControls();
 const r=plotRecord(record()),d=dataset(r),valid=lastComputed&&r&&lastComputed.recordId===r.id&&lastComputed.revision===r.revision&&lastComputed.displayMode===$('#model-display').value&&lastComputed.datasetKey===r.id+':'+r.dataRevision+':'+r.modelId,out=valid?lastComputed:null;
 const rawOption=$('#energy-mode option[value=raw]');
 rawOption.disabled=!!d&&(!d.experiment.mu||!d.experiment.pre_edge);
 if(rawOption.disabled&&$('#energy-mode').value==='raw')$('#energy-mode').value='normalized';
 const e=[],k=[],rr=[],er=[],kr=[],res=[],raw=$('#energy-mode').value==='raw',mode=$('#model-display').value,model=out?.[mode==='comparison'?'candidate':mode],part=$('#r-mode').value,weight=r?.fitConfig.kweight??2;
 const exp={id:'exp',label:'Experiment',color:'#111111',width:2.4},mod={id:'model',label:mode==='fitted'?'Fitted model':mode==='comparison'?'Saved parameter set':'Current model',color:'#B2182B',width:2,dash:mode==='fitted'?'7 3':''};
 const energyValues=curve=>energyCurve(d.experiment,curve,raw);
 if(r){
  if(d){const ex=d.experiment;e.push({...exp,x:ex.energy,y:raw?ex.mu:ex.norm});k.push({...exp,x:d.k,y:ex.chi.map((v,i)=>v*d.k[i]**weight)});
   if(out){rr.push({...exp,x:out.experimentFT.r,y:out.experimentFT[part]});if(model){const em=energyValues(model.energy);e.push({...mod,x:ex.energy,y:em});k.push({...mod,x:d.k,y:Array.from(model.chi,(v,i)=>v*d.k[i]**weight)});rr.push({...mod,x:model.ft.r,y:model.ft[part]});er.push({id:'res',label:'Residual',x:ex.energy,y:difference(raw?ex.mu:ex.norm,em),color:'#B2182B'});kr.push({id:'res',label:'Residual',x:d.k,y:difference(ex.chi,model.chi,d.k,weight),color:'#B2182B'});for(const component of ['re','im'])res.push({id:component,label:component==='re'?'Real part':'Imaginary part',x:model.ft.r,y:difference(out.experimentFT[component],model.ft[component]),color:component==='re'?'#0072B2':'#D55E00',dash:component==='im'?'5 3':''});}
    for(const c of out.pathContributions??[]){const index=d.paths.findIndex(p=>p.id===c.id),style={id:c.id,label:'Path '+(index+1),color:pathColor(index),dash:pathDash(index),width:1.5};k.push({...style,x:d.k,y:Array.from(c.chi,(v,i)=>v*d.k[i]**weight)});rr.push({...style,x:c.ft.r,y:c.ft[part]});}updatePathMetrics(out.pathMetrics??[],d,r);
   }
   if($('#show-background').checked){e.push({id:'bkg',label:'Atomic background μ₀(E)',x:ex.energy,y:raw?ex.bkg_norm.map((v,i)=>v*ex.edge_step+ex.pre_edge[i]):ex.bkg_norm,color:'#0072B2',dash:'7 3'});if(raw){e.push({id:'pre',label:'pre_edge',x:ex.energy,y:ex.pre_edge,color:'#009E73',dash:'2 3'});e.push({id:'post',label:'post_edge',x:ex.energy,y:ex.post_edge,color:'#A05A00',dash:'9 3 2 3'});}}
  }else e.push({...exp,x:r.raw.energy.map(v=>v+(r.processing.settings.energy_shift??0)),y:r.raw.mu.map((v,i)=>r.raw.mask?.[i]===false?NaN:v)});
  for(const other of records.filter(o=>o.overlay&&o.id!==r.id)){const od=other.processed;if(!od||!d)continue;const style={id:other.id,label:other.name,color:'#667085',dash:'3 3',width:1.2};e.push({...style,x:od.experiment.energy,y:raw?od.experiment.mu:od.experiment.norm});k.push({...style,x:od.k,y:od.experiment.chi.map((v,i)=>v*od.k[i]**weight)});if(r.fitConfig.kmax+r.fitConfig.dk/2<=od.k.at(-1)){const ft=transform({...od,window:ftWindow(od.k,r.fitConfig.kmin,r.fitConfig.kmax,r.fitConfig.dk,r.fitConfig.window),ftConfig:r.fitConfig},od.experiment.chi,weight);rr.push({...style,x:ft.r,y:ft[part]});}}
 }
 $('#k-title').textContent='EXAFS · k'+['','¹','²','³'][weight]+'χ(k)';
 $('#energy-note').textContent=d?.paths?.length?'Absorption reconstructed from EXAFS and the experimental background.':d?'Processed experimental absorption. Attach a matching structure to compare a model.':'Raw experimental signal. Process spectrum to normalize μ(E) and extract χ(k).';
 $('#r-contribution-note').textContent=model?.ft.valid===false?model.ft.reason:out?.experimentFT.valid===false?out.experimentFT.reason:'';
 $('#window-label').textContent=r?({hanning:'Hanning',parzen:'Parzen',welch:'Welch',sine:'Sine',kaiser:'Kaiser–Bessel'}[r.fitConfig.window??'hanning'])+' · k = '+r.fitConfig.kmin.toFixed(2)+'–'+r.fitConfig.kmax.toFixed(2)+' Å⁻¹ · dk = '+r.fitConfig.dk.toFixed(2):'';
 $('#fit-range-label').hidden=r?.spectrumView!=='r'||workMode()!=='fit';$('#fit-range-label').textContent=r?'R fit interval: '+r.fitConfig.rmin.toFixed(2)+'–'+r.fitConfig.rmax.toFixed(2)+' Å':'';
 $('#model-note').textContent='';const saved=r?.snapshots.find(s=>s.show);$('#model-curve-note').hidden=mode!=='comparison';$('#model-curve-note').innerHTML=mode==='comparison'?'<span>Saved parameter set</span>: '+escape(saved?.name??''):'';
 const which=r?.spectrumView??'all',lines=which==='all'?[...new Map([...e,...k,...rr].map(l=>[l.id,l])).values()]:which==='e'?e:which==='r'?rr:k;
 const available=!!model&&which!=='all'&&({e:er,k:kr,r:res}[which]??[]).some(l=>l.y.some(Number.isFinite));
 const fitted=mode==='fitted',show=available&&(r?.showDifference??fitted);
 $('#difference-control').hidden=!available;$('#show-difference').checked=!!show;
 $('#difference-control span').textContent=which==='r'&&fitted?'Show fit residual':'Show difference';
 for(const card of $$('.residual-card')){
  const space=card.parentElement.dataset.space;card.hidden=!show||space!==which;
  card.querySelector('h3').textContent=space==='e'?'Absorption difference':space==='k'?'Weighted χ(k) difference':fitted?'R-space fit residual':'R-space model difference';
 }
 for(const line of [...er,...kr])line.label='Experiment − model';
 renderLegend($('#series-legend'),lines.filter(l=>l.label&&!d?.paths?.some(p=>p.id===l.id)),which,r);
 renderLegend($('#path-legend'),lines.filter(l=>d?.paths?.some(p=>p.id===l.id)),which,r);$('#path-legend').hidden=which==='e';
 renderLegend($('#e-residual-legend'),er,'eResidual',r);renderLegend($('#k-residual-legend'),kr,'kResidual',r);renderLegend($('#r-residual-legend'),res,'residual',r);
 for(const p of [plots.r,plots.residual]){p.boundaryEditable=workMode()==='fit'&&which==='r';p.region=r&&workMode()==='fit'?[r.fitConfig.rmin,r.fitConfig.rmax]:null;}
 const series={e,k,r:rr,residual:res,eResidual:er,kResidual:kr};
 for(const [key,p]of Object.entries(plots)){const context=JSON.stringify([r?.id,r?.dataRevision,r?.modelId,raw,part,weight,r?.fitConfig.window,r?.fitConfig.kmin,r?.fitConfig.kmax,r?.fitConfig.dk,mode,!!model,$('#show-background').checked,r?.hiddenSeries?.[key]??[]]);if(p.axisContext!==context){p.axisContext=context;p.yRange=null;}p.update(series[key].filter(line=>!r?.hiddenSeries?.[key]?.includes(line.id)));}requestAnimationFrame(fitPlotHeights);
}

function fitPlotHeights(){
 const panel=$('.spectra-panel'),spaces=$$('[data-space]').filter(el=>!el.hidden);
 if(!spaces.length||!panel.clientHeight)return;
 const hosts=spaces.map(el=>plots[el.dataset.space].host);
 const bottom=Math.max(...[...panel.children].filter(el=>el.getClientRects().length).map(el=>el.getBoundingClientRect().bottom));
 const available=panel.getBoundingClientRect().bottom-bottom+hosts.reduce((total,el)=>total+el.getBoundingClientRect().height,0)-12;
 const height=Math.max(spaces.length===3?72:155,Math.min(560,Math.floor(available/spaces.length)));
 for(const space of spaces){const p=plots[space.dataset.space];if(p.height!==height){p.height=height;p.host.style.height=height+'px';p.draw();}}
}
window.addEventListener('resize',()=>requestAnimationFrame(fitPlotHeights));$('.fourier-options').addEventListener('toggle',()=>requestAnimationFrame(fitPlotHeights));
function metric(v){return Number.isFinite(v)?Math.abs(v)<.001&&v!==0?v.toExponential(3):v.toPrecision(5):'Not recorded';}
function parameterCodeLabel(code,groups=dataset()?.groups??[]){const [role,scope]=code.split('__');return (roleLabels[role]??role)+(scope==='all'?'':' · Path group '+((groups.findIndex(g=>g.id===scope))+1));}
function renderResults(){const r=record(),f=historyResult??r?.pendingFit??r?.fit??r?.fitHistory?.at(-1);if(!f){$('#results').innerHTML='<div class="empty">Fit results will appear here.</div>';return;}
 const pending=!!r.pendingFit||!r.fit||!!historyResult&&historyResult!==r.fit,compatible=f.dataRevision===undefined||f.dataRevision===r.dataRevision,s=f.statistics??{},notes=fitNotes(f);
 $('#results').innerHTML=(pending?'<div class="fit-banner"><strong>Saved result awaiting application</strong></div>':'')+
 (pending?'<p class="note">You changed the working state or switched spectra after submission. '+(compatible?'Apply this result explicitly to replace the current parameters.':'Processing or structure has changed; this result cannot be applied to this revision.')+'</p><button id="apply-pending" class="primary" '+(!compatible?'disabled':'')+'>Apply saved result</button>':'')+
 '<h3>Fit statistics</h3><div class="metric-grid">'+[['R-factor',s.rfactor]].map(([label,v])=>'<div class="metric"><strong>'+metric(v)+'</strong><span>'+label+'</span></div>').join('')+'</div>'+
 '<h3>Parameter estimates</h3><div class="scroll-table"><table><thead><tr><th>Parameter</th><th>Value</th><th title="Standard error from the local linear approximation.">Standard error</th></tr></thead><tbody>'+(f.parameters??[]).map(p=>'<tr><td>'+escape((roleLabels[p.role]??p.role)+(p.scope==='all'?'':' · Path group '+((f.groups??dataset(r).groups).findIndex(g=>g.id===p.scope)+1)))+(p.vary===false?' · Fixed':'')+(p.at_bound?' · <span>'+boundaryLabel(p)+'</span>':'')+'</td><td>'+metric(p.value)+'</td><td>'+(p.vary===false?'Fixed':Number.isFinite(p.stderr)?metric(p.stderr):'—')+'</td></tr>').join('')+'</tbody></table></div>'+
 (missingStandardErrors(f)?'<p class="note">—: Standard error not reported.</p>':'')+
 fitRangeSummary(f)+'<details class="path-group-results"><summary>Path group values</summary>'+groupInterpretation(f)+'</details>'+
 '<details><summary>Parameter correlation matrix</summary>'+(f.correlation?'<div class="scroll-table"><table class="correlation"><tr><th></th>'+f.covariance_parameters.map(v=>'<th>'+escape(parameterCodeLabel(v,f.groups))+'</th>').join('')+'</tr>'+f.correlation.map((row,i)=>'<tr><th>'+escape(parameterCodeLabel(f.covariance_parameters[i],f.groups))+'</th>'+row.map(v=>'<td style="background:rgba(8,127,140,'+(Math.abs(v)*.2)+')">'+v.toFixed(3)+'</td>').join('')+'</tr>').join('')+'</table></div>':'<p class="note">Correlation matrix not reported.</p>')+'</details>'+
 '<details class="fit-computation-details"><summary>More fit details</summary><p><span>'+escape(algorithmLabels[f.algorithm]??f.algorithm??'Not recorded')+'</span> · <span>'+escape(f.termination??'Not recorded')+'</span></p><p>'+metric(f.elapsed_seconds)+' s · '+escape(f.evaluations??'?')+' evaluations</p><p>χ²: '+metric(s.chi_square)+' · <span>Reduced χ²</span>: '+metric(s.reduced_chi_square)+'</p>'+(notes.length?'<ul class="diagnostics">'+notes.map(v=>'<li>'+escape(v.replace(/(?:amplitude|coordination|de0|dr|sigma2)__[A-Za-z0-9_]+/g,code=>parameterCodeLabel(code,f.groups)))+'</li>').join('')+'</ul>':'')+'<p class="note">Noise: '+escape(f.noise?.source??'Not recorded')+'</p></details><button id="download-report">Download fit report</button>';
 $('#apply-pending')?.addEventListener('click',()=>{applyResult(r,f);r.pendingFit=null;render();});
 $('#download-report').onclick=()=>download(safeName(r.name)+'-fit-report.html',fitReport(r.name,f),'text/html',f.runId);
 if(r.fitHistory?.length){const history=document.createElement('div');history.innerHTML='<h3>Saved fit history</h3><select aria-label="Saved fit history" class="wide"><option value="">Choose a saved result</option>'+r.fitHistory.map((item,i)=>'<option value="'+i+'">Fit '+(i+1)+' · '+escape(item.termination)+' · '+(item.created_at?new Date(item.created_at).toLocaleDateString():'—')+'</option>').join('')+'</select>';$('#results').append(history);history.querySelector('select').onchange=e=>{if(e.target.value!==''){historyResult=r.fitHistory[+e.target.value];if(canPlotFit(r,historyResult)){$('#model-display').value='fitted';r.showDifference=true;lastComputed=null;schedule();}logEvent(r,'history',{index:+e.target.value+1},null,historyResult.runId);renderResults();renderPlots();}};if(historyResult)history.querySelector('select').value=String(r.fitHistory.indexOf(historyResult));}
}
function safeName(name){return name.replace(/[^\p{L}\p{N}_.-]/gu,'_').slice(0,100);}
function applyResult(r,f){historyResult=null;remember(r);r.state=clone(f.state);r.fit=f;r.fitOutcome={status:f.status,termination:f.termination};r.fitConfig={...r.fitConfig,...f.config};if(f.config?.fit_groups&&!dataset(r)?.ensemble)r.fitConfig.group_selection='manual';r.fitMode=r.fitConfig.calibrated_s02?'coordination':'effective';if(f.parameters?.length){r._fitScopeKey=null;r.specs=clone(f.parameters);for(const role of ['amplitude','dr','sigma2'])r.links[role]=f.parameters.some(p=>p.role===role&&p.scope==='all');}r.revision++;rebuildSpecs(r);}
async function waitJob(job,onStatus){
 const delay=ms=>new Promise(resolve=>setTimeout(resolve,ms));
 async function get(suffix=''){
  for(;;){
   try{return await api('/api/v1/jobs/'+job.id+suffix,undefined,{connection:job.connection,timeout:12000});}
   catch(err){
    if(err.httpStatus&&err.httpStatus<500)throw err;
    if(record()?.job?.id===job.id)$('#connection').textContent='Reconnecting';
    await delay(1200);
   }
  }
 }
 for(;;){
  const status=await get();onStatus?.(status);
  if(serviceVersion)$('#connection').textContent='Service ready · '+serviceVersion;
  if(['succeeded','partial','cancelled','failed','interrupted'].includes(status.status)){
   if(status.status==='failed'||status.has_result===false)throw Error(status.message??status.status);
   try{return await get('/result');}catch(err){throw Error(status.message??err.message);}
  }
  await delay(650);
 }
}
async function startFit(){const r=record();if(!r?.state||r.job||r.submitting)return;if(r.fitMode!=='effective'&&!r.fitConfig.calibrated_s02&&dataset(r).groups.some(g=>g.type==='SS'&&r.state.groups[g.id].enabled)){showTab('explore');$('#s02').focus();throw Error('Set fixed S₀² to fit coordination numbers, or explicitly choose amplitude-multiplier fitting.');}clearError();rebuildSpecs(r);if(!r.fitConfig.fit_groups?.length){showTab('fit');throw Error('Select at least one path group for parameter fitting.');}r.fitOutcome=null;r.cancelRequested=false;useCurrent();const submitted=capture(r),rev=r.revision,datarev=r.dataRevision,navrev=navigationRevision,conn=clone(connection),snapshot=clone(dataset(r)),submittedProcessed=r.processed,submittedModel=r.modelId;r.submitting=true;r.submittingKind="fit";render();
 try{const registration=await api('/api/v1/datasets',{dataset:snapshot},{connection:conn});const request={dataset_id:registration.id,spectrum_id:snapshot.metadata.spectrum_id,model_id:snapshot.metadata.model_id,state:submitted.state,parameters:submitted.specs,config:submitted.fitConfig,revision:rev};
 const job=await api('/api/v1/fits',request,{connection:conn});r.job={...job,kind:'fit',revision:rev,dataRevision:datarev,connection:conn};r.fitInputs??={};r.fitInputs[registration.id]??={processed:submittedProcessed,modelId:submittedModel};
 r.resumeInput={key:registration.id,started:Date.now()};logEvent(r,'fit',{dataset:registration.id,settings:submitted.fitConfig,sharing:submitted.links,parameters:submitted.specs,paths:snapshot.paths.filter(p=>submitted.state.groups[p.group]?.enabled).map(p=>p.id)},'queued',job.id);r.snapshots.push({name:'Before fit · '+new Date().toLocaleTimeString(),state:submitted.state,show:false});if(activeId===r.id)showTab('fit');render();
 const result=await waitJob(r.job,status=>{const prev=r.job.status?.status;r.job.status=status;if(status.status==='running'&&prev!=='running')logEvent(r,'fit',{},'running',r.job.id);if(activeId===r.id)renderFitStatus($('#fit-status'),r);if(status.state)r.job.bestState=status.state;if(activeId===r.id){schedule();}});
 logEvent(r,'fit',{reason:result.termination,parameters:result.parameters,rfactor:result.statistics?.rfactor},result.status,r.job.id,r.resumeInput.started);result.runId=r.job.id;result.created_at??=new Date().toISOString();result.inputKey=registration.id;r.fitInputs??={};r.fitInputs[registration.id]??={processed:submittedProcessed,modelId:submittedModel};result.dataRevision=datarev;r.fitOutcome={status:result.status,termination:result.termination};r.fitHistory.push(result);if(r.revision===rev&&r.dataRevision===datarev&&workMode()==='fit'&&activeId===r.id&&navigationRevision===navrev){applyResult(r,result);if(workMode()==='fit'){$('#model-display').value='fitted';r.showDifference=true;showTab('results');}}else{r.pendingFit=result;toast('Fit saved for '+r.name+'. Apply it from Results when ready.');}
 }catch(e){const status=r.job?.status?.status??'failed';logEvent(r,'fit',{reason:e.message},status,r.job?.id,r.resumeInput?.started);r.fitOutcome={status};if(r.fitOutcome.status!=='cancelled')throw e;}finally{if(r.job)r.lastJob=clone(r.job);r.job=null;r.submitting=false;delete r.submittingKind;delete r.resumeInput;r.cancelRequested=false;render();persist();}
}
async function loadExample(){clearError();const d=await api('/api/v1/example');const r=newRecord('Cu foil · 10 K',{energy:d.experiment.energy,mu:d.experiment.mu??d.experiment.norm,mask:d.experiment.energy.map(()=>true)},{kind:'Prepared reference experiment'});r.processing={element:'Cu',edge:'K',settings:clone(d.provenance.preprocessing)};r.processed={...d,paths:[],groups:[]};r.fitConfig={...configDefaults,kmin:d.provenance.preprocessing.ft_kmin??2.5,kmax:d.provenance.preprocessing.ft_kmax??13};records.push(r);activeId=r.id;attachModel(r,d,{kind:'Bundled FEFF reference'});render();}
function project(session=false){return {schema_version:1,version:serviceVersion,created_at:new Date().toISOString(),active_id:activeId,models,spectra:records.map(r=>{const saved=clone(r);if(session&&saved.job)saved.resumeJob={id:saved.job.id,kind:saved.job.kind,revision:saved.job.revision,dataRevision:saved.job.dataRevision};saved.job=null;saved.submitting=false;delete saved.submittingKind;delete saved.lastJob;if(!session){delete saved.resumeJob;delete saved.resumeInput;}return saved;})};}
function restoreProject(value){if(records.some(r=>r.job||r.submitting))throw Error('Wait for current tasks or stop them before opening another project.');useCurrent();models=value.models??{};records=value.spectra.map(item=>({...newRecord(item.name,item.raw),...item,fitConfig:{...configDefaults,...item.fitConfig},job:null,submitting:false}));activeId=records.some(r=>r.id===value.active_id)?value.active_id:records[0].id;showTab(workMode()==='fit'?'fit':'explore');navigationRevision++;lastComputed=null;lastDatasetKey=null;render();}
function on(id,fn){$('#'+id).addEventListener('click',async()=>{try{await fn();}catch(e){error(e);}});}
$$('[data-tab]').forEach(b=>b.onclick=()=>showTab(b.dataset.tab));
$('#scope').onchange=()=>{renderParameters();if($('#scope').value!=='all')focusParameterGroup($('#scope').value);};
for(const id of ['energy-mode','r-mode','residual-mode'])$('#'+id).onchange=renderPlots;
$('#show-initial').onchange=renderPlots;$('#show-background').onchange=renderPlots;
function setSpectrumView(view){
 const chosen=view==='energy'?'e':['e','k','r'].includes(view)?view:'all';
 if(record())record().spectrumView=chosen;
 $('.spectra-panel').dataset.spaceView=chosen;
 $$('[data-view]').forEach(b=>{b.classList.toggle('active',b.dataset.view===chosen);b.setAttribute('aria-pressed',String(b.dataset.view===chosen));});
 $$('[data-space]').forEach(p=>p.hidden=chosen!=='all'&&p.dataset.space!==chosen);
 renderPlots();
}
$('#show-difference').onchange=e=>{if(record())record().showDifference=e.target.checked;renderPlots();};
for(const heading of $$('[data-space] .chart-heading h2')){
 const button=document.createElement('button');button.type='button';button.className='space-heading';
 heading.replaceWith(button);button.append(heading);button.onclick=()=>setSpectrumView(button.closest('[data-space]').dataset.space);
}
$$('[data-view]').forEach(button=>button.onclick=()=>setSpectrumView(button.dataset.view));
for(const key of Object.keys(configDefaults)){const el=$('#fit-'+key);if(el)el.onchange=()=>{const r=record();if(!r)return;const value=['algorithm','window'].includes(key)?el.value:Number(el.value);if(!['algorithm','window'].includes(key)&&!Number.isFinite(value)){renderControls();return;}if(r.fitConfig[key]===value)return;const cfg={...r.fitConfig,[key]:value};if(!['algorithm','window'].includes(key)&&(!(cfg.kmin>=0&&cfg.kmax>cfg.kmin&&cfg.rmin>=0&&cfg.rmax>cfg.rmin&&cfg.rmax<=8&&cfg.dk>=.1&&cfg.dk<=4)||cfg.budget_seconds<0)){error(Error('Use ordered, nonnegative k and R intervals; R ≤ 8 Å and 0.1 ≤ dk ≤ 4.'));renderControls();return;}if(['kmin','kmax','dk','window','kweight'].includes(key)){const check=checkFourierConfig(dataset(r),displayState(r),cfg);if(!check.ok){renderControls();showFourierFeedback(check,cfg);return;}}$('#fourier-feedback').hidden=true;remember(r);useCurrent();r.fitConfig=cfg;logEvent(r,'settings',{parameter:key,value});changed(r);renderControls();if(key==='algorithm')$('#strategy-shortcut').textContent=algorithmShortLabels[value];};}
on('example',showExamples);on('run-fit',startFit);on('strategy-shortcut',()=>{$('#fit-search-options').open=true;showTab('fit');setMobileView('parameters');});
on('cancel-fit',async()=>{const r=record();if(r?.job){const kind=r.job.kind;r.cancelRequested=true;logEvent(r,kind,{},'stop_requested',r.job.id);render();try{await api('/api/v1/jobs/'+r.job.id+'/cancel',{},{connection:r.job.connection});toast(kind==='fit'?'Stop requested. The current best result will be retained.':'Stop requested. Waiting for the calculation to stop.');}catch(e){r.cancelRequested=false;render();throw e;}}});
on('fit-log',showJournal);
on('undo',()=>{const r=record();if(r.undo.length){r.redo.push(capture(r));Object.assign(r,r.undo.pop());changed(r);render();}});
on('redo',()=>{const r=record();if(r.redo.length){r.undo.push(capture(r));Object.assign(r,r.redo.pop());changed(r);render();}});
on('restore-fit',()=>{const r=record();if(r.fit){applyResult(r,r.fit);render();}});
on('snapshot',()=>{const r=record();r.snapshots.push({name:'Comparison '+(r.snapshots.length+1),state:clone(r.state),show:false});renderSnapshots();renderControls();toast('Parameter set saved. Choose it under Model curve to compare.');});
on('reset-zoom',()=>Object.values(plots).forEach(p=>p.reset()));
$('#fit-quantity').onchange=e=>{const r=record();if(!r?.state)return;remember(r);r.fitMode=e.target.value;useCurrent();logEvent(r,'settings',{amplitude_mode:r.fitMode});if(r.fitMode==='effective'){r.fitConfig.calibrated_s02=null;r.state.calibrated_s02=null;r.state.amplitude_mode='effective';r.links.amplitude=false;}else if(!r.fitConfig.calibrated_s02){r.fitConfig.calibrated_s02=.9;r.fitConfig.s02_basis='assumed';r.state.calibrated_s02=.9;r.state.amplitude_mode='calibrated';}changed(r);renderControls();};
on('apply-s02',()=>{const r=record();if(!r?.state)return;const input=$('#s02').value,value=input===''?null:Number(input);if(value!==null&&(!Number.isFinite(value)||value<.1||value>1.5))throw Error('Fixed S₀² must lie between 0.1 and 1.5.');const previous=r.fitConfig.calibrated_s02,ratio=previous&&value?value/previous:1;if(Object.values(r.state.groups).some(g=>g.amplitude*ratio>4))throw Error('The selected S₀² would exceed the supported amplitude bounds.');remember(r);for(const g of Object.values(r.state.groups))g.amplitude*=ratio;r.fitMode='coordination';r.fitConfig.calibrated_s02=value;r.fitConfig.s02_basis=$('#s02-basis').value;r.state.calibrated_s02=value;r.state.amplitude_mode=value===null?'effective':'calibrated';if(value!==null)r.links.amplitude=false;logEvent(r,'settings',{calibrated_s02:value,previous,s02_basis:r.fitConfig.s02_basis});useCurrent();changed(r);renderControls();toast(previous&&value?'Fixed S₀² updated. N stays fixed; model amplitudes have been recalculated.':'Fixed S₀² updated. Current curves are preserved; coordination numbers are recalculated.');});
on('save-project',async()=>{download('EXAFS-Live.exafslive',await api('/api/v1/projects',project(),{blob:true}));toast('Project saved with raw data, settings, paths and fit results.');});
on('open-project',()=>$('#project-file').click());
$('#project-file').onchange=async e=>{try{const f=e.target.files[0];if(f){restoreProject(await api('/api/v1/projects/import',await f.arrayBuffer(),{binary:true}));logEvent(record(),'open',{file:f.name});toast('Project reopened.');}}catch(err){error(err);}finally{e.target.value='';}};
async function resumeTasks(){
 for(const r of records){
  const job=r.resumeJob;if(!job)continue;delete r.resumeJob;r.job={...job,connection:clone(connection)};
  const ctx=r.resumeInput??{};render();
  try{
   const result=await waitJob(r.job,s=>{r.job.status=s;if(activeId===r.id)renderTag();});
   if(job.kind==='fit'){
    result.runId=job.id;result.inputKey=ctx.key;result.dataRevision=job.dataRevision;
    if(!r.fitHistory.some(f=>f.runId===job.id)){r.fitHistory.push(result);r.pendingFit=result;r.fitOutcome={status:result.status,termination:result.termination};}
   }else if(job.kind==='model'&&ctx.payload)attachModel(r,result,ctx.payload);
   else if(job.kind==='preprocess'&&ctx.payload)cRecoverProcessing(r,result,ctx);
   logEvent(r,job.kind,{reason:result.termination,rfactor:result.statistics?.rfactor},r.job.status.status,job.id,ctx.started);
  }catch(e){const status=r.job.status?.status??'unavailable';if(job.kind==='fit')r.fitOutcome={status};logEvent(r,job.kind,{reason:e.message},status,job.id,ctx.started);}
  finally{r.lastJob=clone(r.job);r.job=null;delete r.resumeInput;render();persist();}
 }
}
function cRecoverProcessing(r,result,ctx){
 const p=ctx.payload;r.raw=p.spectrum;r.processed=result;r.processing={element:p.element,edge:p.edge,settings:result.provenance.preprocessing};
 const cfg=r.processing.settings;Object.assign(r.fitConfig,{kmin:cfg.ft_kmin,kmax:cfg.ft_kmax,dk:cfg.dk});
 if(models[r.modelId]?.result.metadata.absorber!==p.element||models[r.modelId]?.result.metadata.edge!==p.edge){r.modelId=null;r.state=null;r.baseline=null;r.specs=[];r.snapshots=[];}
 r.excludedRanges=ctx.exclude??r.excludedRanges;r.fit=null;r.pendingFit=null;r.fitOutcome=null;r.undo=[];r.redo=[];r.dataRevision++;r.revision++;
}
let dialogCleanup=()=>{};
function dialog(title,html,actions,cleanup=()=>{}){dialogCleanup();$('#dialog').removeAttribute('data-kind');dialogCleanup=cleanup;$('#dialog-title').textContent=title;$('#dialog-body').innerHTML=html;$('#dialog-error').hidden=true;$('#dialog-actions').replaceChildren();for(const action of actions){const button=document.createElement('button');button.textContent=action.label;button.className=action.primary?'primary':'';button.id=action.id??'';button.onclick=async()=>{button.disabled=true;$('#dialog-error').hidden=true;try{await action.run();}catch(e){$('#dialog-error').textContent=e.message;$('#dialog-error').hidden=false;}finally{button.disabled=false;}};$('#dialog-actions').append(button);}if(!$('#dialog').open)$('#dialog').showModal();}
$('#dialog-close').onclick=()=>$('#dialog').close();$('#dialog').onclose=()=>{dialogCleanup();dialogCleanup=()=>{};};
installDialogs({$,exportDataset:()=>dataset(plotRecord(record())),reportResult:()=>historyResult??record()?.pendingFit??record()?.fit,logEvent,persist,clone,escape,api,connect,connection:()=>connection,record,records:()=>records,models:()=>models,dataset,newRecord,add:r=>{records.push(r);activeId=r.id;importEvent(r);render();},attachModel,render,toast,error,clearError,dialog,close:()=>$('#dialog').close(),waitJob,configDefaults,project,restoreProject,plots,computed:()=>workerBusy||workerQueued||lastComputed?.revision!==record()?.revision||lastComputed?.recordId!==record()?.id||lastComputed?.displayMode!==$('#model-display').value?null:lastComputed,safeName,download,csv,parseTable,mapSpectrum,mergeSpectra});
function pathSelection(r,d){
 if(!r||!d?.paths?.length)return [];
 if(!r.view)r.view={};
 if(!Array.isArray(r.view.selectedPaths))r.view.selectedPaths=[d.paths[0]?.id].filter(Boolean);
 r.view.selectedPaths=r.view.selectedPaths.filter(id=>d.paths.some(p=>p.id===id));
 return r.view.selectedPaths;
}
const cellRequests=new Set();
function hydrateCell(r,d){const model=models[r?.modelId],env=d?.local_environment,source=model?.source;if(!env||env.cell!==undefined||!source?.structure_text||cellRequests.has(r.modelId))return;cellRequests.add(r.modelId);api('/api/v1/inspect',source).then(info=>{env.cell=info.periodic?info.cell:null;env.cell_origin=(info.sites.find(s=>s.index===(source.absorber_index??1))??info.sites[0]).xyz.map(v=>-v);if(record()?.modelId===r.modelId){structureKey=null;updateStructure();}}).catch(()=>{});}
function updateStructure(){
 const r=record(),d=dataset(),key=r?.id+':'+r?.modelId+':'+r?.dataRevision;
 if(key!==structureKey){structureKey=key;pathAudits.clear();for(const p of d?.paths??[])pathAudits.set(p.id,pathAudit(p,d));structureView.atomClasses=null;structureView.setData(d);if(structureView.options.labelScheme==='site')queueMicrotask(loadAtomClasses);}
 hydrateCell(r,d);const env=d?.local_environment,limit=env?.radius??d?.metadata?.cluster_radius??12;$('#structure-cutoff').max=limit;$('#structure-cutoff').disabled=!env;$('#structure-cell').disabled=!env?.cell;$('#structure-cell').closest('label').title=env?.cell?'Unit-cell edges of the imported periodic structure.':'No periodic unit cell is available for this structure.';if(structureView.options.cutoff>limit){structureView.configure({cutoff:limit});$('#structure-cutoff').value=limit;}const selected=pathSelection(r,d);structureView.options.focusId=r?.view?.focusPath??selected[0];structureView.options.focusGroup=r?.view?.focusGroup??null;const scale=structureView.update(r?.state,selected);
 const count=structureView.host.dataset.atomCount??0,total=structureView.host.dataset.totalAtoms??0;
 $('#structure-caption').textContent=d?.paths.length?count+' / '+total+' atoms · '+(scale.uniform?'strain '+((scale.scale-1)*100).toFixed(2)+'%':'reference geometry'):'Drag to rotate · scroll to zoom';
 renderPathDetail();
}
function renderPathDetail(){
 const r=record(),d=dataset(),ids=pathSelection(r,d),id=ids.includes(r?.view?.focusPath)?r.view.focusPath:ids[0],p=d?.paths.find(p=>p.id===id),a=pathAudits.get(id);$('#focus-structure').disabled=!a?.valid;
 if(!p){$('#path-detail').innerHTML='<p class="note">Select a path to inspect its geometry and spectrum.</p>';return;}
 const g=r.state.groups[p.group];$('#path-detail').innerHTML='<div class="path-facts"><b>Path '+(d.paths.indexOf(p)+1)+'</b><span title="Current effective half-path length R = Reff + ΔR; Reff is the fixed FEFF reference value."><span>Half-path length</span> R = '+(p.reff+g.dr).toFixed(3)+' Å</span><span title="Twice the effective half-path length, including ΔR."><span>Total path length</span> 2R = '+(2*(p.reff+g.dr)).toFixed(3)+' Å</span><span title="Number of equivalent scattering paths represented by this FEFF path.">Degeneracy '+Number(p.degen.toPrecision(4))+'</span></div><button id="inspect-factors" class="small">Scattering amplitude & phase</button>';
 $('#inspect-factors').onclick=()=>{const factors=scatteringFactors(p,d.k);let amp,phase;dialog('Scattering amplitude & phase',pathFactorHelp,[{label:'Export path factors',run:()=>download(p.id+'-factors.csv',csv(['k_inv_A','F_eff_A','delta_rad'],factors.k.map((k,i)=>[k,factors.amplitude[i],factors.phase[i]])),'text/csv')}],()=>{amp?.resizeObserver.disconnect();phase?.resizeObserver.disconnect();});amp=new Plot($('#factor-amp'),{label:'Effective scattering amplitude F_eff(k) (Å)',xlabel:'k (Å⁻¹)'});phase=new Plot($('#factor-phase'),{label:'FEFF phase shift δ(k) (rad)',xlabel:'k (Å⁻¹)'});amp.update([{x:factors.k,y:factors.amplitude,color:pathColor(d.paths.indexOf(p))}]);phase.update([{x:factors.k,y:factors.phase,color:pathColor(d.paths.indexOf(p))}]);$('#dialog-body').scrollTop=0;$('#dialog').scrollTop=0;};
}
installPathRmsHelp();
function updatePathRmsHeader(r){const weight=r?.fitConfig.kweight??2;$('#path-rms-weight').textContent=['χ · dimensionless','kχ · Å⁻¹','k²χ · Å⁻²','k³χ · Å⁻³'][weight];$('#path-rms-heading').tabIndex=0;}
function renderPaths(){
 const r=record(),d=dataset(),selected=pathSelection(r,d),query=$('#path-filter').value.trim().toLowerCase();
 updatePathRmsHeader(r);
 $('#path-count').textContent=d?.paths.length?'('+selected.length+' / '+d.paths.length+')':'';
 $('#select-all-paths').disabled=!d?.paths.length;$('#select-visible-paths').disabled=!d?.paths.length;$('#clear-paths').disabled=!selected.length;$('#export-paths').disabled=!selected.length;
 $('#path-list').innerHTML=(d?.paths??[]).filter(p=>(p.id+' '+(p.nleg===2?'SS':'MS')+' '+pathGeometry(p).map(a=>a.element).join(' ')).toLowerCase().includes(query)).map(p=>{const a=pathAudits.get(p.id),geo=a?.route??[],selectedPath=selected.includes(p.id),color=pathColor(d.paths.indexOf(p)),enabled=r.state?.groups[p.group]?.enabled;return '<div class="path-row '+(selectedPath?'selected':'')+'" data-path-row="'+p.id+'" style="--path-color:'+color+'"><input type="checkbox" aria-label="Show '+p.id+'" data-path="'+p.id+'" '+(selectedPath?'checked':'')+'><div><button class="path-name" data-focus-path="'+p.id+'" title="Show only this path in the plots and structure"><i></i>'+(d.paths.indexOf(p)+1)+'<span title="'+(p.nleg===2?'Single scattering':'Multiple scattering')+'">'+(p.nleg===2?'SS':'MS')+'</span></button><small>'+escape(geo.length?geo.map(a=>a.element).join(' → '):'Geometry unavailable')+' · <span title="FEFF reference half-path length">R<sub>eff</sub></span> = '+p.reff.toFixed(3)+' Å'+(enabled?'':' · excluded')+(!a?.valid?' · check geometry':'')+'</small></div><span class="path-rms" data-rms="'+p.id+'" tabindex="0">—</span></div>';}).join('')||'<div class="empty">No matching scattering paths.</div>';
 $$('[data-path]').forEach(el=>el.onchange=()=>{delete r.view.focusGroup;delete r.view.beforeGroup;syncGroupHighlight();const ids=new Set(pathSelection(r,d));if(el.checked){ids.add(el.dataset.path);r.view.focusPath=el.dataset.path;}else ids.delete(el.dataset.path);r.view.selectedPaths=[...ids];selectionChanged();});
 $$('button[data-focus-path]').forEach(el=>el.onclick=()=>{r.view.selectedPaths=[el.dataset.focusPath];r.view.focusPath=el.dataset.focusPath;delete r.view.focusGroup;delete r.view.beforeGroup;syncGroupHighlight();selectionChanged();});

 if(lastComputed&&r&&lastComputed.recordId===r.id&&lastComputed.revision===r.revision)updatePathMetrics(lastComputed.pathMetrics??[],d,r);
}

function syncGroupHighlight(){const id=record()?.view?.focusGroup;$$('[data-parameter-group]').forEach(el=>el.classList.toggle('focused',el.dataset.parameterGroup===id));$$('button[data-focus-group]').forEach(el=>{const active=el.dataset.focusGroup===id;el.setAttribute('aria-pressed',String(active));el.querySelector('small').textContent=active?'Exit structure view':'Show in structure';});}
function exitParameterGroup(restore=true){const r=record();if(!r?.view)return;const previous=r.view.beforeGroup;if(restore&&previous)Object.assign(r.view,previous);delete r.view.focusGroup;delete r.view.beforeGroup;syncGroupHighlight();selectionChanged();}

function focusParameterGroup(id,toggle=false){
 const r=record(),d=dataset();if(!r||!d)return;const paths=d.paths.filter(p=>p.group===id);if(!paths.length)return;
 pathSelection(r,d);if(toggle&&r.view.focusGroup===id){exitParameterGroup();return;}const ids=paths.map(p=>p.id);if(r.view.focusGroup===id&&JSON.stringify(r.view.selectedPaths)===JSON.stringify(ids))return;
 if(!r.view.focusGroup)r.view.beforeGroup={selectedPaths:[...r.view.selectedPaths],focusPath:r.view.focusPath};
 r.view.focusGroup=id;r.view.selectedPaths=ids;r.view.focusPath=ids[0];syncGroupHighlight();selectionChanged();
}
function selectionChanged(){updateStructure();renderPaths();schedule();}
function updatePathMetrics(metrics,d,r){if(!d||!r)return;updatePathRmsHeader(r);const byId=new Map(metrics.map(m=>[m.id,m]));for(const el of $$('[data-rms]')){const m=byId.get(el.dataset.rms);el.textContent=Number.isFinite(m?.rms)?Number(m.rms.toPrecision(4)).toString():'—';el.removeAttribute('title');}}

$('#path-filter').oninput=renderPaths;
on('select-all-paths',()=>{const r=record(),d=dataset();if(!r||!d)return;pathSelection(r,d);delete r.view.focusGroup;delete r.view.beforeGroup;syncGroupHighlight();r.view.selectedPaths=d.paths.map(p=>p.id);selectionChanged();});
on('select-visible-paths',()=>{const r=record(),d=dataset();if(!r||!d)return;delete r.view.focusGroup;delete r.view.beforeGroup;syncGroupHighlight();const ids=new Set(pathSelection(r,d));$$('[data-path]').forEach(el=>ids.add(el.dataset.path));r.view.selectedPaths=[...ids];selectionChanged();});
on('edit-structure',()=>$('#structure').click());
$('#chart-tool').onchange=e=>Object.values(plots).forEach(p=>p.setMode(e.target.value));
on('help',()=>dialog('Working with EXAFS Live','<p><a href="./path-review.html" target="_blank" rel="noopener">Path browsing and fitting controls</a> · <a href="./revision-0.14.6'+($('#language').value==='zh'?'-zh':'')+'.html" target="_blank" rel="noopener">What is new in 0.14.6</a> · <a href="./science.html" target="_blank" rel="noopener">Scientific terminology and sources</a> · <a href="./optimizer-review.html" target="_blank" rel="noopener">Optimizer comparison and benchmarks</a></p><div class="help-grid"><section><h3>Import and process</h3><p>Import spectra opens raw absorption immediately. Automatic preprocessing adds k and R. Check element, edge and detector columns.</p></section><section><h3>Explore paths</h3><p>All shows every path; Clear hides path curves. Choose model groups opens the calculation settings. Path signal RMS remains visible.</p></section><section><h3>Control the charts</h3><p>Read values shows the cursor coordinate and nearest curve value. Box zoom selects an x interval; Pan moves a zoomed view. Double-click or ↺ restores the axes.</p></section><section><h3>Edit a structure</h3><p>Structure & FEFF → Edit atomic structure. Select an atom, edit coordinates, apply, then calculate FEFF. Changes remain a draft until a new model succeeds.</p></section><section><h3>Fit and save</h3><p>Select the parameters to fit and their bounds, then start fitting. Save the project to keep spectra, models and results.</p></section></div>',[]));
on('clear-paths',()=>{const r=record();if(r){delete r.view.focusGroup;delete r.view.beforeGroup;syncGroupHighlight();r.view.selectedPaths=[];selectionChanged();}});

function focusPathView(){ $('#structure-direction').value='path';updateStructure();structureView.reset(true); }
on('focus-structure',focusPathView);
installStructureControls(structureView,updateStructure);
structureView.onExitGroup=()=>exitParameterGroup();


$$('[data-mobile]').forEach(button=>button.onclick=()=>setMobileView(button.dataset.mobile));
on('export-paths',()=>{const r=record(),d=dataset(),ids=pathSelection(r,d),curves=lastComputed?.pathContributions??[];if(!d||!ids.length)return;if(workerBusy||workerQueued||ids.some(id=>!curves.some(c=>c.id===id)))throw Error('Wait for the current path calculation.');download(safeName(r.name)+'-paths.csv',csv(['k_inv_A','total_chi',...ids.map(id=>id+'_chi')],d.k.map((k,i)=>[k,lastComputed[$('#model-display').value==='comparison'?'candidate':$('#model-display').value]?.chi[i],...ids.map(id=>curves.find(c=>c.id===id).chi[i])])),'text/csv');});

async function openCatalogExample(item){
 clearError();
 const response=await fetch(item.file);if(!response.ok)throw Error('Example data could not be loaded.');
 if(item.type==='project'){
  const value=await api('/api/v1/projects/import',await response.arrayBuffer(),{binary:true});
  if(records.length+value.spectra.length>100)throw Error('A project can contain at most 100 spectra.');
  models={...models,...value.models};
  for(const item of value.spectra){item.fitConfig={...configDefaults,...item.fitConfig,budget_seconds:0,max_evaluations:2048,algorithm:configDefaults.algorithm};if(!item.fit&&!item.fitConfig.calibrated_s02){item.fitConfig.calibrated_s02=.9;item.fitConfig.s02_basis='assumed';item.fitMode='coordination';item.specs=[];if(item.state){item.state.calibrated_s02=.9;item.state.amplitude_mode='calibrated';}}}
  for(const original of value.spectra){const r={...newRecord(original.name,original.raw),...original,id:recordId(),job:null,submitting:false,spectrumView:'all'};records.push(r);activeId=r.id;}
 }else{
  if(records.length>=100)throw Error('A project can contain at most 100 spectra.');
  const bundle=await response.json(),r=newRecord(bundle.name,bundle.raw,bundle.source),d=bundle.processed;
  r.processed=d;r.processing={element:d.metadata.absorber,edge:d.metadata.edge,settings:clone(d.provenance.preprocessing)};
  r.fitConfig={...configDefaults,kmin:d.provenance.preprocessing.ft_kmin,kmax:d.provenance.preprocessing.ft_kmax,dk:d.provenance.preprocessing.dk};
  r.spectrumView='all';records.push(r);activeId=r.id;attachModel(r,bundle.model,bundle.modelSource);
 }
 navigationRevision++;useCurrent();logEvent(record(),'example',{file:item.file});lastComputed=null;lastDatasetKey=null;for(const p of Object.values(plots))p.reset();
 render();setMobileView('analysis');toast('Loaded '+item.name+'.');
}
async function showExamples(){
 const response=await fetch('./example-catalog.json');if(!response.ok)throw Error('Example catalog could not be loaded.');const catalog=await response.json();
 dialog('Experimental examples','<p class="note">Add an example to this project. Each contains measured absorption, processing settings, an initial structure and FEFF paths.</p><div class="example-list">'+catalog.map(item=>'<article class="example-item"><div><h3>'+escape(item.name)+'</h3><p>'+escape(item.description)+'</p><div class="example-links">'+item.links.map(([label,url])=>'<a href="'+escape(url)+'" '+(url.toLowerCase().endsWith('.zip')?'download':'target="_blank" rel="noopener"')+'>'+escape(label)+'</a>').join('')+'</div></div><button class="primary" data-open-example="'+item.id+'">Open</button></article>').join('')+'</div><p class="note">Use Import spectra for your measurements, then Structure &amp; FEFF for their CIF or XYZ model.</p>',[]);
 $$('[data-open-example]').forEach(button=>button.onclick=async()=>{button.disabled=true;try{await openCatalogExample(catalog.find(x=>x.id===button.dataset.openExample));$('#dialog').close();}catch(e){$('#dialog-error').textContent=e.message;$('#dialog-error').hidden=false;}finally{button.disabled=false;}});
}
function setMobileView(view){document.body.dataset.mobileView=view;$$('[data-mobile]').forEach(b=>b.classList.toggle('active',b.dataset.mobile===view));}

async function boot(){try{const response=await fetch('/api/local-config',{signal:AbortSignal.timeout(8000)});if(!response.ok)throw Error('Connect to the compute service.');const local=await response.json();await connect({url:location.origin,token:local.token,workspaceId:local.workspace_id});}catch{$('#connection').textContent='Disconnected';$('#offline').hidden=false;}render();const demo=new URLSearchParams(location.search).get('demo');
 if(connection.workspaceId&&performance.getEntriesByType('navigation')[0]?.type==='reload'){
  try{const saved=await readSession(sessionKey());if(saved?.spectra?.length){restoreProject(saved);resumeTasks().catch(error);return;}}catch(e){error(e);}
 }if(['start','fitted'].includes(demo)){try{const response=await fetch('./demo/cu-'+demo+'.exafslive');if(!response.ok)throw Error('Demo project not found');const value=await api('/api/v1/projects/import',await response.arrayBuffer(),{binary:true});for(const item of value.spectra){item.fitConfig={...configDefaults,...item.fitConfig,budget_seconds:0,max_evaluations:2048,algorithm:configDefaults.algorithm};if(!item.fit&&!item.fitConfig.calibrated_s02){item.fitConfig.calibrated_s02=.9;item.fitConfig.s02_basis='assumed';item.fitMode='coordination';item.specs=[];if(item.state){item.state.calibrated_s02=.9;item.state.amplitude_mode='calibrated';}}}restoreProject(value);logEvent(record(),'example',{file:'cu-'+demo+'.exafslive'});toast('Cu demonstration loaded.');}catch(e){error(e);}}else if(['feo','pt','ni'].includes(demo)){try{const catalog=await(await fetch('./example-catalog.json')).json();await openCatalogExample(catalog.find(x=>x.id===demo));}catch(e){error(e);}}else if(demo==='examples'){try{await showExamples();}catch(e){error(e);}}}
export const ready=boot();




function displayState(r=record()){const mode=$('#model-display').value;return mode==='fitted'?chosenFit(r)?.state:mode==='comparison'?r?.snapshots.find(s=>s.show)?.state:r?.state;}
function updateFourierControls(){const r=record();$('#fit-max_evaluations').disabled=r?.fitConfig.algorithm==='local';const data=dataset(r),c=r?fourierCoverage(data,displayState(r),r.fitConfig):null;$('#reset-fourier').disabled=!data;if(!c){$('#fourier-coverage').textContent='';return;}$('#fit-kmax').max=c.maximum;$('#fourier-coverage').innerHTML='<span>Measured k ends at</span> '+c.measured.toFixed(2)+' Å⁻¹ · <span>Maximum k with this window</span> '+c.maximum.toFixed(2)+' Å⁻¹';}
function showFourierFeedback(check,cfg){const box=$('#fourier-feedback');box.hidden=false;box.innerHTML='<span>Setting not applied. Previous curves are retained.</span> <span>'+(check.kind==='measured'?'The window extends beyond the measured k range.':'The window extends beyond the model range after ΔE₀.')+'</span> <span>Maximum k with this window</span>: '+check.maximum.toFixed(2)+' Å⁻¹.';}
on('reset-fourier',()=>{const r=record(),d=dataset(r);if(!r||!d)return;const cfg={...r.fitConfig,...initialFourierConfig(d,configDefaults)},check=checkFourierConfig(d,displayState(r),cfg);if(!check.ok){showFourierFeedback(check,cfg);return;}remember(r);r.fitConfig=cfg;useCurrent();logEvent(r,'settings',{settings:initialFourierConfig(d,configDefaults)});$('#fourier-feedback').hidden=true;changed(r);renderControls();toast('Initial Fourier-transform settings restored.');});
on('show-model-groups',()=>{switchMode('forward');setMobileView('parameters');$('#model-group-settings').open=true;$('#model-group-settings').scrollIntoView({block:'nearest'});});
on('show-saved-parameters',()=>{showTab('explore');setMobileView('parameters');$('#saved-parameter-sets').open=true;$('#saved-parameter-sets').scrollIntoView({block:'nearest'});});
for(const key of ['eResidual','kResidual','residual']){const p=plots[key];p.resizable=true;p.host.classList.add('resizable-plot');p.host.style.height='185px';p.host.title='Drag the lower-right corner to change plot height.';const button=document.createElement('button');button.className='small residual-size';button.textContent='Increase plot height';button.onclick=()=>{p.host.style.height=Math.min(500,p.host.clientHeight+60)+'px';requestAnimationFrame(fitPlotHeights);};p.host.before(button);}
const atomClassCache=new Map();
async function loadAtomClasses(){const r=record(),entry=models[r?.modelId],data=dataset(r),key=r?.modelId;structureView.atomClasses=null;if(structureView.options.labelScheme!=='site'){$('#atom-numbering-note').textContent='0 identifies the central absorber; repeated visits keep the same atom number.';updateStructure();return;}const source=entry?.source;if(!source?.structure_text){$('#atom-numbering-note').textContent='Original structure unavailable; showing distinct path atoms.';structureView.configure({});return;}$('#atom-numbering-note').textContent='Determining symmetry classes…';try{if(!atomClassCache.has(key))atomClassCache.set(key,api('/api/v1/inspect',{structure_text:source.structure_text,format:source.format}));const inspection=await atomClassCache.get(key);if(record()?.modelId!==key||structureView.options.labelScheme!=='site')return;const classes=symmetryAtomLabels(inspection,data,source.absorber_index??1);structureView.atomClasses=classes;$('#atom-numbering-note').textContent=classes?.indexed?'Input atom indices; 0 marks the absorber.':classes?'N: symmetry class; M: atom within that class. 0: central absorber.':'Symmetry classes unavailable; showing distinct path atoms.';structureView.configure({});updateStructure();}catch(e){atomClassCache.delete(key);$('#atom-numbering-note').textContent='Symmetry classes unavailable; showing distinct path atoms.';structureView.configure({});}}
$('#structure-label-scheme').addEventListener('change',loadAtomClasses);
structureView.onFocusPath=id=>{const r=record();if(!r)return;r.view.focusPath=id;updateStructure();};
