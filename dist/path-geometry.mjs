// FEFF coordinates are in Å. Preserve their order and absorber-centred frame.
const distance=(a,b)=>Math.hypot(...a.map((v,i)=>v-b[i]));
export const coordinateKey=p=>p.map(x=>Math.round(x*1e4)).join(',');
function fileAtoms(path){
 const rows=(path.feff_text??'').split(/\r?\n/),start=rows.findIndex(s=>/x\s+y\s+z\s+pot\s+at#/.test(s));
 return start<0?[]:rows.slice(start+1,start+1+path.nleg).map(s=>{const a=s.trim().split(/\s+/);return {element:a[5],z:+a[4],potential:+a[3],xyz:a.slice(0,3).map(Number)};});
}
function rawAtoms(path){return path.geometry?.length?path.geometry.map(row=>({element:String(row[0]),z:+row[1],potential:+row[2],xyz:row.slice(-3).map(Number)})):fileAtoms(path);}
export function pathGeometry(path){
 const atoms=rawAtoms(path);
 if(atoms.length<2||atoms.some(a=>!a.element||a.xyz.length!==3||!a.xyz.every(Number.isFinite)||!Number.isInteger(a.z)))return [];
 if(atoms[0].potential!==0||Math.hypot(...atoms[0].xyz)>5e-4)return [];
 return [...atoms,{...atoms[0],xyz:[...atoms[0].xyz]}];
}
export function pathLength(path){const a=pathGeometry(path);return a.slice(1).reduce((v,p,i)=>v+distance(p.xyz,a[i].xyz),0);}
export function environmentAtoms(data){const e=data?.local_environment;if(!e)return [];return [{z:e.absorber_z,xyz:[0,0,0],index:0,absorber:true},...(e.relative_positions??[]).map((p,i)=>({z:e.neighbor_z[i],xyz:p,index:i+1,absorber:false}))];}
export function pathAudit(path,data){
 const route=pathGeometry(path),errors=[],tolerance=5e-4,reference=fileAtoms(path),environment=environmentAtoms(data);
 if(!route.length)return {valid:false,errors:['Missing or invalid absorber-centred FEFF coordinates'],route:[],legs:[],angles:[],atomIndices:[]};
 if(route.length!==path.nleg+1)errors.push('Atom count does not match the FEFF leg count');
 const lengths=route.slice(1).map((p,i)=>distance(p.xyz,route[i].xyz)),halfLength=lengths.reduce((a,b)=>a+b,0)/2;
 if(lengths.some(x=>x<tolerance))errors.push('A path segment has zero length');
 if(!Number.isFinite(path.reff)||Math.abs(halfLength-path.reff)>tolerance)errors.push('Coordinate half-length differs from FEFF R_eff');
 if(!Number.isFinite(path.degen)||path.degen<=0)errors.push('Invalid FEFF degeneracy');
 if(reference.length&&reference.some((a,i)=>a.z!==route[i]?.z||distance(a.xyz,route[i].xyz)>tolerance))errors.push('Portable geometry differs from the original FEFF file');
 const atomIndices=route.map(a=>{const found=environment.find(b=>a.z===b.z&&distance(a.xyz,b.xyz)<=tolerance);return found?.index??null;});
 if(environment.length&&atomIndices.some(i=>i===null))errors.push('A path atom is absent from the input local environment');
 const unique=[];const names=route.map(a=>{let i=unique.findIndex(b=>a.z===b.z&&distance(a.xyz,b.xyz)<tolerance);if(i<0){i=unique.length;unique.push(a);}return String.fromCharCode(65+i);});
 // Deflection angle from incoming to outgoing propagation vector. Forward = 0°.
 const angles=route.slice(1,-1).map((p,j)=>{const i=j+1,u=p.xyz.map((v,n)=>v-route[i-1].xyz[n]),v=route[i+1].xyz.map((v,n)=>v-p.xyz[n]);return {at:names[i],degrees:Math.acos(Math.max(-1,Math.min(1,u.reduce((s,x,n)=>s+x*v[n],0)/(lengths[i-1]*lengths[i]))))*180/Math.PI};});
 return {valid:!errors.length,errors,route,names,atomIndices,halfLength,delta:halfLength-path.reff,tolerance,source:reference.length?'FEFF file + portable geometry':'Portable FEFF geometry',environmentChecked:!!environment.length,legs:lengths.map((length,i)=>({from:names[i],to:names[i+1],length})),angles};
}
export function geometryScale(data,state){
  const values=(data?.groups??[]).filter(g=>state?.groups[g.id]?.enabled).map(g=>state.groups[g.id].dr/g.reff);
  if(!values.length)return {scale:1,uniform:true};
  const uniform=values.every(x=>Math.abs(x-values[0])<1e-6);
  return {scale:uniform?1+values[0]:1,uniform};
}
export const pathColor=index=>['#0072B2','#D55E00','#009E73','#CC79A7','#8B6508','#6A3D9A','#00A6B2','#5D4930','#3B5BA9','#C33A42','#527B24','#A04580','#886600','#5646BA','#007F80','#9A4D16','#487DA8','#A72A61','#658200','#705A91'][((index%20)+20)%20];
export const pathDash=index=>index<8?'':index<16?'6 3':'2 3';
