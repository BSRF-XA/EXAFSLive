export function parseTable(text){
  if(typeof text!=='string'||text.length>20_000_000)throw Error('Use a text spectrum smaller than 20 MB.');
  const rows=[],lineNumbers=[];let columns=null,headerCandidate=null,headers=[];
  for(const [i,raw] of text.replace(/^\uFEFF/,'').split(/\r?\n/).entries()){
    const line=raw.trim();if(!line)continue;
    if(/^[#%;!]/.test(line)){const candidate=line.replace(/^[#%;!]+\s*/,'').split(/[\s,;]+/);if(candidate.length>=2)headerCandidate=candidate;continue;}
    const fields=line.split(/[\s,;]+/);
    const values=fields.map(x=>x===''?NaN:Number(x.replace(/^"|"$/g,'').replace(/[dD]([+-]?\d+)$/,'e$1')));
    if(values.length<2||!values.every(Number.isFinite)){
      if(!rows.length){headerCandidate=fields;continue;}
      throw Error('Invalid numeric data on line '+(i+1)+'. Correct or explicitly exclude this row before importing.');
    }
    if(columns===null){columns=values.length;headers=headerCandidate?.length===columns?headerCandidate:Array.from({length:columns},(_,j)=>'Column '+(j+1));}
    if(values.length!==columns)throw Error('Inconsistent column count on line '+(i+1)+'.');
    rows.push(values);lineNumbers.push(i+1);if(rows.length>200000)throw Error('Maximum 200,000 points per spectrum.');
  }
  if(rows.length<50)throw Error('At least 50 numeric rows are required.');
  return {rows,columns,headers,lineNumbers};
}
export function mapSpectrum(table,{energy=0,signal=1,transmitted=2,incident=1,channels=[2],mode='mu',unit='eV'}={}){
  if(!['mu','transmission','fluorescence','yield'].includes(mode)||!['eV','keV'].includes(unit))throw Error('Unsupported signal mapping.');
  const used=mode==='mu'?[energy,signal]:mode==='transmission'?[energy,signal,transmitted]:mode==='yield'?[energy,incident,signal]:[energy,incident,...channels];
  if(mode==='fluorescence'&&!channels.length)throw Error('Select at least one fluorescence channel.');
  for(const col of used)if(!Number.isInteger(col)||col<0||col>=table.columns)throw Error('Choose valid spectrum columns.');
  if(new Set(used).size!==used.length)throw Error('Energy, incident intensity and signal columns must be distinct.');
  const pairs=table.rows.map((row,i)=>{
    let mu=row[signal];
    if(mode==='transmission'){if(row[signal]<=0||row[transmitted]<=0)throw Error('I0 and It must be positive (line '+table.lineNumbers?.[i]+').');mu=Math.log(row[signal]/row[transmitted]);}
    if(mode==='fluorescence'||mode==='yield'){
      if(row[incident]<=0)throw Error('I0 must be positive (line '+table.lineNumbers?.[i]+').');
      mu=(mode==='yield'?row[signal]:channels.reduce((sum,col)=>sum+row[col],0))/row[incident];
    }
    return [row[energy]*(unit==='keV'?1000:1),mu];
  }).sort((a,b)=>a[0]-b[0]);
  if(pairs[0][0]<=0||pairs.at(-1)[0]<=pairs[0][0])throw Error('Energy must be positive and span a nonzero interval.');
  return {energy:pairs.map(p=>p[0]),mu:pairs.map(p=>p[1]),mask:pairs.map(()=>true)};
}
export function collapse(raw,shift=0){
  const rows=raw.energy.map((e,i)=>[e+shift,raw.mu[i],raw.mask?.[i]??true]).filter(p=>p[2]).sort((a,b)=>a[0]-b[0]);
  const energy=[],mu=[],counts=[];
  for(const [e,y]of rows){if(e===energy.at(-1)){const i=mu.length-1;mu[i]+=y;counts[i]++;}else{energy.push(e);mu.push(y);counts.push(1);}}
  return {energy,mu:mu.map((v,i)=>v/counts[i])};
}
export function mergeSpectra(records){
  if(records.length<2)throw Error('Select at least two repeat scans.');
  const first=records[0].processing;
  if(records.some(r=>r.processing.element!==first.element||r.processing.edge!==first.edge))throw Error('Repeat scans must have the same element and edge.');
  const arrays=records.map(r=>collapse(r.raw,r.processing.settings.energy_shift??0));
  const lo=Math.max(...arrays.map(r=>r.energy[0])),hi=Math.min(...arrays.map(r=>r.energy.at(-1)));
  const grid=arrays[0].energy.filter(e=>e>=lo&&e<=hi);
  if(grid.length<50)throw Error('Repeat scans need at least 50 points of overlapping coverage.');
  function interpolate(r){
    let index=0;return grid.map(e=>{while(index<r.energy.length-2&&r.energy[index+1]<e)index++;
      const a=r.energy[index],b=r.energy[index+1],f=(e-a)/(b-a);return r.mu[index]*(1-f)+r.mu[index+1]*f;});
  }
  const scans=arrays.map(interpolate),mu=grid.map((_,i)=>scans.reduce((s,r)=>s+r[i],0)/scans.length);
  return {raw:{energy:grid,mu,mask:grid.map(()=>true)},repeat_spectra:scans.map(mu=>({energy:grid,mu})),source_ids:records.map(r=>r.id)};
}
export function csv(headers,rows){
  const quote=v=>{const s=String(v??'');return /[",\r\n]/.test(s)?'"'+s.replaceAll('"','""')+'"':s;};
  return [headers,...rows].map(row=>row.map(quote).join(',')).join('\n');
}
