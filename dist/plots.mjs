const NS='http://www.w3.org/2000/svg';
let plotId=0;
export function boundedRange(range,domain){
 const [lo,hi]=domain,total=hi-lo,min=total/150;
 if(!range.every(Number.isFinite))return [...domain];
 const span=Math.max(min,Math.min(total,range[1]-range[0]));
 const left=Math.max(lo,Math.min(hi-span,range[0]));return [left,left+span];
}
const node=(tag,attrs={})=>{const n=document.createElementNS(NS,tag);for(const[k,v]of Object.entries(attrs))n.setAttribute(k,v);return n;};
const stepFor=(span,count)=>{const x=span/count,p=10**Math.floor(Math.log10(x)),f=x/p;return (f<=1?1:f<=2?2:f<=2.5?2.5:f<=5?5:10)*p;};
const ticks=(a,b,count)=>{const step=stepFor(b-a,count),out=[];for(let x=Math.ceil(a/step)*step;x<=b+step*.001;x+=step)out.push(Math.abs(x)<step*1e-6?0:x);return out;};
const tickLabel=(x,step)=>{if(x===0)return '0';if(Math.abs(x)>=1e7||step<1e-5)return x.toExponential(2);let n=0;while(n<6&&Math.abs(step*10**n-Math.round(step*10**n))>1e-7)n++;return x.toFixed(n);};
export class Plot{
 constructor(host,{label,xlabel}){this.host=host;this.label=label;this.xlabel=xlabel;this.lines=[];this.domain=null;this.zoom=null;this.paths=new Map();
  this.svg=node('svg',{viewBox:'0 0 900 230',role:'img','aria-label':label});this.svg.classList.add('plot');host.append(this.svg);
  this.grid=node('g');this.svg.append(this.grid);this.layer=node('g');this.svg.append(this.layer);
  this.mode='inspect';this.yRange=null;const id='plot-clip-'+(++plotId),defs=node('defs'),clip=node('clipPath',{id});this.clip=node('rect');clip.append(this.clip);defs.append(clip);this.svg.prepend(defs);this.layer.setAttribute('clip-path','url(#'+id+')');
  this.selection=node('rect',{fill:'#287a8b',opacity:.12,'pointer-events':'none'});this.selection.style.display='none';this.svg.append(this.selection);
  this.tools=document.createElement('div');this.tools.className='plot-tools';this.tools.innerHTML='<button type="button" data-zoom="in" title="Zoom in">+</button><button type="button" data-zoom="out" title="Zoom out">−</button><button type="button" data-zoom="reset" title="Fit axes">↺</button>';host.prepend(this.tools);
  this.tools.onclick=e=>{const action=e.target.dataset.zoom;if(action==='reset')this.reset();else if(action)this.zoomBy(action==='in'?.8:1.25);};
  this.tools.id=host.id+'-tools';const heading=host.closest('.chart-card')?.querySelector('.chart-heading');if(heading)heading.append(this.tools);
  this.fitY=document.createElement('button');this.fitY.className='plot-fit-y';this.fitY.textContent='Curve clipped · fit Y';this.fitY.hidden=true;this.fitY.onclick=()=>{this.yRange=null;this.draw();};host.prepend(this.fitY);
  this.tip=document.createElement('div');this.tip.className='plot-tip';this.tip.hidden=true;host.append(this.tip);
  this.svg.addEventListener('wheel',e=>{if(!this.domain||(!e.ctrlKey&&!e.metaKey&&this.mode==='inspect'))return;e.preventDefault();const r=this.svg.getBoundingClientRect(),w=this.svg.viewBox.baseVal.width,f=Math.max(0,Math.min(1,((e.clientX-r.left)/r.width*w-58)/(w-80)));this.zoomBy(Math.exp(Math.max(-60,Math.min(60,e.deltaY))*.0025),f);},{passive:false});
  this.svg.addEventListener('pointerdown',e=>{if(e.button!==0||!this.domain)return;
   if(this.boundaryEditable&&this.region){
    const r=this.svg.getBoundingClientRect(),width=this.svg.viewBox.baseVal.width,[a,b]=this.zoom??this.domain;
    const px=v=>r.left+(58+(v-a)/(b-a)*(width-80))*r.width/width;
    const side=Math.abs(e.clientX-px(this.region[0]))<Math.abs(e.clientX-px(this.region[1]))?0:1;
    if(Math.abs(e.clientX-px(this.region[side]))<=9){
     this.boundaryDrag={side,original:[...this.region]};this.svg.setPointerCapture(e.pointerId);return;
    }
   }
   if(this.mode==='inspect')return;this.svg.setPointerCapture(e.pointerId);this.drag={x:e.clientX,range:[...(this.zoom??this.domain)]};this.tip.hidden=true;});
  this.svg.addEventListener('pointerup',e=>{if(this.boundaryDrag){const next=[...this.region];this.boundaryDrag=null;if(this.svg.hasPointerCapture(e.pointerId))this.svg.releasePointerCapture(e.pointerId);this.onRangeSelect?.(next);return;}if(this.drag&&['zoom','range'].includes(this.mode)&&Math.abs(e.clientX-this.drag.x)>8){const r=this.svg.getBoundingClientRect(),w=this.svg.viewBox.baseVal.width,[a,b]=this.drag.range,at=x=>a+Math.max(0,Math.min(1,((x-r.left)/r.width*w-58)/(w-80)))*(b-a);const range=boundedRange([at(Math.min(e.clientX,this.drag.x)),at(Math.max(e.clientX,this.drag.x))],this.domain);if(this.mode==='range'){this.onRangeSelect?.(range);this.setMode('inspect');}else this.zoom=range;}this.drag=null;this.selection.style.display='none';if(this.svg.hasPointerCapture(e.pointerId))this.svg.releasePointerCapture(e.pointerId);this.draw();});
  for(const event of ['pointercancel','lostpointercapture'])this.svg.addEventListener(event,()=>{if(this.boundaryDrag){this.region=this.boundaryDrag.original;this.boundaryDrag=null;this.draw();}this.drag=null;this.selection.style.display='none';});
  this.svg.addEventListener('pointermove',e=>{const r=this.svg.getBoundingClientRect(),w=this.svg.viewBox.baseVal.width;if(this.boundaryDrag){
    const [a,b]=this.zoom??this.domain,side=this.boundaryDrag.side;
    const value=a+((e.clientX-r.left)/r.width*w-58)/(w-80)*(b-a);
    this.region[side]=side===0?Math.max(0,Math.min(this.region[1]-.1,value)):Math.min(8,Math.max(this.region[0]+.1,value));
    this.draw();return;
   }if(this.drag?.range){if(this.mode==='pan'){const dx=(e.clientX-this.drag.x)/(r.width*(w-80)/w)*(this.drag.range[1]-this.drag.range[0]);this.zoom=boundedRange(this.drag.range.map(v=>v-dx),this.domain);this.draw();}else{const x=v=>Math.max(58,Math.min(w-22,(v-r.left)/r.width*w)),a=x(this.drag.x),b=x(e.clientX);for(const[k,v]of Object.entries({x:Math.min(a,b),y:16,width:Math.abs(a-b),height:this.svg.viewBox.baseVal.height-54}))this.selection.setAttribute(k,v);this.selection.style.display='';}return;}
   if(this.domain){const [a,b]=this.zoom??this.domain,x=a+((e.clientX-r.left)/r.width*w-58)/(w-80)*(b-a);this.tip.hidden=false;this.tip.replaceChildren();const xrow=document.createElement('div');xrow.textContent=x.toFixed(3)+' '+this.xlabel;this.tip.append(xrow);const ylo=Number(this.host.dataset.ymin),yhi=Number(this.host.dataset.ymax),height=this.svg.viewBox.baseVal.height,mouseY=yhi-((e.clientY-r.top)/r.height*height-16)/(height-54)*(yhi-ylo);let nearest=null;for(const line of this.lines){let lo=0,hi=line.x.length-1;while(hi-lo>1){const mid=(lo+hi)>>1;if(line.x[mid]<x)lo=mid;else hi=mid;}const i=Math.abs(line.x[lo]-x)<Math.abs(line.x[hi]-x)?lo:hi,value=line.y[i];if(Number.isFinite(value)&&(!nearest||Math.abs(value-mouseY)<nearest.distance))nearest={line,value,distance:Math.abs(value-mouseY)};}if(nearest){const row=document.createElement('div'),label=document.createElement('span');label.textContent=nearest.line.label??this.label;row.append(label,document.createTextNode(': '+Number(nearest.value.toPrecision(5))));this.tip.append(row);}this.tip.style.left=Math.min(r.width-130,Math.max(0,e.clientX-r.left))+'px';}});
  this.svg.addEventListener('pointerleave',()=>this.tip.hidden=true);
  this.svg.addEventListener('dblclick',()=>this.reset());
  this.resizeObserver=new ResizeObserver(()=>this.draw());this.resizeObserver.observe(host);
 }
 setMode(mode){this.mode=mode;this.drag=null;this.selection.style.display='none';this.svg.style.cursor=mode==='pan'?'grab':['zoom','range'].includes(mode)?'crosshair':'default';}
 zoomBy(scale,f=.5){if(!this.domain)return;const[a,b]=this.zoom??this.domain,c=a+(b-a)*f;this.zoom=boundedRange([c+(a-c)*scale,c+(b-c)*scale],this.domain);this.draw();}
 reset(){this.zoom=null;this.yRange=null;this.draw();}
 update(lines){this.lines=lines.filter(l=>l?.x?.length&&l.y?.length);let lo=Infinity,hi=-Infinity;for(const l of this.lines){lo=Math.min(lo,l.x[0]);hi=Math.max(hi,l.x.at(-1));}const next=Number.isFinite(lo)&&hi>lo?[lo,hi]:null;if(JSON.stringify(next)!==JSON.stringify(this.domain)){this.zoom=null;this.yRange=null;}this.domain=next;if(this.zoom&&next)this.zoom=boundedRange(this.zoom,next);this.draw();}
 draw(widthOverride){const svg=this.svg,width=widthOverride??Math.max(300,this.host.clientWidth||900),height=widthOverride?230:(this.resizable?Math.max(150,this.host.clientHeight):this.height??230),[left,right,top,bottom]=[58,width-22,16,height-38];svg.setAttribute('viewBox','0 0 '+width+' '+height);const domain=this.zoom??this.domain??[0,1],[xmin,xmax]=domain;let ymin=Infinity,ymax=-Infinity;
  for(const l of this.lines)for(let i=0;i<l.x.length;i++)if(l.x[i]>=xmin&&l.x[i]<=xmax&&Number.isFinite(l.y[i])){ymin=Math.min(ymin,l.y[i]);ymax=Math.max(ymax,l.y[i]);}
  if(!Number.isFinite(ymin)){ymin=-1;ymax=1;}if(ymax===ymin){ymin-=.5;ymax+=.5;}const positive=ymin>=0,pad=(ymax-ymin)*.08,ystep=stepFor(ymax-ymin,4);ymin=positive?0:Math.floor((ymin-pad)/ystep)*ystep;ymax=Math.ceil((ymax+pad)/ystep)*ystep;
  this.fitY.hidden=!this.yRange||!(ymin<this.yRange[0]-1e-10||ymax>this.yRange[1]+1e-10);
  if(this.lines.length){if(!this.yRange)this.yRange=[ymin,ymax];[ymin,ymax]=this.yRange;}
  this.host.dataset.xmin=xmin;this.host.dataset.xmax=xmax;this.host.dataset.ymin=ymin;this.host.dataset.ymax=ymax;
  for(const[k,v]of Object.entries({x:left,y:top,width:right-left,height:bottom-top}))this.clip.setAttribute(k,v);
  const X=x=>left+(x-xmin)/(xmax-xmin)*(right-left),Y=y=>bottom-(y-ymin)/(ymax-ymin)*(bottom-top);
  this.grid.replaceChildren();
  if(this.region){for(const v of this.region)if(v>=xmin&&v<=xmax)this.grid.append(node('line',{x1:X(v),x2:X(v),y1:top,y2:bottom,stroke:'#235b78','stroke-dasharray':'5 4','stroke-width':1.3,'data-fit-boundary':v}));const a=Math.max(xmin,this.region[0]),b=Math.min(xmax,this.region[1]);if(b>a)this.grid.append(node('rect',{x:X(a),y:top,width:X(b)-X(a),height:bottom-top,fill:'#ebf1f4',opacity:.7,'data-fit-region':''}));}
  const xt=ticks(xmin,xmax,width<450?3:6),xs=stepFor(xmax-xmin,width<450?3:6);
  for(const v of xt){const x=X(v),t=node('text',{x,y:height-19,'text-anchor':Math.abs(x-left)<8?'start':Math.abs(x-right)<8?'end':'middle'});t.textContent=tickLabel(v,xs);this.grid.append(t);}
  for(const v of ticks(ymin,ymax,height<130?2:4)){const y=Y(v);this.grid.append(node('line',{x1:left,x2:right,y1:y,y2:y,class:'grid-line',...(v===0?{style:'stroke:#c5d0d7'}:{})}));const t=node('text',{x:48,y:y+4,'text-anchor':'end'});t.textContent=tickLabel(v,stepFor(ymax-ymin,4));this.grid.append(t);}
  const xlabel=node('text',{x:right,y:height-2,'text-anchor':'end'});xlabel.textContent=this.xlabel;this.grid.append(xlabel);
  const present=new Set();
  for(const [index,l] of this.lines.entries()){const id=l.id??index;present.add(id);let path=this.paths.get(id);if(!path){path=node('path',{fill:'none','stroke-width':1.65,'vector-effect':'non-scaling-stroke'});this.paths.set(id,path);this.layer.append(path);}
   let d='',open=false;const stride=Math.max(1,Math.floor(l.x.length/5000));
   for(let i=0;i<l.x.length;i+=stride){const x=l.x[i],y=l.y[i];if(x<xmin||x>xmax||!Number.isFinite(y)){open=false;continue;}d+=(open?'L':'M')+X(x).toFixed(2)+','+Y(y).toFixed(2);open=true;}
   path.setAttribute('stroke-width',l.width??1.45);path.setAttribute('stroke-linejoin','round');path.setAttribute('stroke-linecap','round');path.setAttribute('d',d);path.setAttribute('data-series-id',String(id));path.setAttribute('stroke',l.color??'#087f8c');path.setAttribute('opacity',l.opacity??1);path.setAttribute('stroke-dasharray',l.dash??'');
  }
  for(const[id,p]of this.paths)if(!present.has(id)){p.remove();this.paths.delete(id);}
 }
 toSVG(){this.draw(900);const copy=this.svg.cloneNode(true);this.draw();copy.setAttribute('xmlns',NS);copy.setAttribute('width','1200');copy.setAttribute('height','307');const style=node('style');style.textContent='text{font:12px sans-serif;fill:#526476}.grid-line{stroke:#e5ebef;stroke-width:1}';copy.prepend(style);return new XMLSerializer().serializeToString(copy);}
}
export function download(name,data,type='application/json'){const url=URL.createObjectURL(data instanceof Blob?data:new Blob([data],{type}));const a=document.createElement('a');a.href=url;a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(url),5000);}
