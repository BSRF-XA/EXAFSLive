"""Displayed noise provenance must describe the input actually used by Larch."""
import copy
import pytest
from fitting import Objective, fit_dataset
from schemas import FitConfig


@pytest.mark.parametrize('provided', [True, False])
def test_noise_source_matches_computational_branch(dataset, tmp_path, provided):
    data = copy.deepcopy(dataset)
    data['experiment'].pop('epsilon_k', None)
    data['experiment']['noise_source'] = 'A label without supplied uncertainties'
    if provided:
        data['experiment']['epsilon_k'] = .01
        data['experiment'].pop('noise_source')
    objective = Objective(data, None, None, FitConfig(), tmp_path/'paths')
    assert objective.noise_method == ('provided_epsilon_k' if provided else 'larch_high_r')
    assert objective.noise_source == ('Provided uncertainty in chi(k)' if provided else 'Larch high-R estimate (15–30 angstrom)')


def test_fit_result_records_provided_uncertainty(dataset, tmp_path):
    data = copy.deepcopy(dataset)
    data['experiment']['epsilon_k'] = .01
    data['experiment'].pop('noise_source', None)
    result = fit_dataset(data, dict(config=dict(algorithm='local', budget_seconds=0)), tmp_path/'fit')
    assert result['noise']['method'] == 'provided_epsilon_k'
    assert result['noise']['source'] == 'Provided uncertainty in chi(k)'
