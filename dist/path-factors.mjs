import {spline} from './engine.mjs';

// These are the fixed FEFF scattering functions, not the envelope or the
// complete phase of a fitted chi_j. Use the same Larch-exported splines as
// forward calculation, and never extrapolate outside their FEFF domain.
export function scatteringFactors(path, grid){
 const lo=Math.max(0,path.splines.amp.x[0],path.splines.pha.x[0]);
 const hi=Math.min(path.kmax,path.splines.amp.x.at(-1),path.splines.pha.x.at(-1));
 const k=grid.filter(v=>v>=lo&&v<=hi);
 return {k,amplitude:k.map(v=>spline(path.splines.amp,v)),phase:k.map(v=>spline(path.splines.pha,v))};
}
