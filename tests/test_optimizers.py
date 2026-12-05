"""Search-contract tests independent of EXAFS recovery benchmarks."""
import numpy as np
import pytest
from optimizers import global_search
from schemas import FitConfig

METHODS=['multistart','differential_evolution','adaptive_de','lshade','particle_swarm','genetic','cmaes','dual_annealing','basinhopping','shgo','direct']
@pytest.mark.parametrize('method',METHODS)
def test_bounds_budget_and_seed(method):
    def objective(x):
        assert np.all((x>=0)&(x<=1))
        return float(np.sum((x-np.array([.23,.61]))**2))
    results=[global_search(method,objective,np.array([.9,.9]),seed=2026,max_evaluations=64) for _ in range(2)]
    for x,y,details in results:
        assert 1<=len(x)<=64
        assert len(y)==details['evaluations']==len(x)
        assert min(y)<objective(np.array([.9,.9]))
        assert np.allclose(y,[objective(p) for p in x])
    assert np.allclose(results[0][1],results[1][1])

@pytest.mark.parametrize('method',METHODS)
def test_cancellation_propagates(method):
    class Cancelled(Exception):pass
    count=0
    def check():
        nonlocal count
        count+=1
        if count>5:raise Cancelled()
    with pytest.raises(Cancelled):
        global_search(method,lambda x:float(np.sum(x*x)),np.array([.7,.2]),seed=22,max_evaluations=64,check=check)

def test_unlimited_and_long_budget():
    assert FitConfig.parse({}).budget_seconds==0
    assert FitConfig.parse(dict(budget_seconds=7200,max_evaluations=20000)).budget_seconds==7200
    with pytest.raises(ValueError):FitConfig.parse(dict(budget_seconds=-1))
