from test_fitting import synthetic
from fitting import fit_dataset

def test_differential_evolution_preserves_local_baseline(dataset,tmp_path):
    stages=[]
    result=fit_dataset(synthetic(dataset,tmp_path,True),dict(config=dict(algorithm='differential_evolution',budget_seconds=20,max_evaluations=80)),tmp_path/'fit',progress=lambda p:stages.append(p.get('message','')))
    assert result['algorithm']=='differential_evolution'
    assert any(h['stage']=='Initial local refinement' for h in result['history'])
    assert result['statistics']['best_objective']<=result['statistics']['initial_objective']
    assert result['phase_evaluations'].get('Differential evolution',0)>0
    assert result['elapsed_seconds']<23
