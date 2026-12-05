import numpy as np
import pytest
from larch.xafs import feffpath
from fitting import Objective, canonical_state, default_specs, fit_dataset
from schemas import FitConfig


def synthetic(data, tmp_path, noisy=False):
    k = np.asarray(data['k'])
    chi = np.zeros_like(k)
    reference_r = data['groups'][0]['reff']
    for index, item in enumerate(data['paths']):
        file = tmp_path/f'truth_{index}.dat'
        file.write_text(item['feff_text'], encoding='utf-8')
        path = feffpath(str(file))
        path._calc_chi(k=k, s02=.73, e0=3.2, deltar=.021*path.reff/reference_r, sigma2=.0048)
        chi += path.chi
    if noisy:
        chi += np.random.default_rng(5).normal(0, .0001, len(chi))
    data['experiment']['chi'] = chi.tolist()
    data['experiment']['epsilon_k'] = .0001
    return data


def test_recovers_known_parameters(dataset, tmp_path):
    data = synthetic(dataset, tmp_path)
    result = fit_dataset(data, dict(config=dict(algorithm='local', budget_seconds=30)), tmp_path/'fit')
    assert result['converged'], result['diagnostics']
    values = {p['role']: p['value'] for p in result['parameters']}
    assert abs(values['amplitude']-.73) < 1e-5
    assert abs(values['de0']-3.2) < 1e-4
    assert abs(values['dr']-.021) < 1e-6
    assert abs(values['sigma2']-.0048) < 1e-7
    assert result['statistics']['rfactor'] < 1e-12
    assert all(g['coordination'] is None for g in result['groups'])


def test_conditional_coordination_and_noise(dataset, tmp_path):
    result = fit_dataset(synthetic(dataset, tmp_path, True),
                         dict(config=dict(algorithm='local', calibrated_s02=.9, budget_seconds=30)), tmp_path/'fit')
    ss = next(g for g in result['groups'] if g['type'] == 'SS')
    assert abs(ss['coordination']*.9-ss['effective_amplitude']) < 1e-10
    assert result['covariance'] is not None
    assert all(p['stderr'] > 0 for p in result['parameters'] if p['vary'])


def test_rejects_overparameterization(dataset, tmp_path):
    state = canonical_state(dataset)
    specs = default_specs(dataset, state, dict(amplitude=False, dr=False, sigma2=False))
    with pytest.raises(ValueError, match='information limit'):
        Objective(dataset, state, specs, FitConfig(), tmp_path)


def test_window_is_fixed_and_valid(dataset, tmp_path):
    specs = default_specs(dataset, canonical_state(dataset))
    specs[0]['maximum'] = 30
    with pytest.raises(ValueError, match='wavevectors'):
        Objective(dataset, None, specs, FitConfig(), tmp_path)


def test_cancel_does_not_claim_convergence(dataset, tmp_path):
    result = fit_dataset(dataset, dict(config=dict(algorithm='local', budget_seconds=10)), tmp_path, cancelled=lambda: True)
    assert result['termination'] == 'cancelled'
    assert not result['converged']
    assert result['covariance'] is None


def test_checksum_and_ambiguous_amplitude_rejected(dataset, tmp_path):
    state = canonical_state(dataset)
    specs = default_specs(dataset, state)
    specs.append(dict(role='s02', scope='all', value=.9, minimum=.5, maximum=1.2))
    with pytest.raises(ValueError, match='S02 must be fixed'):
        Objective(dataset, state, specs, FitConfig(), tmp_path)
    dataset['paths'][0]['feff_text'] += '\ncorrupted'
    with pytest.raises(ValueError, match='checksum'):
        Objective(dataset, state, None, FitConfig(), tmp_path)
