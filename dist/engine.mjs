// FEFF/Larch forward path equation, Ei = C3 = C4 = 0.
// FEFF interpolation coefficients are exported from Larch UnivariateSpline.
export function spline(s, q) {
  const x=s.x; let lo=0, hi=x.length-1;
  while(hi-lo>1){const m=(lo+hi)>>1;if(x[m]<=q)lo=m;else hi=m;}
  const t=q-x[lo], c=s.c[lo];
  return ((c[0]*t+c[1])*t+c[2])*t+c[3];
}
export function interp(x,y,v){
  if(v<x[0]||v>x[x.length-1])return NaN;
  let lo=0, hi=x.length-1;
  while(hi-lo>1){const m=(lo+hi)>>1;if(x[m]<=v)lo=m;else hi=m;}
  return y[lo]+(y[hi]-y[lo])*(v-x[lo])/(x[hi]-x[lo]);
}
export function initialState(data){return {s02:0.9,de0:0,groups:Object.fromEntries(data.groups.map(g=>[g.id,{nscale:1,dr:0,sigma2:0.003,enabled:true}]))};}
export function pathChi(path, k, state, group, ktoe){
  const chi=new Float64Array(k.length), valid=new Uint8Array(k.length);
  for(let i=0;i<k.length;i++){
    let en=k[i]*k[i]-state.de0/ktoe;
    valid[i]=en>=0 && en<=path.kmax*path.kmax;
    if(Math.abs(en)<1.5e-6)en=1e-6;
    const q=Math.sign(en)*Math.sqrt(Math.abs(en));
    // Negative q is unsupported for display/FT; compute to match Larch's
    // endpoint convention, then use a separate validity mask.
    const a=spline(path.splines.amp,q), phase=spline(path.splines.pha,q);
    const u=spline(path.splines.rep,q), v=1/spline(path.splines.lam,q);
    const s=group.sigma2, d=group.dr, r=path.reff;
    const corr=d-2*s/r;
    const real=-2*r*v-2*(u*u-v*v)*s-2*v*corr;
    const imaginary=-4*u*v*s+2*q*r+phase+2*u*corr;
    const amplitude=group.amplitude??(state.s02*group.nscale);
    chi[i]=path.degen*amplitude*a*Math.exp(real)*Math.sin(imaginary)/(q*(r+d)**2);
  }
  chi[0]=2*chi[1]-chi[2];
  return {chi,valid};
}
export function forward(data,state,selectedPathIds=[]){
  const n=data.k.length, total=new Float64Array(n), contributions={},pathContributions={};
  const selected=new Set(selectedPathIds);
  let valid=new Uint8Array(n).fill(1);
  for(const g of data.groups)contributions[g.id]=new Float64Array(n);
  for(const p of data.paths){
    const group=state.groups[p.group]; if(!group.enabled){if(selected.has(p.id))pathContributions[p.id]={chi:new Float64Array(n),valid:new Uint8Array(n).fill(1)};continue;}
    const limit=Math.min(p.kmax,data.provenance?.feff_settings?.kmax??Infinity);
    const result=pathChi({...p,kmax:limit},data.k,state,group,data.ktoe);
    if(selected.has(p.id))pathContributions[p.id]=result;
    for(let i=0;i<n;i++){valid[i]&=result.valid[i];total[i]+=result.chi[i];contributions[p.group][i]+=result.chi[i];}
  }
  return {chi:total,valid,contributions,pathContributions};
}
export function transform(data,chi,weight=2,valid=null,rmaxOut=8){
  const n=data.nfft,re=new Float64Array(n),im=new Float64Array(n);
  // A clipped Fourier window is a different comparison. Do not silently
  // replace unsupported model samples by zero while transforming the data whole.
  const supportInvalid=Array.from(data.window).some((w,i)=>w>1e-14&&((valid&&!valid[i])||!Number.isFinite(chi[i])));
  const outside=data.ftConfig&&(data.ftConfig.kmin>=data.ftConfig.kmax||data.ftConfig.kmax+data.ftConfig.dk/2>data.k.at(-1)+1e-8);
  if(supportInvalid||outside){const count=Math.min(n/2,Math.floor(8*n*data.kstep/Math.PI)+1),empty=()=>new Float64Array(count).fill(NaN);return {r:Float64Array.from({length:count},(_,i)=>i*Math.PI/(n*data.kstep)),mag:empty(),re:empty(),im:empty(),valid:false,reason:outside?'Fourier window exceeds the measured k range.':'Fourier window exceeds valid model k after ΔE₀. Adjust k limits or ΔE₀.'};}
  for(let i=0;i<chi.length;i++)re[i]=(!valid||valid[i])?chi[i]*data.k[i]**weight*data.window[i]:0;
  for(let i=1,j=0;i<n;i++){let bit=n>>1;for(;j&bit;bit>>=1)j^=bit;j^=bit;if(i<j){const t=re[i];re[i]=re[j];re[j]=t;}}
  for(let len=2;len<=n;len<<=1){const ang=-2*Math.PI/len,wr0=Math.cos(ang),wi0=Math.sin(ang);
    for(let i=0;i<n;i+=len){let wr=1,wi=0;for(let j=0;j<len/2;j++){
      const a=i+j,b=a+len/2, vr=re[b]*wr-im[b]*wi,vi=re[b]*wi+im[b]*wr;
      re[b]=re[a]-vr;im[b]=im[a]-vi;re[a]+=vr;im[a]+=vi;
      const tr=wr*wr0-wi*wi0;wi=wr*wi0+wi*wr0;wr=tr;
    }}
  }
  const count=Math.min(n/2,Math.floor(rmaxOut*n*data.kstep/Math.PI)+1),scale=data.kstep/Math.sqrt(Math.PI);
  const r=new Float64Array(count),mag=new Float64Array(count),real=new Float64Array(count),imag=new Float64Array(count);
  for(let i=0;i<count;i++){r[i]=i*Math.PI/(n*data.kstep);real[i]=re[i]*scale;imag[i]=im[i]*scale;mag[i]=Math.hypot(real[i],imag[i]);}
  return {r,mag,re:real,im:imag,valid:true};
}
export function energyContribution(data,result){
 const chi=Array.from(result.chi,(v,j)=>result.valid[j]?v:NaN);
 return data.experiment.energy.map(e=>e>=data.experiment.e0+80?interp(data.k,chi,Math.sqrt((e-data.experiment.e0)/data.ktoe)):NaN);
}
export function absorption(data,result){
  const chi=Array.from(result.chi,(v,j)=>result.valid[j]?v:NaN);
  return data.experiment.energy.map((e,i)=> e>=data.experiment.e0+80 ? data.experiment.bkg_norm[i]+interp(data.k,chi,Math.sqrt((e-data.experiment.e0)/data.ktoe)):NaN);
}

