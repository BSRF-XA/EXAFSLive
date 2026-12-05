import copy
import json
import subprocess
from pathlib import Path
import numpy as np
import pytest
from larch import Group
from larch.xafs import feffpath, xftf, feffit_dataset, feffit_transform
from lmfit import Parameters
from fitting import Objective, canonical_state, fit_dataset
from schemas import FitConfig
from fit_scope import interval_analysis

ROOT=Path(__file__).resolve().parents[1]

def specs(data, state):
    g=data['groups'][0]
    return [dict(role='de0',scope='all',value=0,minimum=-10,maximum=10,vary=True),
            dict(role='coordination',scope=g['id'],value=g['degen'],minimum=0,maximum=g['degen']*2,vary=True),
            dict(role='dr',scope='all',value=0,minimum=-.06,maximum=.06,vary=True),
            dict(role='sigma2',scope='all',value=.003,minimum=0,maximum=.02,vary=True)]

def config(data, **kw):
    return dict(algorithm='local',calibrated_s02=.9,fit_groups=[data['groups'][0]['id']],rmin=1.6,rmax=2.8,**kw)

def independent_paths(data,state,folder):
    out=[]
    for i,p in enumerate(data['paths']):
        f=folder/f'independent-{i}.dat';f.write_text(p['feff_text'],encoding='utf-8')
        g=state['groups'][p['group']]
        out.append(feffpath(str(f),s02=g['amplitude']*p.get('model_weight',1),e0=state['de0'],deltar=g['dr'],sigma2=g['sigma2']))
    return out

@pytest.mark.parametrize('rmax',[2.6,2.8,3.2])
def test_selected_scope_matches_independent_larch_residual(dataset,tmp_path,rmax):
    state=canonical_state(dataset);cfg=config(dataset);cfg['rmax']=rmax
    obj=Objective(dataset,state,specs(dataset,state),FitConfig.parse(cfg),tmp_path/'objective')
    x=obj.x0.copy();x[0]=.56;x[1]=.42;x[2]=.59;x[3]=.2
    final,_=obj.state_at(x)
    for g in dataset['groups'][1:]:assert final['groups'][g['id']]==state['groups'][g['id']]
    assert final['de0']!=state['de0']
    paths=independent_paths(dataset,final,tmp_path)
    trans=feffit_transform(kmin=2.5,kmax=13,dk=1,kweight=2,window='hanning',rmin=1.6,rmax=rmax,fitspace='r',nfft=2048,kstep=.05)
    exp=Group(k=np.array(dataset['k']),chi=np.array(dataset['experiment']['chi']))
    oracle=feffit_dataset(data=exp,paths=paths,transform=trans,refine_bkg=False)
    pars=Parameters();oracle.prepare_fit(pars)
    assert obj.residual(x)==pytest.approx(oracle._residual(pars),rel=2e-9,abs=2e-8)
    assert len(obj.dataset.pathlist)==len(dataset['paths'])

def test_backend_rejects_out_of_scope_parameter(dataset,tmp_path):
    state=canonical_state(dataset);ss=specs(dataset,state)
    distant=next(g for g in dataset['groups'][1:] if g['type']=='SS')
    ss.append(dict(role='coordination',scope=distant['id'],value=distant['degen'],minimum=0,maximum=distant['degen']*2,vary=True))
    with pytest.raises(ValueError,match='outside the selected fit groups'):
        Objective(dataset,state,ss,FitConfig.parse(config(dataset)),tmp_path)

@pytest.mark.parametrize('groups',[[],['missing'],['g1','g1']])
def test_invalid_group_selection(dataset,tmp_path,groups):
    cfg=config(dataset);cfg['fit_groups']=groups
    with pytest.raises(ValueError,match='Select at least one'):
        Objective(dataset,None,None,FitConfig.parse(cfg),tmp_path)

def test_fourier_peak_selection_and_metrics_against_larch(dataset,tmp_path):
    state=canonical_state(dataset)
    configs=[dict(kmin=2.5,kmax=13,dk=1,window=w,kweight=kw,rmin=lo,rmax=hi)
             for w in ('hanning','parzen','kaiser') for kw in (1,2,3) for lo,hi in ((1.6,2.8),(1,5.8))]
    result=json.loads(subprocess.run(['node',str(ROOT/'tests/range_bridge.mjs')],input=json.dumps(dict(data=dataset,state=state,configs=configs)),capture_output=True,text=True,encoding='utf-8',check=True).stdout)
    chi={g['id']:np.zeros(len(dataset['k'])) for g in dataset['groups']}
    for p,item in zip(independent_paths(dataset,state,tmp_path),dataset['paths']):
        p._calc_chi(k=np.array(dataset['k']));chi[item['group']]+=p.chi
    for cfg,out in zip(configs,result['results']):
        expected=[]
        for g,m in zip(dataset['groups'],out['metrics']):
            ft=Group();xftf(dataset['k'],chi[g['id']],group=ft,**{k:cfg[k] for k in ('kmin','kmax','dk','kweight','window')},nfft=2048,kstep=.05,rmax_out=100)
            peak=float(ft.r[np.argmax(ft.chir_mag)])
            step=np.pi/(2048*.05);lo=int(.01+cfg['rmin']/step);hi=int(.01+cfg['rmax']/step)
            rms=np.sqrt(np.mean(abs(ft.chir[lo:hi])**2))
            assert m['peak']==pytest.approx(peak,abs=1e-12)
            assert m['rms']==pytest.approx(rms,abs=2e-9)
            if cfg['rmin']<=peak<=cfg['rmax']:expected.append(g['id'])
        assert out['groups']==expected
    assert result['manual']==[dataset['groups'][-1]['id']] and result['stable']
    first=result['results'][0]['groups']
    assert dataset['groups'][0]['id'] in first and len(first)<len(dataset['groups'])

