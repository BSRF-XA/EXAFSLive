// Display preferences never alter the FEFF model or fitting parameters.
export function installStructureControls(view,onChange){
 const $=s=>document.querySelector(s),key='exafs-structure-appearance-v1';
 const controls={labelScheme:['#structure-label-scheme','value'],context:['#structure-context','value'],style:['#structure-style','value'],atomScale:['#structure-size','number'],background:['#structure-background','value'],labels:['#structure-labels','checked'],contacts:['#structure-contacts','checked'],cell:['#structure-cell','checked']};
 let saved={};try{saved=JSON.parse(localStorage.getItem(key)||'{}');}catch{}
 // Version 2 exposes symmetry numbering as the default; retain other appearance settings.
 if(saved.numberingVersion!==2)saved.labelScheme='site';
 const allowed={labelScheme:['path','site'],context:['local','path','cluster'],style:['ballstick','spheres','paths'],background:['light','white','dark']};
 for(const [option,[selector,type]]of Object.entries(controls)){
  const el=$(selector),value=saved?.[option];
  if(type==='checked'&&typeof value==='boolean')el.checked=value;
  else if(type==='number'&&Number.isFinite(value)&&value>=.6&&value<=1.8)el.value=value;
  else if(allowed[option]?.includes(value))el.value=value;
  const read=()=>type==='checked'?el.checked:type==='number'?Number(el.value):el.value;
  view.options[option]=read();
  el.addEventListener(type==='number'?'input':'change',()=>{view.configure({[option]:read()});try{localStorage.setItem(key,JSON.stringify({...Object.fromEntries(Object.keys(controls).map(k=>[k,view.options[k]])),numberingVersion:2}));}catch{}onChange();});
 }
 $('#structure-direction').onchange=e=>{if(e.target.value==='path')view.reset(true);else view.orient(e.target.value);};
 $('#reset-structure').onclick=()=>{$('#structure-direction').value='iso';view.reset();};
 $('#structure-zoom-in').onclick=()=>view.zoom(1.2);$('#structure-zoom-out').onclick=()=>view.zoom(1/1.2);
 const menu=$('.view-menu');
 $('#close-appearance').onclick=()=>{menu.open=false;menu.querySelector('summary').focus();};
 document.addEventListener('pointerdown',e=>{if(menu.open&&!menu.contains(e.target))menu.open=false;});
 document.addEventListener('keydown',e=>{if(e.key==='Escape'&&menu.open){menu.open=false;menu.querySelector('summary').focus();}});
 view.configure({});
}
