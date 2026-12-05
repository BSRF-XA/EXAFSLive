from copy import deepcopy
from pathlib import Path
import json
import numpy as np
import pytest
from fitting import Objective, canonical_state, fit_dataset
from schemas import FitConfig
from processing import process_dataset
from model import build_model, run_feff_checked, cache_valid, feff_programs
from common import digest, dump

ROOT=Path(__file__).resolve().parents[1]

def nickel():
    bundle=json.loads((ROOT/'dist/examples/ni.json').read_text())
    p,m=bundle['processed'],bundle['model']
    return {**p,**{k:m[k] for k in ('paths','groups')},'metadata':{**p['metadata'],**m['metadata']},'provenance':{**p['provenance'],**m['provenance']}}

def test_fit_honors_requested_feff_coverage(tmp_path):
    data=nickel();data['provenance']['feff_settings']['kmax']=8
    with pytest.raises(ValueError,match='FEFF'):
        Objective(data,None,None,FitConfig(),tmp_path)

@pytest.mark.parametrize('field,value',[('ktoe',1),('kstep',.1),('nfft',1024)])
def test_fit_rejects_mismatched_numerical_conventions(tmp_path,field,value):
    data=nickel();data[field]=value
    with pytest.raises(ValueError,match='KTOE'):
        Objective(data,None,None,FitConfig(),tmp_path)

def test_report_masks_nonphysical_shifted_k_but_preserves_experiment(tmp_path):
    result=fit_dataset(nickel(),dict(config=dict(algorithm='local',budget_seconds=20)),tmp_path)
    curves=result['curves'];mask=curves['valid_k']
    assert not all(mask) and result['state']['de0']>0
    assert all(x is None for x,ok in zip(curves['chi'],mask) if not ok)
    assert all(x is None for x,ok in zip(curves['residual_k'],mask) if not ok)
    assert all(np.isfinite(curves['chi_data']))

def test_failed_feff_module_stops_the_chain(tmp_path,monkeypatch):
    from types import SimpleNamespace
    calls=[]
    def failed(*args,**kwargs):
        calls.append(args)
        return SimpleNamespace(returncode=2)
    monkeypatch.setattr('model.subprocess.run',failed)
    programs=[dict(module=m,path='unused.exe',sha256='test') for m in ['pot','xsph']]
    with pytest.raises(RuntimeError,match='pot failed'):
        run_feff_checked(tmp_path,programs)
    assert len(calls)==1 and (tmp_path/'feffrun_pot.log').exists()

def test_bundled_feff_executables_resolve():
    programs=feff_programs()
    assert len(programs)==6
    assert all(Path(p['path']).is_file() and len(p['sha256'])==64 for p in programs)

def test_corrupted_feff_cache_is_not_reused(tmp_path):
    (tmp_path/'feff0001.dat').write_text('reference')
    dump(tmp_path/'complete.json',dict(input_sha256='key',files={'feff0001.dat':digest('reference')}))
    assert cache_valid(tmp_path,'key')
    (tmp_path/'feff0001.dat').write_text('corrupted')
    assert not cache_valid(tmp_path,'key')

@pytest.mark.parametrize('field,value',[('absorber_index',1.5),('maximum_paths',2.5)])
def test_structure_integer_settings_not_silently_truncated(tmp_path,field,value):
    payload=dict(structure_text=(ROOT/'dist/examples/Ni_fcc.cif').read_text(),format='cif',absorber_index=1,edge='K',radius=4.8,maximum_paths=7)
    payload[field]=value
    with pytest.raises(ValueError,match='integer'):
        build_model(payload,tmp_path)

def test_preprocessing_permutation_duplicates_and_mask():
    data=nickel();raw={'energy':data['experiment']['energy'],'mu':data['experiment']['mu']}
    p={'spectrum':raw,'element':'Ni','edge':'K'};ref=process_dataset(p)
    n=len(raw['energy']);rng=np.random.default_rng(38);order=rng.permutation(n)
    mod={key:np.asarray(value)[order].tolist() for key,value in raw.items()}
    mod['energy']+=raw['energy'][:5]+[raw['energy'][10]];mod['mu']+=raw['mu'][:5]+[1e8]
    mod['mask']=[True]*(n+5)+[False]
    out=process_dataset({**p,'spectrum':mod})
    assert np.allclose(out['experiment']['chi'],ref['experiment']['chi'],atol=1e-12,rtol=0)
    assert out['provenance']['preprocessing']['excluded_points']==1
    assert out['provenance']['preprocessing']['repeated_energies_averaged']==5

def test_energy_shift_and_e0_covary_without_changing_exafs():
    data=nickel();raw={k:data['experiment'][k] for k in ('energy','mu')}
    cfg=deepcopy(data['provenance']['preprocessing']);ref=process_dataset(dict(spectrum=raw,element='Ni',processing=cfg))
    cfg.update(energy_shift=4.2,e0=cfg['e0']+4.2)
    shifted=process_dataset(dict(spectrum=raw,element='Ni',processing=cfg))
    assert np.allclose(shifted['experiment']['chi'],ref['experiment']['chi'],atol=2e-8,rtol=0)
