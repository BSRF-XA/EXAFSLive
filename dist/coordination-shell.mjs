import {environmentAtoms,pathGeometry,coordinateKey} from './path-geometry.mjs';

// FEFF stores a representative route. Recover SS neighbors only when the
// species/radius match and the complete neighbor count agrees with degeneracy.
// This is a reference-shell display, not a new fit or a crystallographic orbit.
export function coordinationShell(data,state,id){
 const group=data?.groups?.find(g=>g.id===id);if(!group)return null;
 const paths=data.paths.filter(p=>p.group===id),atoms=environmentAtoms(data),keys=new Set();
 let complete=group.type==='SS'&&paths.length>0&&atoms.length>1;
 for(const p of paths){
  const route=pathGeometry(p),neighbor=route[1];
  if(p.nleg!==2||!neighbor){complete=false;continue;}
  const matches=atoms.filter(a=>!a.absorber&&a.z===neighbor.z&&Math.abs(Math.hypot(...a.xyz)-p.reff)<=5e-4);
  if(matches.length!==p.degen)complete=false;
  for(const a of matches)keys.add(coordinateKey(a.xyz));
 }
 if(keys.size!==group.degen)complete=false;
 if(!complete){keys.clear();for(const p of paths)for(const a of pathGeometry(p))if(Math.hypot(...a.xyz)>1e-5)keys.add(coordinateKey(a.xyz));}
 const s02=state?.calibrated_s02,amplitude=state?.groups?.[id]?.amplitude;
 const ratio=group.type==='SS'&&s02>0&&Number.isFinite(amplitude)?amplitude/s02:null;
 return {id,type:group.type,complete,keys,reference:group.degen,count:keys.size,
  coordination:ratio===null?null:ratio*group.degen,ratio,enabled:state?.groups?.[id]?.enabled!==false};
}
