import os
import sys
from pathlib import Path
ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT/'backend'))
os.environ.setdefault('LARCHDIR', str(ROOT/'work/test-larch'))
os.environ.setdefault('MPLCONFIGDIR', str(ROOT/'work/test-matplotlib'))
for name in ('OMP_NUM_THREADS', 'MKL_NUM_THREADS', 'OPENBLAS_NUM_THREADS'):
    os.environ.setdefault(name, '1')

import pytest
from common import read_json, digest


@pytest.fixture
def dataset():
    data = read_json(ROOT/'dist/data.json')
    for p in data['paths']:
        p['feff_text'] = (ROOT/'reference/feff'/(p['id']+'.dat')).read_text(encoding='utf-8')
        p['sha256'] = digest(p['feff_text'])
    data['metadata'] = dict(absorber='Cu', edge='K', spectrum_id='test-spectrum', model_id='test-model')
    return data
