const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
export function threeSpaceFigure(plots,name,t=x=>x){
 let top=42,body='<text x="58" y="25" font-size="16">'+esc(name)+'</text>';
 for(const [key,title,residual]of [['e','Absorption · E','eResidual'],['k','EXAFS · k','kResidual'],['r','Fourier transform · R','residual']]){
  const plot=plots[key],lines=plot.lines.filter(l=>l.label),rows=Math.ceil(lines.length/3);
  body+='<g transform="translate(0,'+top+')"><text x="58" y="16" font-size="14">'+esc(t(title))+'</text>';
  lines.forEach((l,i)=>{const x=58+(i%3)*280,y=38+18*Math.floor(i/3);body+='<line x1="'+x+'" x2="'+(x+24)+'" y1="'+y+'" y2="'+y+'" stroke="'+esc(l.color)+'" stroke-width="2" stroke-dasharray="'+esc(l.dash??'')+'"/><text x="'+(x+30)+'" y="'+(y+4)+'" font-size="10">'+esc(t(l.label))+'</text>';});
  const y=30+rows*18,contents=p=>new DOMParser().parseFromString(p.toSVG(),'image/svg+xml').documentElement.innerHTML;
  body+='<g transform="translate(0,'+y+')">'+contents(plot)+'</g><text x="58" y="'+(y+250)+'" font-size="12">'+esc(t(key==='r'?'Residual · real and imaginary parts':'Residual · experiment − model'))+'</text>';
  if(key==='r')body+='<text x="600" y="'+(y+250)+'" font-size="10" fill="#0072B2">━ '+esc(t('Real part'))+'</text><text x="720" y="'+(y+250)+'" font-size="10" fill="#D55E00">┄ '+esc(t('Imaginary part'))+'</text>';
  body+='<g transform="translate(0,'+(y+260)+')">'+contents(plots[residual])+'</g></g>';
  top+=y+510;
 }
 return '<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="'+Math.ceil((top+10)*4/3)+'" viewBox="0 0 900 '+(top+10)+'"><rect width="900" height="'+(top+10)+'" fill="white"/><style>text{font-family:Arial,"Microsoft YaHei",sans-serif;fill:#243746}</style>'+body+'</svg>';
}
