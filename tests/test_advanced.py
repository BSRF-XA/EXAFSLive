import copy
import io
import json
import time
from zipfile import ZipFile
import numpy as np
import pytest
from larch.xafs import feffit
from larch import Group
from fitting import Objective, canonical_state, default_specs, fit_dataset
from schemas import FitConfig
from processing import process_dataset
from projects import pack, unpack
from common import dump, read_json
from jobs import JobQueue
from test_fitting import synthetic


def test_matches_independent_larch_fit(dataset, tmp_path):
    data = synthetic(dataset, tmp_path, True)
    result = fit_dataset(data, dict(config=dict(algorithm='local', budget_seconds=30)), tmp_path/'ours')
    reference = Objective(data, None, None, FitConfig(), tmp_path/'reference')
    fit = feffit(Group(**{s.name: reference.params[s.name] for s in reference.specs}), [reference.dataset], max_nfev=3000)
    for p in result['parameters']:
        assert p['value'] == pytest.approx(fit.params[p['name']].value, abs=2e-5)
        assert p['stderr'] == pytest.approx(fit.params[p['name']].stderr, rel=.03)
    for ours, theirs in [('rfactor','rfactor'),('chi_square','chi_square'),('reduced_chi_square','chi2_reduced')]:
        assert result['statistics'][ours] == pytest.approx(getattr(fit,theirs), rel=.002)


def test_bayesian_search_runs_and_retains_local_baseline(dataset, tmp_path):
    # Test Bayesian execution independently of machine load. Time-limit behavior
    # is verified separately by test_short_budget_is_not_convergence.
    import botorch
    stages=[]
    result=fit_dataset(synthetic(dataset,tmp_path,True),
                       dict(config=dict(algorithm='hybrid',budget_seconds=0,max_evaluations=18)),
                       tmp_path/'fit',progress=lambda v:stages.append(v.get('message','')))
    assert result['algorithm']=='hybrid',result['diagnostics']
    assert any('Bayesian' in s for s in stages)
    assert result['statistics']['best_objective'] <= result['statistics']['initial_objective']
    assert result['search_details']['bayesian_evaluations']>0
    assert not any('fallback' in s.lower() for s in result['diagnostics'])


def test_boundary_errors_are_not_fabricated(dataset,tmp_path):
    data=synthetic(dataset,tmp_path)
    specs=default_specs(data,canonical_state(data))
    for s in specs:
        if s['role']=='amplitude':
            s.update(value=.4,maximum=.5)
    result=fit_dataset(data,dict(parameters=specs,config=dict(algorithm='local',budget_seconds=10)),tmp_path/'fit')
    assert any(p['at_bound'] for p in result['parameters'])
    assert result['covariance'] is None
    assert all(p['stderr'] is None for p in result['parameters'])


def test_degenerate_paths_report_unidentifiability(dataset,tmp_path):
    data=copy.deepcopy(dataset)
    p=copy.deepcopy(data['paths'][0])
    g=copy.deepcopy(next(g for g in data['groups'] if g['id']==p['group']))
    g['id']='gA';p['group']='gA'
    p2=copy.deepcopy(p);p2['id']='duplicate';p2['group']='gB'
    g2=copy.deepcopy(g);g2['id']='gB'
    data['paths']=[p,p2];data['groups']=[g,g2]
    data=synthetic(data,tmp_path,True)
    state=canonical_state(data)
    specs=default_specs(data,state,dict(amplitude=False,dr=True,sigma2=True))
    result=fit_dataset(data,dict(state=state,parameters=specs,config=dict(algorithm='local',budget_seconds=10)),tmp_path/'fit')
    assert result['covariance'] is None or any('correlation' in s.lower() for s in result['diagnostics'])
    assert any('singular' in s.lower() or 'rank' in s.lower() or 'correlation' in s.lower() for s in result['diagnostics'])


def test_short_budget_is_not_convergence(dataset,tmp_path):
    import botorch
    result=fit_dataset(dataset,dict(config=dict(algorithm='hybrid',budget_seconds=2,max_evaluations=200)),tmp_path)
    assert result['elapsed_seconds']<5
    assert result['termination']=='budget_exhausted'
    assert not result['converged']


