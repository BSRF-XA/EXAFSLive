import {threeSpaceFigure} from './figure-export.mjs';
import {mountStructureEditor} from './structure-editor.mjs';
import {translate} from './i18n.mjs';
import {fitReport} from './report.mjs';
import {elements,elementSymbol,measurementMetadata} from './materials.mjs';
import {StructureView} from './structure-view.mjs';
import {activeTaskKind,taskConflict,renderFitStatus} from './fit-status.mjs';
export function installDialogs(c){
 const {$,clone,escape,api,dialog,close,record,render,toast,download,csv}=c;
 const field=(label,id,value='',type='number',extra='')=>'<label class="field">'+label+'<input id="'+id+'" type="'+type+'" value="'+escape(typeof value==='number'?Number(value.toPrecision(6)):value)+'" '+extra+'></label>';
 const select=(label,id,items,value)=>'<label class="field">'+label+'<select id="'+id+'">'+items.map(([v,t])=>'<option value="'+escape(v)+'" '+(v===value?'selected':'')+'>'+escape(t)+'</option>').join('')+'</select></label>';
 const click=(id,fn)=>$('#'+id).onclick=async()=>{try{await fn();}catch(e){c.error(e);}};
 const jobRun=async(r,kind,payload,onComplete,options={})=>{
  if(activeTaskKind(r))throw taskConflict(r);const conn=clone(c.connection());c.clearError();r.submitting=true;r.submittingKind=kind;r.cancelRequested=false;render();
  try{const task=await api('/api/v1/'+(kind==='preprocess'?'preprocess':'models'),payload,{connection:conn});r.job={...task,kind,connection:conn};r.resumeInput={started:Date.now(),payload,exclude:options.exclude};
   const {spectrum,repeat_spectra,structure_text,...settings}=payload;
   c.logEvent(r,kind,{settings,points:spectrum?.energy?.length},'queued',task.id);r.submitting=false;render();if(options.close!==false)close();toast('Task submitted for '+r.name+'.');
   const result=await c.waitJob(r.job,status=>{const prev=r.job.status?.status;r.job.status=status;if(status.status==='running'&&prev!=='running')c.logEvent(r,kind,{},'running',r.job.id);if(record()?.id===r.id)renderFitStatus($('#fit-status'),r);});await onComplete(result);c.logEvent(r,kind,kind==='model'?{paths:result.paths.length,reused:result.metadata.feff_reused}:{settings:r.processing.settings,e0:result.experiment.e0,points:result.k.length,excluded:r.excludedRanges},'succeeded',r.job.id,r.resumeInput.started);
  }catch(e){c.logEvent(r,kind,{reason:e.message},r.job?.status?.status??'failed',r.job?.id,r.resumeInput?.started);if(r.job?.status?.status==='cancelled')toast('Calculation stopped. Previous data have been retained.');else throw e;}
  finally{delete r.resumeInput;if(r.job)r.lastJob=clone(r.job);r.job=null;r.submitting=false;delete r.submittingKind;r.cancelRequested=false;render();c.persist();}
 };
 async function processRecord(r,{element,edge,settings={},raw=clone(r.raw),exclude=r.excludedRanges??''},options={}){
  return jobRun(r,'preprocess',{spectrum:raw,element,edge,processing:settings,spectrum_name:r.name,repeat_spectra:r.repeat_spectra??[]},result=>{
     r.raw=raw;r.excludedRanges=exclude;r.processed=result;r.processing={element,edge,settings:result.provenance.preprocessing};r.fitConfig={...r.fitConfig,kmin:result.provenance.preprocessing.ft_kmin,kmax:result.provenance.preprocessing.ft_kmax,dk:result.provenance.preprocessing.dk};r.spectrumView='all';r.dataRevision++;r.revision++;r.fit=null;r.pendingFit=null;r.fitOutcome=null;r.undo=[];r.redo=[];
     const m=c.models()[r.modelId]?.result;if(m&&(m.metadata.absorber!==element||m.metadata.edge!==edge)){r.modelId=null;r.state=null;r.baseline=null;r.specs=[];r.snapshots=[];}
     r.processingError=null;toast('EXAFS extracted for '+r.name+'.');
    },{...options,exclude});
 }
 click('import',()=>$('#spectrum-files').click());
 $('#spectrum-files').onchange=async e=>{try{await importFiles([...e.target.files]);}catch(err){c.error(err);}finally{e.target.value='';}};
 const drop=$('#drop-target');drop.ondragover=e=>{e.preventDefault();};drop.ondrop=async e=>{e.preventDefault();try{await importFiles([...e.dataTransfer.files]);}catch(err){c.error(err);}};
 async function importFiles(files){
  if(!files.length)return;if(c.records().length+files.length>100)throw Error('A project can contain at most 100 spectra.');
  const parsed=[];for(const file of files){const text=await file.text();parsed.push({name:file.name,text,table:c.parseTable(text)});}
  const metadata=parsed.map(p=>measurementMetadata(p.text)),firstMeta=metadata[0];
  const first=parsed[0].table,columns=first.headers.map((h,i)=>[String(i),(i+1)+' · '+h]);let templates;try{templates=JSON.parse(localStorage.getItem('exafs-import-templates-'+c.connection().workspaceId))??{};}catch{templates={};}
  const html='<p class="note">'+files.length+' file(s). Map columns explicitly. This mapping is validated for every selected file.</p>'+
   '<div class="row">'+select('Column preset','map-template',[['','Use the column assignments below'],...Object.keys(templates).map(v=>[v,v])],'')+select('Signal mode','map-mode',[['mu','Absorption μ'],['transmission','Transmission ln(I0 / It)'],['fluorescence','Fluorescence sum / I0'],['yield','Electron yield / I0']],'mu')+'</div>'+
   '<div class="row">'+select('Energy column','map-energy',columns,'0')+select('Energy unit','map-unit',[['eV','eV'],['keV','keV']],'eV')+'</div>'+
   '<div class="row">'+select('Signal column / I0 for transmission','map-signal',columns,'1')+select('Transmitted intensity It','map-transmitted',columns,first.columns>2?'2':'1')+'</div>'+
   select('Incident intensity I0 (fluorescence / yield)','map-incident',columns,'1')+
   '<p class="note">Fluorescence channels (sum selected columns)</p><div class="channel-list">'+first.headers.map((h,i)=>'<label><input type="checkbox" data-channel="'+i+'" '+(i===2?'checked':'')+'>'+(i+1)+' · '+escape(h)+'</label>').join('')+'</div>'+
   '<div class="row">'+field('Absorber element','map-element',firstMeta.element,'text','list="element-options" placeholder="Choose element"')+select('Absorption edge','map-edge',['K','L1','L2','L3'].map(v=>[v,v]),firstMeta.edge||'K')+'</div>'+
   '<datalist id="element-options">'+elements.map(e=>'<option value="'+e+'"></option>').join('')+'</datalist>'+
   (metadata.some(m=>m.element)?'<label class="metadata-option"><input id="use-file-metadata" type="checkbox" checked> Use each file’s element and edge from its XDI header</label><p class="note">'+metadata.map((m,i)=>escape(files[i].name)+' · '+escape(m.element?m.element+' '+m.edge:'use selected element / edge')).join('<br>')+'</p>':'')+
   '<details open><summary>Header and first five data rows · '+escape(files[0].name)+'</summary><div class="scroll-table"><table><thead><tr>'+first.headers.map(h=>'<th>'+escape(h)+'</th>').join('')+'</tr></thead><tbody>'+first.rows.slice(0,5).map(row=>'<tr>'+row.map(v=>'<td>'+escape(Number(v.toPrecision(6)))+'</td>').join('')+'</tr>').join('')+'</tbody></table></div></details>'+
   '<label class="metadata-option"><input id="auto-process" type="checkbox" checked> Extract EXAFS and open E / k / R after import</label>'+field('Save these column assignments as (optional)','map-save','','text')+'<details><summary>Detector corrections</summary><p class="note">Import detector signals after any required dead-time or self-absorption correction.</p></details>';
  const mapping=()=>{const mode=$('#map-mode').value,required=['energy','signal',...(mode==='transmission'?['transmitted']:[]),...(['fluorescence','yield'].includes(mode)?['incident']:[])];if(required.some(key=>$('#map-'+key).value===''))throw Error('Choose valid columns for the selected signal mode. The saved preset may refer to columns absent from this file.');return {energy:+$('#map-energy').value,signal:+$('#map-signal').value,transmitted:+$('#map-transmitted').value,incident:+$('#map-incident').value,channels:[...document.querySelectorAll('[data-channel]:checked')].map(el=>+el.dataset.channel),mode,unit:$('#map-unit').value};};
  dialog('Import experimental spectra',html,[{label:'Load experimental data',primary:true,id:'confirm-import',run:async()=>{
   const autoProcess=$('#auto-process').checked;const map=mapping(),element=elementSymbol($('#map-element').value),edge=$('#map-edge').value,useMetadata=$('#use-file-metadata')?.checked;
   if(parsed.some((p,i)=>!(useMetadata&&metadata[i].element)&&!element))throw Error('Choose the absorber element for files without an XDI element header.');
   if(parsed.some(p=>p.table.headers.join('|')!==first.headers.join('|')))throw Error('Import files with different column layouts separately so each signal is mapped correctly.');
   const ready=parsed.map((p,i)=>{const raw=c.mapSpectrum(p.table,map),r=c.newRecord(p.name,raw,{text:p.text,mapping:clone(map),headers:p.table.headers});r.processing.element=useMetadata&&metadata[i].element?metadata[i].element:element;r.processing.edge=useMetadata&&metadata[i].edge?metadata[i].edge:edge;r.spectrumView='energy';return r;});
   const name=$('#map-save').value.trim();if(name){templates[name]=map;localStorage.setItem('exafs-import-templates-'+c.connection().workspaceId,JSON.stringify(templates));}
   for(const r of ready)c.add(r);close();toast(autoProcess?'Imported. Extracting EXAFS…':'Raw spectra imported.');
   if(autoProcess)for(const r of ready){try{await processRecord(r,{element:r.processing.element,edge:r.processing.edge},{close:false});}catch(e){r.processingError=e.message;if(record()?.id===r.id)c.error(e);}}
  }}]);
  const syncMode=()=>{const mode=$('#map-mode').value;$('#map-transmitted').closest('.field').hidden=mode!=='transmission';$('#map-incident').closest('.field').hidden=!['fluorescence','yield'].includes(mode);$('.channel-list').hidden=mode!=='fluorescence';$('.channel-list').previousElementSibling.hidden=mode!=='fluorescence';};
  if(firstMeta.mapping)for(const [key,value] of Object.entries(firstMeta.mapping))$('#map-'+key).value=value;
  $('#map-mode').onchange=syncMode;syncMode();
  for(const el of document.querySelectorAll('#map-mode,#map-energy,#map-signal,#map-transmitted,#map-incident,#map-unit,[data-channel]'))el.addEventListener('change',()=>{$('#map-template').value='';});
  $('#map-template').onchange=()=>{const t=templates[$('#map-template').value];if(!t)return;for(const key of ['energy','signal','transmitted','incident','mode','unit'])$('#map-'+key).value=t[key];document.querySelectorAll('[data-channel]').forEach(el=>el.checked=t.channels.includes(+el.dataset.channel));syncMode();};
 }
 click('process',()=>{
  const r=record();if(!r)return;if(activeTaskKind(r))throw taskConflict(r);const p=r.processing,s=p.settings;
  const ftDkLabel=r.fitConfig.window==='kaiser'?'Kaiser window parameter dk':r.fitConfig.window==='sine'?'Sine window extension dk (Å⁻¹)':'FT window taper width dk (Å⁻¹)';
  dialog('Preprocess · '+r.name,'<p class="note">Pre-edge and post-edge energy limits are relative to E₀. Leave these limits or E₀ blank for automatic values.</p>'+
   '<div class="row">'+field('Absorber element','prep-element',p.element,'text')+select('Edge','prep-edge',['K','L1','L2','L3'].map(v=>[v,v]),p.edge)+'</div>'+
   '<div class="row">'+field('Energy shift (eV)','prep-energy_shift',s.energy_shift??0,'number','step="any"')+field('E₀ (eV; blank = auto)','prep-e0',s.e0??'','number','step="any"')+'</div>'+
   '<div class="row">'+field('Pre-edge start (E − E₀, eV)','prep-pre1',s.pre1??'')+field('Pre-edge end (E − E₀, eV)','prep-pre2',s.pre2??'')+'</div>'+
   '<div class="row">'+field('Post-edge start (E − E₀, eV)','prep-norm1',s.norm1??'')+field('Post-edge end (E − E₀, eV)','prep-norm2',s.norm2??'')+'</div>'+
   '<div class="row">'+field('Post-edge polynomial degree','prep-nnorm',s.nnorm??2)+field('Rbkg (Å)','prep-rbkg',s.rbkg??1,'number','step=".1"')+'</div>'+
   '<div class="row">'+field('Background k start (Å⁻¹)','prep-background_kmin',s.background_kmin??0,'number','step=".1"')+field('Background k end (Å⁻¹)','prep-background_kmax',s.background_kmax??14,'number','step=".1"')+'</div>'+
   '<div class="row">'+field('FT k start (Å⁻¹)','prep-ft_kmin',s.ft_kmin??2.5,'number','step=".1"')+field('FT k end (Å⁻¹)','prep-ft_kmax',s.ft_kmax??13,'number','step=".1"')+field(ftDkLabel,'prep-dk',s.dk??1,'number','step=".1"')+'</div>'+
   '<p class="note">These FT settings also update the k→R transform. Choose its window type in the R panel.</p>'+
   '<details><summary>Background removal (AUTOBK)</summary><p class="note">These settings control the background spline. Its k weight and Hanning window are separate from the k→R transform settings above.</p><div class="row">'+field('Background k-weight exponent','prep-background_kweight',s.background_kweight??2,'number','min="0" max="3" step="1"')+field('Background window taper dk (Å⁻¹)','prep-background_dk',s.background_dk??1,'number','min=".01" step=".1"')+'</div><div class="row">'+field('Points per end for clamping','prep-background_nclamp',s.background_nclamp??3,'number','min="0" max="20" step="1"')+field('Low-k clamp weight','prep-background_clamp_lo',s.background_clamp_lo??0,'number','min="0" step="1"')+field('High-k clamp weight','prep-background_clamp_hi',s.background_clamp_hi??1,'number','min="0" step="1"')+'</div><p class="note">Endpoint clamps penalize departures of χ(k) from zero at each end. A weight of 0 disables that end; 0 points disables both ends.</p><p class="note"><a href="https://xraypy.github.io/xraylarch/xafs_autobk.html" target="_blank" rel="noopener">Larch: background removal and endpoint clamps</a></p></details>'+
   field('Exclude energy ranges (eV)','prep-exclude',r.excludedRanges??'','text','placeholder="9300:9305; 9500:9502"')+
   '<p class="note">Use the original energy values in the imported file, before applying Energy shift. Separate ranges with semicolons, for example 9300:9305; 9500:9502. Leave blank to include all points.</p>'+
   ((r.fit||r.fitHistory?.length)?'<p class="note">After reprocessing, fit the updated spectrum again.</p>':'')+
   (r.fitHistory?.length?'<p class="note">Saved fit history remains available in Results.</p>':''),
   [{label:'Extract EXAFS',primary:true,id:'confirm-process',run:async()=>{
    const settings={};for(const key of ['energy_shift','e0','pre1','pre2','norm1','norm2','nnorm','rbkg','background_kmin','background_kmax','ft_kmin','ft_kmax','dk','background_kweight','background_dk','background_nclamp','background_clamp_lo','background_clamp_hi']){const v=$('#prep-'+key).value;if(v!==''){settings[key]=Number(v);if(!Number.isFinite(settings[key]))throw Error('Invalid '+key);}}
    const element=elementSymbol($('#prep-element').value),edge=$('#prep-edge').value,exclude=$('#prep-exclude').value.trim(),raw=clone(r.raw);
    const ranges=exclude?exclude.split(';').map(v=>{const pair=v.trim().split(':').map(Number);if(pair.length!==2||!pair.every(Number.isFinite)||pair[0]>pair[1])throw Error('Use exclusion ranges such as 9300:9305; 9500:9502.');return pair;}):[];
    raw.mask=raw.energy.map(e=>!ranges.some(([a,b])=>e>=a&&e<=b));
    await processRecord(r,{raw,element,edge,settings,exclude});
   }}]);
 });
 click('structure',()=>{
  const r=record();if(!r?.processed)throw Error('Preprocess the spectrum first to choose its absorber and edge.');if(activeTaskKind(r))throw taskConflict(r);
  const reusable=Object.entries(c.models()).filter(([,v])=>v.result.metadata.absorber===r.processing.element&&v.result.metadata.edge===r.processing.edge);
  let text='',format='cif',name='Structure',inspection=null,preview=null,inspectRevision=0,editor=null;
  const current=c.models()[r.modelId];
  if(current?.source?.structure_text){text=current.source.structure_text;format=current.source.format;name=current.source.structure_name;}
  dialog('Structure & FEFF · '+r.processing.element+' '+r.processing.edge,'<p class="note">CIF: periodic structure. XYZ: one finite cluster, with coordinates in Å.</p>'+
   (reusable.length?select('Reuse a matching calculated model','reuse-model',[['','Build a new model'],...reusable.map(([id,v])=>[id,v.result.metadata.structure_name+' · '+v.result.paths.length+' paths'])],''):'')+
   '<div class="field" role="group" aria-labelledby="structure-file-label"><span id="structure-file-label">CIF or XYZ file</span><input id="structure-file" type="file" accept=".cif,.xyz" aria-labelledby="structure-file-label" hidden><div class="structure-file-picker"><button id="choose-structure-file" type="button">Choose structure file</button><span id="structure-filename">No file selected</span></div></div>'+
   '<div id="structure-info" class="note">'+(text?'Previously imported '+escape(name):'Select a CIF or XYZ file.')+'</div><div id="structure-preview" class="structure-viewport structure-preview"></div><p class="structure-import-hint">Drag to rotate · Ctrl + wheel to zoom. CIF preview shows the input cell; FEFF builds a local cluster.</p>'+
   '<div id="structure-editor-host"></div>'+select('Absorption edge','structure-edge',['K','L1','L2','L3'].map(e=>[e,e]),r.processing.edge)+'<p class="note">The selected edge is used for both spectrum processing and FEFF.</p>'+
   '<label class="field">Symmetry-distinct absorber site<select id="absorber-site"><option value="1">Site 1</option></select></label><p id="symmetry-info" class="note"></p>'+
   '<div class="row">'+field('Cluster radius (Å)','structure-radius',current?.source?.radius??6,'number','min="3" max="12" step=".5"')+field('Maximum paths','structure-paths',current?.source?.maximum_paths??48,'number','min="1" max="128"')+'</div>'+
   '<details><summary>FEFF calculation settings</summary><div class="row">'+field('Maximum half-path length RPATH (Å)','structure-rpath',current?.source?.feff_settings?.rpath??Math.min(current?.source?.radius??6,6),'number','min=".5" max="12" step=".1"')+field('Maximum legs NLEG','structure-nleg',current?.source?.feff_settings?.nleg??6,'number','min="2" max="8" step="1"')+'</div>'+field('FEFF k maximum (Å⁻¹)','structure-kmax',current?.source?.feff_settings?.kmax??16,'number','min="3" max="20" step=".5"')+'<p class="note">RPATH is half the full scattering route. NLEG = 2 selects single scattering; larger values include multiple scattering. Maximum paths limits the paths retained for analysis.</p></details>'+
   '<details><summary>Path selection & FEFF input</summary>'+field('Explicit FEFF path IDs, comma separated','structure-selected',(current?.source?.selected_paths??[]).join(', '),'text')+'<pre class="feff-input">'+escape(current?.result.provenance?.feff_input??'The FEFF input is saved with the calculated model.')+'</pre></details>'+
   '<details><summary>Current scattering paths</summary><div class="scroll-table"><table><tr><th>Path</th><th>Legs</th><th>Reference distance (Å)</th></tr>'+(current?.result.paths??[]).map((p,i)=>'<tr><td>'+(i+1)+'</td><td>'+p.nleg+'</td><td>'+p.reff.toFixed(3)+'</td></tr>').join('')+'</table></div></details>'+
   '<details><summary>Model assumptions and convergence</summary><p class="note">FEFF8L uses one absorber and orientation averaging. Import an ordered structure with resolved occupancies.</p><p class="note">Potential: non-self-consistent FEFF, EXCHANGE 0. Check convergence by increasing the cluster radius while keeping RPATH fixed, then compare RPATH, NLEG and retained paths.</p></details><p class="note"><a href="./handoff/scientific-review.html" target="_blank" rel="noopener">Scientific methods and interpretation</a></p>',
   [{label:'Calculate / attach model',primary:true,id:'confirm-structure',run:async()=>{
    const reuse=$('#reuse-model')?.value;if(reuse){const m=c.models()[reuse];if(m.result.metadata.edge!==$('#structure-edge').value)throw Error('Choose a model calculated for the selected edge, or build a new model.');c.attachModel(r,m.result,m.source);render();close();return;}
    if(editor?.isDirty())throw Error('Apply the edited coordinates before calculating FEFF.');if(!text)throw Error('Choose a CIF or XYZ structure.');const ids=$('#structure-selected').value.trim();const payload={structure_text:text,format,structure_name:name,absorber_index:+$('#absorber-site').value,edge:$('#structure-edge').value,radius:+$('#structure-radius').value,maximum_paths:+$('#structure-paths').value,feff_settings:{rpath:+$('#structure-rpath').value,nleg:+$('#structure-nleg').value,kmax:+$('#structure-kmax').value},...(ids?{selected_paths:ids.split(',').map(v=>v.trim())}:{})};
    if(payload.feff_settings.kmax<r.processed.k.at(-1))throw Error('FEFF k maximum must cover the processed data ('+r.processed.k.at(-1).toFixed(2)+' Å⁻¹).');
    if(payload.feff_settings.rpath>payload.radius){$('#structure-rpath').closest('details').open=true;$('#structure-rpath').focus();throw Error('Set RPATH at or below the cluster radius.');}
    const checked=inspection??await api('/api/v1/inspect',payload);if(checked.sites.find(s=>s.index===payload.absorber_index)?.element!==r.processing.element)throw Error('The chosen absorber site must be '+r.processing.element+'.');
    if(payload.edge!==r.processing.edge)await processRecord(r,{element:r.processing.element,edge:payload.edge});
    await jobRun(r,'model',payload,result=>{c.attachModel(r,result,payload);toast('FEFF model ready: '+result.paths.length+' paths'+(result.metadata.feff_reused?' (cache reused)':'')+'.');});
   }}],()=>{inspectRevision++;preview?.dispose();preview=null;});
  $('#dialog').dataset.kind='structure';
  const body=$('#dialog-body'),layout=document.createElement('div'),left=document.createElement('section'),right=document.createElement('section');layout.className='structure-dialog-grid';left.className='structure-dialog-preview';right.className='structure-dialog-settings';
  const nodes=[...body.children],split=nodes.indexOf($('#structure-editor-host'));nodes.forEach((node,i)=>(i<split?left:right).append(node));layout.append(left,right);body.append(layout);
  preview=new StructureView($('#structure-preview'));
  editor=mountStructureEditor({host:$('#structure-editor-host'),api,preview,escape,download,absIndex:()=>+$('#absorber-site').value,confirm:$('#confirm-structure'),getSource:()=>({text,format,name}),commit:async out=>{c.logEvent(r,'coordinates',{format:out.format,atoms:out.inspection.atoms,symmetry:out.inspection.symmetry?.symbol});text=out.structure_text;format=out.format;name=name.replace(/\.(cif|xyz)$/i,'')+'-edited.'+format;$('#structure-selected').value='';if($('#reuse-model'))$('#reuse-model').value='';await inspect();}});
  $('#confirm-structure').disabled=!text;if($('#reuse-model'))$('#reuse-model').onchange=()=>$('#confirm-structure').disabled=!$('#reuse-model').value&&!text;
  async function inspect(fresh=false){const previous=+$('#absorber-site').value;const revision=++inspectRevision;const result=await api('/api/v1/inspect',{structure_text:text,format});if(revision!==inspectRevision||!preview)return;inspection=result;$('#structure-info').textContent=inspection.formula+' · '+inspection.atoms+' atoms · '+(inspection.periodic?'Periodic':'Finite cluster');$('#absorber-site').innerHTML=(inspection.inequivalent_sites??inspection.sites).filter(s=>s.element===r.processing.element).map(s=>'<option value="'+s.index+'">'+s.index+' · '+escape(s.element)+' · '+(s.multiplicity??1)+' '+'equivalent sites'+' · '+s.xyz.map(v=>Number(v.toPrecision(5))).join(', ')+' Å</option>').join('');$('#confirm-structure').disabled=!$('#absorber-site').options.length;if(!$('#absorber-site').options.length)$('#structure-info').textContent+=' · No '+r.processing.element+' absorber site';const representative=inspection.inequivalent_sites?.find(s=>s.members.includes(previous))?.index??previous;if([...$('#absorber-site').options].some(o=>+o.value===representative))$('#absorber-site').value=representative;const sy=inspection.symmetry;$('#symmetry-info').innerHTML=sy?.status==='resolved'?'<span>Symmetry</span> · '+escape(sy.symbol)+' · <span>Position tolerance</span> '+sy.tolerance+' Å. <span>One representative per symmetry class; the number shown is the class size in this structure.</span>':'<span>Symmetry could not be resolved; all sites remain selectable.</span>';preview.preview(inspection,+$('#absorber-site').value||inspection.sites[0].index);editor.load(inspection,{fresh});}
  $('#absorber-site').onchange=()=>{if(inspection)preview.preview(inspection,+$('#absorber-site').value);};
  $('#choose-structure-file').onclick=()=>$('#structure-file').click();
  $('#structure-file').onchange=async e=>{try{const file=e.target.files[0];if(!file)return;text=await file.text();format=file.name.split('.').at(-1).toLowerCase();name=file.name;$('#structure-filename').textContent=name;$('#structure-filename').dataset.userText='';if($('#reuse-model'))$('#reuse-model').value='';$('#structure-selected').value='';await inspect(true);}catch(e){const info=$('#structure-info');if(info)info.textContent=e.message;inspection=null;$('#confirm-structure').disabled=true;}};
  if(text)inspect().catch(e=>{const info=$('#structure-info');if(info)info.textContent=e.message;});
 });
 click('merge',()=>{
  const selected=c.records().filter(r=>r.overlay);const merged=c.mergeSpectra(selected);
  dialog('Average repeat measurements','<p class="note">Average measurements of the same sample under the same conditions. Existing energy shifts are applied first; spectra are interpolated over their common energy range and given equal weight.</p><p class="note">A new spectrum is created; the original scans are kept. Process the average to estimate its noise from the repeat measurements.</p>'+field('Merged spectrum name','merged-name','Average · '+selected[0].name,'text')+
   '<ul class="note">'+selected.map(r=>'<li>'+escape(r.name)+' · shift '+(r.processing.settings.energy_shift??0)+' eV</li>').join('')+'</ul>',
   [{label:'Create merged spectrum',primary:true,run:()=>{const r=c.newRecord($('#merged-name').value||'Merged scans',merged.raw,{kind:'Equal-weight repeat mean',source_ids:merged.source_ids});r.repeat_spectra=merged.repeat_spectra;r.processing=clone(selected[0].processing);r.processing.settings.energy_shift=0;c.add(r);close();toast('Merged spectrum created. Preprocess it to estimate repeat-scan noise.');}}]);
 });
 click('export',()=>{
  const r=record(),d=c.exportDataset(),f=c.reportResult();
  if(!r)throw Error('Import a spectrum first.');
  dialog('Export current work','<p class="note">Curve files and fit reports can be exported separately.</p>'+
   select('Export format','export-format',[['energy','Energy curves CSV'],['k','k-space curves CSV'],['r','R-space curves CSV'],['parameters','Fit parameter table CSV'],['report','Readable fit report HTML'],['json','Complete fit result JSON'],['svg','Three-space figure SVG'],['png','Three-space figure PNG']],'k'),
   [{label:'Download',primary:true,run:async()=>{
    const type=$('#export-format').value,prefix=c.safeName(r.name),out=c.computed();
    if(['energy','k','r','svg','png'].includes(type)&&d&&!out)throw Error('Wait for the current spectrum calculation before exporting.');
    if(type==='energy'){const ex=d?.experiment;download(prefix+'-energy.csv',csv(['energy_eV','raw_mu','normalized_mu','current_model_normalized_mu','fit_model_normalized_mu'],(ex?.energy??r.raw.energy).map((e,i)=>[e,(ex?.mu??r.raw.mu)[i],ex?.norm[i],out?.current?.energy[i],out?.fitted?.energy[i]])),'text/csv');}
    if(type==='k'){if(!d)throw Error('Preprocess the spectrum first.');download(prefix+'-chi.csv',csv(['k_inv_A','experimental_chi','current_chi','fit_chi','residual_current'],d.k.map((k,i)=>[k,d.experiment.chi[i],out?.current?.chi[i],out?.fitted?.chi[i],out?.current?d.experiment.chi[i]-out.current.chi[i]:null])),'text/csv');}
    if(type==='r'){if(!out)throw Error('Preprocess the spectrum first.');const ft=out.experimentFT;download(prefix+'-fourier.csv',csv(['R_A','experiment_re','experiment_im','experiment_mag','current_re','current_im','fit_re','fit_im'],Array.from(ft.r,(x,i)=>[x,ft.re[i],ft.im[i],ft.mag[i],out.current?.ft.re[i],out.current?.ft.im[i],out.fitted?.ft.re[i],out.fitted?.ft.im[i]])),'text/csv');}
    if(['parameters','report','json'].includes(type)){if(!f)throw Error('Run Fit first.');if(type==='parameters')download(prefix+'-parameters.csv',csv(['parameter','scope','value','standard_error','vary','lower','upper','unit','at_bound'],(f.parameters??[]).map(p=>[p.role,p.scope,p.value,p.stderr,p.vary,p.minimum,p.maximum,p.unit,p.at_bound])),'text/csv');
     if(type==='json')download(prefix+'-fit.json',JSON.stringify(f,null,2));
     if(type==='report')download(prefix+'-report.html',fitReport(r.name,f),'text/html',f.runId);
    }
    if(['svg','png'].includes(type)){const svg=threeSpaceFigure(c.plots,r.name,translate);
     if(type==='svg')download(prefix+'-figure.svg',svg,'image/svg+xml');else{const url=URL.createObjectURL(new Blob([svg],{type:'image/svg+xml'})),img=new Image();try{await new Promise((resolve,reject)=>{img.onload=resolve;img.onerror=()=>reject(Error('Figure could not be rendered.'));img.src=url;});const canvas=document.createElement('canvas');canvas.width=1200;canvas.height=img.naturalHeight;canvas.getContext('2d').drawImage(img,0,0);const blob=await new Promise(resolve=>canvas.toBlob(resolve,'image/png'));download(prefix+'-figure.png',blob);}finally{URL.revokeObjectURL(url);}}
    }
    toast('Export downloaded.');
   }}]);
 });
}