// Version 0.7 uses an effective amplitude coefficient; legacy states still work.
export function canonicalState(data, source={}){
  return {de0:source.de0??0,amplitude_mode:source.amplitude_mode??'effective',calibrated_s02:source.calibrated_s02??null,
    groups:Object.fromEntries(data.groups.map(g=>{const s=source.groups?.[g.id]??{};return [g.id,{amplitude:s.amplitude??((source.s02??.9)*(s.nscale??1)),dr:s.dr??0,sigma2:s.sigma2??.003,enabled:s.enabled??true}];}))};
}

// Exact sampled Hanning convention used by Larch ftwindow on a uniform k grid.
export function hanning(k,xmin,xmax,dx=1){
  const n=k.length,step=(k.at(-1)-k[0])/(n-1),eps=1e-4*step,asint=v=>Math.trunc((v+eps)/step);
  let i1=Math.max(0,asint(Math.max(k[0],xmin-dx/2))),i2=Math.max(0,asint(xmin+dx/2+eps));
  let i3=Math.min(n-1,asint(xmax-dx/2-eps)),i4=Math.min(n-1,asint(Math.min(k.at(-1),xmax+dx/2)));
  i2=Math.min(n-1,i2);i1=Math.min(n-1,i1);i3=Math.max(0,i3);i4=Math.max(0,i4);
  if(i2===i1)i1=Math.max(0,i2-1);if(i4===i3)i3=Math.max(i2,i4-1);
  let x1=k[i1],x2=k[i2],x3=k[i3],x4=k[i4];if(x1===x2)x2+=eps;if(x3===x4)x4+=eps;
  const win=new Float64Array(n);for(let i=i2;i<i3;i++)win[i]=1;
  for(let i=i1;i<=i2;i++)win[i]=Math.sin(Math.PI/2*(k[i]-x1)/(x2-x1))**2;
  for(let i=i3;i<=i4;i++)win[i]=Math.cos(Math.PI/2*(k[i]-x3)/(x4-x3))**2;
  return win;
}
export function applyParameters(data,state,input){
  if(!input||typeof input!=='object'||Array.isArray(input))throw Error('Parameters must be an object');
  const allowed=['scope','s02','de0','nscale','dr','sigma2'];
  if(Object.keys(input).some(k=>!allowed.includes(k)))throw Error('Unknown parameter');
  const scope=input.scope??'all',g=data.groups.find(g=>g.id===scope);
  if(scope!=='all'&&!g)throw Error('Unknown path group');
  const drmax=.08*(g?g.reff/data.groups[0].reff:1);
  const limits={s02:[.5,1.2],de0:[-15,15],nscale:[0,2],dr:[-drmax,drmax],sigma2:[0,.02]};
  for(const [key,value]of Object.entries(input))if(key!=='scope'&&(!Number.isFinite(value)||value<limits[key][0]||value>limits[key][1]))throw Error(key+' is outside the allowed range');
  if(input.s02!==undefined)state.s02=input.s02;if(input.de0!==undefined)state.de0=input.de0;
  for(const group of data.groups){if(scope!=='all'&&group.id!==scope)continue;const s=state.groups[group.id];
    if(input.nscale!==undefined&&(scope!=='all'||group.type==='SS'))s.nscale=input.nscale;
    if(input.dr!==undefined)s.dr=input.dr*(scope==='all'?group.reff/data.groups[0].reff:1);
    if(input.sigma2!==undefined)s.sigma2=input.sigma2;
  }
  return state;
}

