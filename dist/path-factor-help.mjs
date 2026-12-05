// Explanatory copy, not a quotation. Definitions: Newville (2001), Table 1;
// Larch 2026.3.1 FeffDatFile._read; FEFF8.5L fdtarr.f.
export const pathFactorHelp = `
<p class="note">These curves describe the selected FEFF reference path. The main plots show its EXAFS contribution χ(k) after applying the model parameters.</p>
<div class="factor-formula" aria-label="FEFF column definitions">
 <div><i>F</i><sub>eff</sub>(<i>k</i>) = <code>mag[feff]</code> × <code>red factor</code></div>
 <div>δ(<i>k</i>) = <code>real[2*phc]</code> + <code>phase[feff]</code></div>
</div>
<h3>Effective scattering amplitude F_eff(k) (Å)</h3><div id="factor-amp"></div>
<h3>FEFF phase shift δ(k) (rad)</h3><div id="factor-phase"></div>
<details class="factor-definitions"><summary>Definitions and sources</summary>
 <p class="note">mag[feff] is the scattering-amplitude magnitude; red factor is the absorbing-atom reduction factor stored by FEFF. Their product is F_eff(k).</p>
 <p class="note">δ(k) is the sum of the central-atom and scattering phase columns. The propagation term 2kR is added when calculating χ(k). The graph uses the phase values stored by FEFF.</p>
 <p class="note">In this application, the amplitude multiplier, or N with fixed S₀² for a single-scattering group, scales χ(k). ΔE₀, ΔR, σ² and the FEFF mean free path also enter that calculation. Adjusting these model parameters leaves the two reference functions unchanged.</p>
 <p class="note">The horizontal axis uses the FEFF energy origin. Curves use cubic-spline interpolation within the available FEFF range; the ΔE₀ shift is applied when calculating χ(k).</p>
 
 <ul>
  <li><a href="https://journals.iucr.org/s/issues/2001/02/00/hi5016/index.html" target="_blank" rel="noopener">Newville (2001): EXAFS analysis using FEFF and FEFFIT · Table 1</a></li>
  <li><a href="https://xraypy.github.io/xraylarch/xafs_feffpaths.html#the-feffdat-group-full-details-of-the-feff-dat-file" target="_blank" rel="noopener">Larch: FEFF path data and the EXAFS equation</a></li>
  <li><a href="https://github.com/xraypy/xraylarch/blob/2026.3.1/larch/xafs/feffdat.py#L235-L244" target="_blank" rel="noopener">Larch 2026.3.1: amplitude and phase definitions</a></li>
  <li><a href="https://github.com/xraypy/feff85exafs/blob/master/src/FF2X/fdtarr.f#L25-L60" target="_blank" rel="noopener">FEFF8.5L: output columns and units</a></li>
 </ul>
</details>`;
