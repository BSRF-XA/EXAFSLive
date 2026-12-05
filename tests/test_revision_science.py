"""Numerical acceptance against the actual bundled Larch, not duplicate formula tests."""
import copy
import json
import subprocess
from pathlib import Path
import numpy as np
import pytest
from larch.xafs import ftwindow, xftf_fast, feffpath
from fitting import Objective, canonical_state, fit_dataset
from schemas import FitConfig
from processing import process_dataset
from model import build_model

ROOT=Path(__file__).resolve().parents[1]
def bundle(name):
    b=json.loads((ROOT/f'dist/examples/{name}.json').read_text(encoding='utf-8'))
    p,m=b['processed'],b['model']
    return {**p,'paths':m['paths'],'groups':m['groups'],'metadata':{**p['metadata'],**m['metadata']},'provenance':{**p['provenance'],**m['provenance']}}
def bridge(payload):
    p=subprocess.run(['node',str(ROOT/'tests/revision_bridge.mjs')],input=json.dumps(payload),capture_output=True,text=True,encoding='utf-8',check=True)
    return json.loads(p.stdout)

def test_all_window_weights_match_larch():
    k=.05*np.arange(321);chi=np.exp(-.02*k*k)*np.sin(4.1*k+.3)
    cases=[dict(window=w,kweight=kw,dk=dk,kmin=2.53,kmax=13.17) for w in ['hanning','parzen','welch','sine','kaiser'] for kw in [1,2,3] for dk in [.3,1,3]]
    outputs=bridge(dict(k=k.tolist(),chi=chi.tolist(),windows=cases))['windows']
    for c,o in zip(cases,outputs):
        win=ftwindow(k,xmin=c['kmin'],xmax=c['kmax'],dx=c['dk'],window=c['window'])
        assert np.max(np.abs(win-o['window']))<2e-12,c
        ref=xftf_fast(chi*k**c['kweight']*win,nfft=2048,kstep=.05)[:len(o['re'])]
        assert np.max(np.abs(ref-(np.array(o['re'])+1j*np.array(o['im']))))<2e-10,c

@pytest.mark.parametrize('name',['ni','pt','feo'])
def test_slider_equation_and_sigma2_phase_match_larch(name,tmp_path):
    data=bundle(name);k=np.array(data['k'])
    states=[dict(de0=e,amplitude=.83,dr=d,sigma2=s) for e,d,s in [(0,0,.001),(0,0,.008),(3.2,.021,.0048),(-4,-.03,.012)]]
    out=bridge(dict(data=data,states=states))['models']
    for case,actual in zip(states,out):
        truth=np.zeros(len(k));valid=np.array(actual['valid'],bool)&(k>1)
        for i,p in enumerate(data['paths']):
            f=tmp_path/f'p{i}.dat';f.write_text(p['feff_text'],encoding='utf-8')
            ref=feffpath(str(f));ref._calc_chi(k=k,s02=case['amplitude'],e0=case['de0'],deltar=case['dr'],sigma2=case['sigma2'])
            assert np.max(np.abs(ref.chi[valid]-np.array(actual['paths'][p['id']])[valid]))<1e-10,(name,p['id'],case)
            truth+=ref.chi
        assert np.max(np.abs(truth[valid]-np.array(actual['chi'])[valid]))<1e-10
    # A damping-only update is demonstrably different from the full FEFF equation.
    p=data['paths'][0]['id'];a=np.array(out[0]['paths'][p]);b=np.array(out[1]['paths'][p]);use=(k>3)&(k<12)
    assert np.max(np.abs((b-a*np.exp(-2*k*k*.007))[use]))>1e-5

def test_coordination_recovery_with_calibrated_s02(tmp_path):
    d=bundle('ni');p=copy.deepcopy(d['paths'][0]);g=copy.deepcopy(next(g for g in d['groups'] if g['id']==p['group']));d.update(paths=[p],groups=[g])
    k=np.array(d['k']);f=tmp_path/'truth.dat';f.write_text(p['feff_text'],encoding='utf-8');ref=feffpath(str(f))
    ref._calc_chi(k=k,s02=8.4*.84/g['degen'],e0=3.2,deltar=.021,sigma2=.0048)
    d['experiment']['chi']=ref.chi.tolist();d['experiment']['epsilon_k']=1e-4
    specs=[dict(role=role,scope=scope,value=v,minimum=lo,maximum=hi,vary=True) for role,scope,v,lo,hi in [('coordination',g['id'],10,0,24),('de0','all',0,-10,10),('dr','all',0,-.08,.08),('sigma2','all',.003,0,.02)]]
    cfg=dict(algorithm='local',calibrated_s02=.84,budget_seconds=30)
    result=fit_dataset(d,dict(parameters=specs,config=cfg),tmp_path/'fit')
    assert result['converged'];values={p['role']:p['value'] for p in result['parameters']}
    assert values['coordination']==pytest.approx(8.4,abs=1e-5)
    assert values['sigma2']==pytest.approx(.0048,abs=1e-7)
    assert result['groups'][0]['coordination']==pytest.approx(8.4,abs=1e-5)
    with pytest.raises(ValueError,match='calibrated'):
        Objective(d,None,specs,FitConfig(),tmp_path/'uncalibrated')
    amplitude=dict(role='amplitude',scope='all',value=.9,minimum=0,maximum=2,vary=False)
    with pytest.raises(ValueError,match='not both'):
        Objective(d,None,[*specs,amplitude],FitConfig.parse(cfg),tmp_path/'ambiguous')

def test_excluded_point_cannot_change_repeat_noise():
    d=bundle('ni');raw={k:copy.deepcopy(d['experiment'][k]) for k in ['energy','mu']};n=len(raw['energy'])
    raw['mask']=[True]*n;raw['mask'][200]=False
    repeats=[copy.deepcopy(raw) for _ in range(3)];rng=np.random.default_rng(44)
    for r in repeats:r['mu']=(np.array(r['mu'])+rng.normal(0,1e-4,n)).tolist();r.pop('mask')
    payload=dict(spectrum=raw,repeat_spectra=repeats,element='Ni',processing=d['provenance']['preprocessing'])
    a=process_dataset(payload);payload=copy.deepcopy(payload)
    payload['repeat_spectra'][0]['mu'][200]+=1000
    b=process_dataset(payload)
    assert np.allclose(a['experiment']['chi'],b['experiment']['chi'],atol=1e-13,rtol=0)
    assert np.allclose(a['experiment']['epsilon_k'],b['experiment']['epsilon_k'],atol=1e-13,rtol=0)

@pytest.mark.parametrize('filename,periodic',[('Cu_fcc.cif',True),('ZnN4_cluster.xyz',False)])
def test_actual_feff_cell_and_finite_cluster(filename,periodic,tmp_path):
    result=build_model(dict(structure_text=(ROOT/'examples'/filename).read_text(),format=filename.split('.')[-1],absorber_index=1,edge='K',radius=4.8,maximum_paths=5,feff_settings=dict(nleg=4,rpath=4.8,kmax=16)),tmp_path)
    env=result['local_environment']
    assert env['periodic']==periodic
    if periodic:assert np.linalg.det(env['cell'])>0
    else:assert env['cell'] is None
    assert np.max(np.linalg.norm(env['relative_positions'],axis=1))<=4.8+1e-8
    assert 1<=len(result['paths'])<=5
    assert len(result['provenance']['feff_execution'])==6
