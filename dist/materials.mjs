// XDI headers identify the measurement; a file name is not used to infer chemistry.
export const elements='H He Li Be B C N O F Ne Na Mg Al Si P S Cl Ar K Ca Sc Ti V Cr Mn Fe Co Ni Cu Zn Ga Ge As Se Br Kr Rb Sr Y Zr Nb Mo Tc Ru Rh Pd Ag Cd In Sn Sb Te I Xe Cs Ba La Ce Pr Nd Pm Sm Eu Gd Tb Dy Ho Er Tm Yb Lu Hf Ta W Re Os Ir Pt Au Hg Tl Pb Bi Po At Rn Fr Ra Ac Th Pa U Np Pu Am Cm Bk Cf'.split(' ');
export function elementSymbol(value){const s=String(value??'').trim();return elements.find(x=>x.toLowerCase()===s.toLowerCase())??'';}
export function measurementMetadata(text){
 const get=key=>text.match(new RegExp('^\\s*#\\s*'+key.replaceAll('.','\\.')+':\\s*(\\S[^\\r\\n]*)','mi'))?.[1].trim();
 const element=elementSymbol(get('Element.symbol')??get('Scan.element')),edge=(get('Element.edge')??get('Scan.edge'))?.toUpperCase();
 const columns=[...text.matchAll(/^\s*#\s*Column\.(\d+):\s*(\S+)(?:[^\S\r\n]+(\S+))?/gmi)].map(m=>({index:+m[1]-1,name:m[2].toLowerCase(),unit:m[3]}));
 const find=names=>columns.find(c=>names.includes(c.name))?.index;
 const energy=find(['energy']),mu=find(['mu','mutrans','mufluor']),i0=find(['i0']),it=find(['it','itrans','i1']);
 let mapping=null;
 if(energy!==undefined&&mu!==undefined)mapping={energy,signal:mu,mode:'mu',unit:columns.find(c=>c.index===energy)?.unit?.toLowerCase()==='kev'?'keV':'eV'};
 else if(energy!==undefined&&i0!==undefined&&it!==undefined)mapping={energy,signal:i0,transmitted:it,mode:'transmission',unit:columns.find(c=>c.index===energy)?.unit?.toLowerCase()==='kev'?'keV':'eV'};
 return {element,edge:['K','L1','L2','L3'].includes(edge)?edge:'',sample:get('Sample.name')??'',mapping};
}
