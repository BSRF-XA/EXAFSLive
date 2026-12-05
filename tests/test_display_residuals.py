import json
import subprocess
import zipfile
from pathlib import Path

import numpy as np
import pytest
from larch.xafs import feffpath, ftwindow, xftf_fast
from fitting import canonical_state
from model import build_model

APP = Path(__file__).resolve().parents[1]

@pytest.mark.parametrize('structure', ['crystal', 'finite'])
def test_display_residuals(structure, tmp_path, record_property):
    with zipfile.ZipFile(APP/'dist/demo/cu-start.exafslive') as archive:
        project = json.loads(archive.read('project.json'))
    record = project['spectra'][0]
    model = project['models'][record['modelId']]['result']
    if structure == 'finite':
        xyz = '5\nCu cluster\nCu 0 0 0\nCu 2.1 .2 .4\nCu -.3 2.3 .1\nCu .3 -.7 2.4\nCu -1.7 -.8 -.6\n'
        model = build_model(dict(structure_text=xyz,format='xyz',absorber_index=1,element='Cu',edge='K',radius=4.8,maximum_paths=24,feff_settings=dict(rpath=4.2,nleg=4,kmax=16)),tmp_path/'feff')
    data={**record['processed'],'paths':model['paths'],'groups':model['groups']}
    state=canonical_state(data)
    state['de0']=1.5
    out=json.loads(subprocess.run(['node',str(APP/'tests/display_bridge.mjs')],input=json.dumps(dict(data=data,state=state)),capture_output=True,text=True,encoding='utf8',check=True).stdout)
    ex=data['experiment']; k=np.array(data['k']); chi=np.zeros_like(k)
    valid=k**2>=state['de0']/data['ktoe']
    for i,p in enumerate(model['paths']):
        file=tmp_path/f'{i}.dat'; file.write_text(p['feff_text'],encoding='utf8')
        g=state['groups'][p['group']]
        path=feffpath(str(file),s02=g['amplitude'],e0=state['de0'],deltar=g['dr'],sigma2=g['sigma2'])
        path._calc_chi(k=k);chi+=path.chi
        valid &= k**2-state['de0']/data['ktoe']<=p['kmax']**2
    energy=np.array(ex['energy'])
    with np.errstate(invalid='ignore'): energy_k=np.sqrt((energy-ex['e0'])/data['ktoe'])
    model_e=ex['bkg_norm']+np.interp(energy_k,k,np.where(valid,chi,np.nan),left=np.nan,right=np.nan)
    model_e[energy<ex['e0']+80]=np.nan
    delta=ex['chi']-chi
    for w,curves in enumerate(out,1):
        win=ftwindow(k,xmin=2.5,xmax=12,dx=1,window='hanning')
        z=xftf_fast(delta*k**w*win,nfft=data['nfft'],kstep=data['kstep'])[:len(curves['re'])]
        refs=dict(norm=ex['norm']-model_e,raw=ex['mu']-(model_e*ex['edge_step']+ex['pre_edge']),k=np.where(valid,delta*k**w,np.nan),re=z.real,im=z.imag)
        for name,ref in refs.items():
            a=np.array(curves[name],dtype=float)
            np.testing.assert_array_equal(np.isfinite(a),np.isfinite(ref))
            err=float(np.nanmax(abs(a-ref)))
            record_property(f'{name}_w{w}',err)
            assert err<1e-8
