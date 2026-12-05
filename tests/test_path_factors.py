"""Verify the exact arrays displayed/exported by the browser against real FEFF/Larch."""
import json
import subprocess
from pathlib import Path
import numpy as np
import pytest
from larch.xafs import feffpath

ROOT=Path(__file__).resolve().parents[1]

@pytest.mark.parametrize('name',['cu','ni','pt','feo'])
def test_displayed_scattering_factors_match_feff_and_larch(name,tmp_path):
    if name=='cu':
        data=json.loads((ROOT/'dist/data.json').read_text(encoding='utf-8'))
        for p in data['paths']:
            p['feff_text']=(ROOT/'reference/feff'/f"{p['id']}.dat").read_text(encoding='utf-8')
    else:
        data=json.loads((ROOT/f'dist/examples/{name}.json').read_text(encoding='utf-8'))['model']
    references=[]
    for i,p in enumerate(data['paths']):
        file=tmp_path/f'path-{i}.dat';file.write_text(p['feff_text'],encoding='utf-8')
        references.append(feffpath(str(file)))
    # Off-grid evaluations test exported cubic-spline coefficients; native
    # FEFF points also verify amplitude multiplication and phase addition.
    grid=sorted(set([-1,25,*np.linspace(0,20,523),*[float(k) for ref in references for k in ref._feffdat.k]]))
    run=subprocess.run(['node',str(ROOT/'tests/revision_bridge.mjs')],input=json.dumps(dict(factors=data['paths'],grid=grid)),capture_output=True,text=True,encoding='utf-8',check=True)
    result=json.loads(run.stdout)['factors']
    for p,ref,actual in zip(data['paths'],references,result):
        k=np.asarray(actual['k']);f=ref._feffdat
        assert k.min()>=f.k.min() and k.max()<=min(p['kmax'],f.k.max())
        np.testing.assert_allclose(actual['amplitude'],ref.spline_coefs['amp'](k),rtol=2e-12,atol=2e-11)
        np.testing.assert_allclose(actual['phase'],ref.spline_coefs['pha'](k),rtol=2e-12,atol=2e-11)
        native=[i for i,x in enumerate(f.k) if x in actual['k']]
        indices=[actual['k'].index(float(f.k[i])) for i in native]
        np.testing.assert_allclose(np.asarray(actual['amplitude'])[indices],(f.mag_feff*f.red_fact)[native],rtol=2e-12,atol=2e-11)
        np.testing.assert_allclose(np.asarray(actual['phase'])[indices],(f.real_phc+f.pha_feff)[native],rtol=2e-12,atol=2e-11)