@pytest.mark.parametrize('seed',[4,8,15])
def test_first_shell_recovery_and_fixed_outer_shells(dataset,tmp_path,seed):
    state=canonical_state(dataset);s=specs(dataset,state);cfg=config(dataset)
    obj=Objective(dataset,state,s,FitConfig.parse(cfg),tmp_path/'truth')
    truth=obj.x0.copy();truth[:]=[.61,.41,.58,.21]
    target,_=obj.state_at(truth)
    chi=np.zeros(len(dataset['k']))
    for p in independent_paths(dataset,target,tmp_path):p._calc_chi(k=np.array(dataset['k']));chi+=p.chi
    dataset['experiment']['chi']=chi.tolist();dataset['experiment']['epsilon_k']=.0001
    rng=np.random.default_rng(seed)
    for param in s:param['value']=param['minimum']+rng.uniform(.25,.65)*(param['maximum']-param['minimum'])
    out=fit_dataset(dataset,dict(state=state,parameters=s,config=cfg),tmp_path/'fit')
    assert out['converged'] and out['statistics']['rfactor']<1e-12
    assert out['state']['de0']==pytest.approx(target['de0'],abs=1e-4)
    first=dataset['groups'][0]['id']
    assert out['state']['groups'][first]['amplitude']==pytest.approx(target['groups'][first]['amplitude'],abs=1e-5)
    for g in out['groups'][1:]:
        assert out['state']['groups'][g['id']]==state['groups'][g['id']]
        assert set(g['parameter_sources'].values())=={'fixed'}
    assert out['groups'][0]['parameter_sources']['coordination']=='group_fitted'
    assert out['groups'][0]['parameter_sources']['distance']=='shared_constraint'
    assert out['interval_analysis']['numerical_rank']==4
    assert len(out['interval_analysis']['sensitivity'])==4

def test_collinear_group_amplitudes_have_reduced_numerical_rank(dataset,tmp_path):
    data=copy.deepcopy(dataset);g=copy.deepcopy(data['groups'][0]);g['id']='copy';data['groups']=[data['groups'][0],g]
    first=[p for p in data['paths'] if p['group']==data['groups'][0]['id']]
    duplicates=copy.deepcopy(first)
    for p in duplicates:p['id']='copy_'+p['id'];p['group']='copy'
    data['paths']=first+duplicates
    pars=[dict(role='amplitude',scope=g['id'],value=.9,minimum=0,maximum=2,vary=True) for g in data['groups']]
    obj=Objective(data,None,pars,FitConfig(),tmp_path)
    assert interval_analysis(obj,obj.x0)['numerical_rank']==1


@pytest.mark.parametrize('seed',[6,12,27])
def test_finite_disordered_single_site_scope(dataset,tmp_path,seed):
    from model import build_model
    structure = "7\nFinite disordered Cu cluster\nCu .3 -.2 .4\nCu 2.38 .11 .69\nCu -1.61 .43 .18\nCu .72 2.21 .06\nCu -.31 -2.36 .92\nCu .44 .19 2.73\nCu 1.28 -.81 -1.92\n"
    model=build_model(dict(structure_text=structure,format='xyz',element='Cu',edge='K',absorber_index=1,
                           radius=4.8,maximum_paths=24,feff_settings=dict(nleg=4,rpath=4.2,kmax=16)),tmp_path/'cache')
    data={**dataset,**model};state=canonical_state(data);cfg=config(data);cfg.update(kmax=12.5,rmin=.9,rmax=2.3)
    pars=specs(data,state);obj=Objective(data,state,pars,FitConfig.parse(cfg),tmp_path/'truth')
    truth=obj.x0.copy();truth[:]=[.53,.47,.55,.19];target,_=obj.state_at(truth)
    chi=np.zeros(len(data['k']))
    for p in independent_paths(data,target,tmp_path):p._calc_chi(k=np.array(data['k']));chi+=p.chi
    data['experiment']['chi']=chi.tolist();data['experiment']['epsilon_k']=1e-4
    rng=np.random.default_rng(seed)
    for par in pars:par['value']=par['minimum']+rng.uniform(.35,.6)*(par['maximum']-par['minimum'])
    result=fit_dataset(data,dict(state=state,parameters=pars,config=cfg),tmp_path/'fit')
    assert result['statistics']['rfactor']<1e-10
    assert result['state']['de0']==pytest.approx(target['de0'],abs=2e-4)
    for g in data['groups'][1:]:assert result['state']['groups'][g['id']]==state['groups'][g['id']]
