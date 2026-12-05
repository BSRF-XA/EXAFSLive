from copy import deepcopy
import numpy as np
import pytest
from projection import BoundedProjection
from fitting import Objective,canonical_state,default_specs,fit_dataset,StopFit
from schemas import FitConfig
from test_fitting import synthetic

def setup(data,tmp_path):
    data=synthetic(deepcopy(data),tmp_path,True)
    specs=default_specs(data,canonical_state(data))
    obj=Objective(data,None,specs,FitConfig(),tmp_path/'obj')
    return data,specs,obj

def test_affine_residual_and_nonzero_bounds(dataset,tmp_path):
    data,specs,obj=setup(dataset,tmp_path)
    amplitude=next(s for s in specs if s['role']=='amplitude');amplitude.update(minimum=.3,maximum=1.4)
    obj=Objective(data,None,specs,FitConfig(),tmp_path/'bounded')
    vp=BoundedProjection(obj,obj.residual);x=obj.x0.copy();x[vp.linear]=0
    r0=obj.residual(x).copy();x[vp.linear]=1;r1=obj.residual(x).copy();x[vp.linear]=.37
    np.testing.assert_allclose(obj.residual(x),r0+.37*(r1-r0),atol=1e-9,rtol=1e-10)
    solution,residual=vp.solve(x[vp.nonlinear])
    assert np.dot(residual,residual)<=np.dot(obj.residual(x),obj.residual(x))+1e-8
    assert np.all((solution>=0)&(solution<=1))

def test_projected_fit_retains_full_uncertainties(dataset,tmp_path):
    data,specs,obj=setup(dataset,tmp_path)
    result=fit_dataset(data,dict(parameters=specs,config=dict(algorithm='variable_projection',max_evaluations=32)),tmp_path/'fit')
    assert result['converged']
    assert result['search_details']['linear_dimensions']==1
    assert result['search_details']['nonlinear_dimensions']==3
    assert len(result['covariance'])==4
    assert result['evaluations']>result['search_details']['linear_solves']
    assert result['statistics']['best_objective']<=result['statistics']['initial_objective']

def test_projection_cancellation(dataset,tmp_path):
    _,_,obj=setup(dataset,tmp_path)
    def stop(x):raise StopFit('cancelled')
    vp=BoundedProjection(obj,stop)
    with pytest.raises(StopFit):vp.solve(obj.x0[vp.nonlinear])

def test_projection_all_linear_and_fixed_parameter(dataset,tmp_path):
    data,specs,obj=setup(dataset,tmp_path)
    for s in specs:s['vary']=s['role']=='amplitude'
    result=fit_dataset(data,dict(parameters=specs,config=dict(algorithm='variable_projection',max_evaluations=8)),tmp_path/'linear')
    assert result['converged']
    assert result['search_details']['nonlinear_dimensions']==0
    assert result['statistics']['n_variables']==1