// Sampled Larch ftwindow conventions, tested against the pinned runtime.
export function ftWindow(k,xmin,xmax,dx=1,name='hanning'){
 if(name==='hanning')return hanning(k,xmin,xmax,dx);
 const n=k.length,step=(k.at(-1)-k[0])/(n-1),eps=1e-4*step,ix=v=>Math.trunc((v+eps)/step);
 let i1=Math.max(0,ix(Math.max(k[0],xmin-dx/2))),i2=Math.max(0,ix(xmin+dx/2+eps)),i3=Math.min(n-1,ix(xmax-dx/2-eps)),i4=Math.min(n-1,ix(Math.min(k.at(-1),xmax+dx/2)));
 i1=Math.min(n-1,i1);i2=Math.min(n-1,i2);i3=Math.max(0,i3);i4=Math.max(0,i4);
 if(i2===i1)i1=Math.max(0,i2-1);if(i4===i3)i3=Math.max(i2,i4-1);
 let [x1,x2,x3,x4]=[k[i1],k[i2],k[i3],k[i4]];if(x1===x2)x2+=eps;if(x3===x4)x4+=eps;
 const w=new Float64Array(n);for(let i=i2;i<i3;i++)w[i]=1;
 if(name==='parzen'||name==='welch'){for(let i=i1;i<=i2;i++)w[i]=name==='parzen'?(k[i]-x1)/(x2-x1):1-((k[i]-x2)/(x2-x1))**2;for(let i=i3;i<=i4;i++)w[i]=name==='parzen'?1-(k[i]-x3)/(x4-x3):1-((k[i]-x3)/(x4-x3))**2;}
 else if(name==='sine'){for(let i=i1;i<=i4;i++)w[i]=Math.sin(Math.PI*(x4-k[i])/(x4-x1));}
 else if(name==='kaiser'){const bessel=x=>{let sum=1,term=1;for(let j=1;j<60;j++){term*=x*x/(4*j*j);sum+=term;if(term<1e-16*sum)break;}return sum;},mid=(x1+x4)/2,half=(x4-x1)/2,den=Math.max(1e-10,bessel(dx)-1);for(let i=0;i<n;i++)w[i]=(bessel(dx*Math.sqrt(Math.max(0,1-((k[i]-mid)/half)**2)))-1)/den;}
 else throw Error('Unsupported Fourier window.');return w;
}
