// This display statistic is defined by EXAFS Live's path-metrics.mjs.
// MathML is rendered locally by the browser, including on an offline machine.
export function installPathRmsHelp(){
 const tip=document.createElement('div');tip.id='path-rms-tooltip';tip.className='rms-tooltip';tip.role='tooltip';tip.hidden=true;document.body.append(tip);
 let active=null;
 const hide=()=>{tip.hidden=true;active?.removeAttribute('aria-describedby');active=null;};
 const show=target=>{
  if(!target)return;active=target;target.removeAttribute('title');target.setAttribute('aria-describedby',tip.id);
  const zh=document.querySelector('#language')?.value==='zh';
  tip.innerHTML='<strong>'+(zh?'路径信号均方根':'Path signal RMS')+'</strong>'+`<math display="block" xmlns="http://www.w3.org/1998/Math/MathML" aria-label="RMS j equals square root of mean squared k weighted path chi"><msub><mi>RMS</mi><mi>j</mi></msub><mo>=</mo><msqrt><mrow><mfrac><mn>1</mn><mi>M</mi></mfrac><munderover><mo>∑</mo><mrow><mi>i</mi><mo>=</mo><mn>1</mn></mrow><mi>M</mi></munderover><msup><mrow><mo>[</mo><msubsup><mi>k</mi><mi>i</mi><mi>w</mi></msubsup><msub><mi>χ</mi><mi>j</mi></msub><mo>(</mo><msub><mi>k</mi><mi>i</mi></msub><mo>)</mo><mo>]</mo></mrow><mn>2</mn></msup></mrow></msqrt></math>`+
   '<div>'+(zh?'在当前傅里叶变换 k 区间内，对加权路径信号求均方根。M 为该区间的采样点数，w 为所选 k 权重指数。':'Root mean square of the weighted path signal within the current Fourier-transform k interval. M is the sample count in that interval; w is the selected k-weight exponent.')+'</div>';
  tip.hidden=false;const r=target.getBoundingClientRect();tip.style.left=Math.max(12,Math.min(r.right-tip.offsetWidth,innerWidth-tip.offsetWidth-12))+'px';tip.style.top=Math.max(12,Math.min(r.bottom+8,innerHeight-tip.offsetHeight-12))+'px';
 };
 const match=e=>e.target.closest?.('#path-rms-heading,[data-rms]');
 document.addEventListener('pointerover',e=>{const target=match(e);if(target&&target!==active)show(target);});
 document.addEventListener('pointermove',e=>{const target=match(e);if(target&&tip.hidden)show(target);});
 document.addEventListener('pointerout',e=>{if(active?.contains(e.target)&&!active.contains(e.relatedTarget))hide();});
 document.addEventListener('focusin',e=>show(match(e)));
 document.addEventListener('focusout',e=>{if(active?.contains(e.target))hide();});
 document.addEventListener('keydown',e=>{if(e.key==='Escape')hide();});
 document.addEventListener('scroll',hide,true);
 document.querySelector('#language')?.addEventListener('change',()=>{if(active)show(active);});
}
