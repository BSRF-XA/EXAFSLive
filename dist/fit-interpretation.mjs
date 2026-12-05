const sourceLabels={fixed:'Fixed',structure_fixed:'Reference structure',group_fitted:'Group fit',shared_constraint:'Shared constraint',excluded:'Excluded from model'};
const quantity=(g,key,value)=>num(value)+(g.parameter_sources?.[key]?' <small class="parameter-source">'+sourceLabels[g.parameter_sources[key]]+'</small>':'');
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const num=v=>Number.isFinite(v)?Number(v.toPrecision(5)).toString():'Not recorded';

export function groupInterpretation(f){
 const groups=f.groups??[],s02=f.config?.calibrated_s02;
 const label=g=>'<span>Path group '+(groups.indexOf(g)+1)+'</span>'+(g.chemical?' · '+esc(g.chemical):'')+(g.enabled===false?' · <span>Excluded from model</span>':'');
 const table=(headers,rows)=>'<div class="scroll-table"><table><thead><tr>'+headers.map(h=>'<th>'+h+'</th>').join('')+'</tr></thead><tbody>'+rows.join('')+'</tbody></table></div>';
 const ss=groups.filter(g=>g.type==='SS'),ms=groups.filter(g=>g.type==='MS');
 let html='<section class="structural-interpretation"><h3>Structural interpretation</h3>';
 if(ss.length){
  html+='<h4>Single-scattering groups</h4><p class="note">N is the mean number of neighbors represented by each single-scattering group.</p>';
  html+=table(['Shell / path group','Coordination number N','R (Å)','σ² (Å²)'],ss.map(g=>'<tr><td>'+label(g)+'</td><td>'+(g.enabled===false?'<span>Not evaluated — group excluded</span>':!s02?'<span>Not determined — fix S₀²</span>':Number.isFinite(g.coordination)?quantity(g,'coordination',g.coordination):'<span>Not recorded</span>')+'</td><td>'+quantity(g,'distance',g.reff)+'</td><td>'+quantity(g,'sigma2',g.sigma2)+'</td></tr>'));
  html+=s02?'<p class="note"><span>Fixed S₀²</span> = '+num(s02)+' · <span>'+({assumed:'Assumed value',reference:'Reference calibration supplied by the user',unspecified:'Value source not recorded'}[f.config.s02_basis??'unspecified'])+'</span></p>':'<p class="note">Fix S₀² to report coordination numbers.</p>';
 }
 if(ms.length){
  html+='<h4>Multiple-scattering paths</h4><p class="note">A scales the contribution of each multiple-scattering path group.</p>';
  html+=table(['Path group','Amplitude multiplier A','Effective half-path length R (Å)','σ² (Å²)'],ms.map(g=>'<tr><td>'+label(g)+'</td><td>'+quantity(g,'amplitude',g.amplitude_multiplier??g.effective_amplitude)+'</td><td>'+quantity(g,'distance',g.reff)+'</td><td>'+quantity(g,'sigma2',g.sigma2)+'</td></tr>'));

 }
 return html+'</section>';
}
