import {coordinateKey,environmentAtoms,pathGeometry} from './path-geometry.mjs';
import {symbols} from './elements.mjs';

// Numbers identify distinct positions in this path, not successive visits.
export function routeAtomNumbers(route){
 const ids=new Map();return route.map(a=>{const key=a.z+':'+coordinateKey(a.xyz);if(!ids.has(key))ids.set(key,ids.size);return String(ids.get(key));});
}

// Crystallographic / point-group classes come only from the inspected structure.
// Periodic images remain distinct physical atoms (the number in parentheses).
export function symmetryAtomLabels(inspection,data,absorberIndex){
 if(!inspection?.sites?.length||!Array.isArray(inspection.inequivalent_sites)||!data)return null;
 const indexed=!inspection.periodic&&(inspection.symmetry?.status!=='resolved'||inspection.inequivalent_sites.every(s=>s.members.length===1));
 if(!indexed&&inspection.symmetry?.status!=='resolved')return null;
 const sites=inspection.sites,absorber=sites.find(a=>a.index===absorberIndex);
 if(!absorber)return null;
 const classes=new Map();inspection.inequivalent_sites.forEach((s,i)=>s.members.forEach(j=>classes.set(j,i+1)));
 const cell=inspection.cell,det=(a,b,c)=>a[0]*(b[1]*c[2]-b[2]*c[1])-a[1]*(b[0]*c[2]-b[2]*c[0])+a[2]*(b[0]*c[1]-b[1]*c[0]);
 const volume=inspection.periodic&&cell?det(...cell):0,tolerance=inspection.symmetry.tolerance;
 const residual=v=>{if(!inspection.periodic)return Math.hypot(...v);if(Math.abs(volume)<1e-9)return Infinity;
  const f=[det(v,cell[1],cell[2]),det(cell[0],v,cell[2]),det(cell[0],cell[1],v)].map(x=>x/volume);
  return Math.hypot(...v.map((x,j)=>x-cell.reduce((s,row,i)=>s+Math.round(f[i])*row[j],0)));
 };
 const labels=new Map(),counts=new Map();
 for(const atom of environmentAtoms(data)){
  const key=coordinateKey(atom.xyz);if(atom.absorber){labels.set(key,{label:'0',classId:classes.get(absorberIndex),site:absorberIndex});continue;}
  const position=atom.xyz.map((x,i)=>x+absorber.xyz[i]);
  // Element is checked by the environment's atomic number, independent of the
  // order in which crystallographic sites are returned.
  const found=sites.filter(s=>s.element===symbols[atom.z]).find(s=>residual(position.map((x,i)=>x-s.xyz[i]))<=tolerance);
  if(!found)return null;
  const classId=classes.get(found.index),member=(counts.get(classId)??0)+1;counts.set(classId,member);
  labels.set(key,{label:indexed?String(found.index):classId+'('+member+')',classId,member,site:found.index});
 }
 for(const path of data.paths??[])for(const atom of pathGeometry(path)){const match=environmentAtoms(data).find(a=>a.z===atom.z&&Math.hypot(...a.xyz.map((x,i)=>x-atom.xyz[i]))<=5e-4);if(match)labels.set(coordinateKey(atom.xyz),labels.get(coordinateKey(match.xyz)));}
 return {labels,indexed,symmetry:inspection.symmetry};
}
