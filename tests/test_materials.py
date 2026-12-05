import json
from pathlib import Path
import numpy as np
import pytest
from common import digest
from model import read_structure, feff_input, feff_settings, combine
from processing import process_dataset

ROOT=Path(__file__).resolve().parents[1]

@pytest.mark.parametrize('name,element,edge,e0', [('feo','Fe','K',7112),('pt','Pt','L3',11564)])
def test_measured_material_preprocessing(name,element,edge,e0):
    bundle=json.loads((ROOT/'dist/examples'/f'{name}.json').read_text())
    result=process_dataset(dict(spectrum=bundle['raw'],element=element,edge=edge))
    assert result['metadata']['absorber']==element and result['metadata']['edge']==edge
    assert abs(result['experiment']['e0']-e0)<25
    assert np.isfinite(result['experiment']['chi']).all()
    assert len(result['k'])>150
    assert not result['paths']
    model=bundle['model']
    assert all(p['feff_text'] and p['geometry'] for p in model['paths'])
    assert combine(result,model)['local_environment']['absorber_z'] in (26,78)
    with pytest.raises(ValueError,match='same absorber'):
        combine({**result,'metadata':{**result['metadata'],'absorber':'Cu'}},model)

def test_feff_settings_control_input_and_cache_identity():
    a=read_structure((ROOT/'examples/FeO_rocksalt.cif').read_text(),'cif')
    first,_=feff_input(a,0,'K',4.8)
    second,_=feff_input(a,0,'K',4.8,dict(nleg=2,rpath=3,kmax=18))
    assert 'NLEG 2' in second and 'RPATH 3.000' in second and 'EXAFS 18.000' in second
    assert digest(first)!=digest(second)
    assert '0 26 Fe' in second and '8 O' in second
    for settings in [dict(nleg=2.5),dict(rpath=5),dict(kmax=1),dict(nleg=9)]:
        with pytest.raises(ValueError):feff_settings({'feff_settings':settings},4.8)