def test_independent_preprocessing_and_repeat_noise(dataset):
    exp=dataset['experiment']
    raw=dict(energy=exp['energy'],mu=exp.get('mu',exp['norm']))
    result=process_dataset(dict(spectrum=raw,element='Cu'))
    assert result['paths']==[] and result['groups']==[]
    assert np.isfinite(result['experiment']['chi']).all()
    other=copy.deepcopy(raw)
    other['mu']=(np.asarray(raw['mu'])+np.random.default_rng(7).normal(0,1e-4,len(raw['mu']))).tolist()
    result=process_dataset(dict(spectrum=raw,repeat_spectra=[raw,other],element='Cu'))
    assert np.all(np.asarray(result['experiment']['epsilon_k'])>0)
    assert 'repeat' in result['experiment']['noise_source']


def test_wrong_edge_and_mask_rejected(dataset):
    exp=dataset['experiment']
    raw=dict(energy=exp['energy'],mu=exp.get('mu',exp['norm']))
    with pytest.raises(ValueError,match='cover'):
        process_dataset(dict(spectrum=raw,element='Fe',edge='K'))
    raw['mask']=[False]*len(raw['energy'])
    with pytest.raises(ValueError,match='50'):
        process_dataset(dict(spectrum=raw,element='Cu'))


def test_project_roundtrip_and_archive_rejection():
    project=dict(schema_version=1,spectra=[dict(id='one',name='Example',raw=dict(energy=[1,2],mu=[3,4]))])
    assert unpack(pack(project))==project
    bad=io.BytesIO()
    with ZipFile(bad,'w') as z:
        z.writestr('../project.json','{}')
    with pytest.raises(ValueError,match='exactly'):
        unpack(bad.getvalue())


def test_restart_marks_incomplete_job_interrupted(tmp_path):
    folder=tmp_path/'jobs'/('a'*32)
    dump(folder/'status.json',dict(status='running'))
    queue=JobQueue(tmp_path)
    try:
        assert read_json(folder/'status.json')['status']=='interrupted'
    finally:
        queue.close()


def test_gp_failure_retains_valid_solution(dataset,tmp_path,monkeypatch):
    import botorch.models
    def fail(*args,**kwargs):
        raise RuntimeError('Simulated surrogate failure')
    monkeypatch.setattr(botorch.models,'SingleTaskGP',fail)
    result=fit_dataset(dataset,dict(config=dict(algorithm='hybrid',budget_seconds=0,max_evaluations=24)),tmp_path)
    assert result['algorithm']=='hybrid_de_fallback'
    assert result['search_details']['gp_failed_iterations']==3
    assert result['search_details']['fallback']=='differential_evolution'
    assert result['statistics']['best_objective']<=result['statistics']['initial_objective']
    assert 'Simulated surrogate failure' in result['search_details']['last_gp_error']


def test_high_dimension_reports_exploration_without_gp(dataset,tmp_path):
    state=canonical_state(dataset)
    specs=default_specs(dataset,state,dict(amplitude=False,dr=True,sigma2=True))
    assert len(specs)>12
    result=fit_dataset(dataset,dict(state=state,parameters=specs,
                       config=dict(algorithm='hybrid',rmax=7,budget_seconds=12,max_evaluations=8)),tmp_path)
    assert result['algorithm']=='sobol_only'
    assert result['search_details']['bayesian_evaluations']==0
    assert result['search_details']['evaluations']==8


def test_model_mismatch_has_diagnostic(dataset,tmp_path):
    k=np.array(dataset['k'])
    dataset['experiment']['chi']=(.1*np.sin(2*1.7*k)*np.exp(-.005*k*k)).tolist()
    result=fit_dataset(dataset,dict(config=dict(algorithm='local',budget_seconds=10)),tmp_path)
    assert result['statistics']['rfactor']>.05
    assert any('Large R-factor' in s for s in result['diagnostics'])


def test_identical_repeats_do_not_invent_precision(dataset):
    exp=dataset['experiment']
    raw=dict(energy=exp['energy'],mu=exp.get('mu',exp['norm']))
    result=process_dataset(dict(spectrum=raw,repeat_spectra=[raw,raw],element='Cu'))
    assert 'epsilon_k' not in result['experiment']
    assert 'insufficient' in result['experiment']['noise_source']


def test_integer_fit_settings_are_checked():
    with pytest.raises(ValueError,match='integer'):
        FitConfig.parse(dict(kweight=1.5))
