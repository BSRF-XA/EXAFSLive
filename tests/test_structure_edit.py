from copy import deepcopy
from pathlib import Path
import numpy as np
import pytest
from model import inspect_structure,edit_structure,read_structure,feff_input
from processing import process_dataset

ROOT=Path(__file__).resolve().parents[1]

def source():
    return dict(structure_text=(ROOT/'examples/FeO_rocksalt.cif').read_text(),format='cif')

def test_periodic_edit_preserves_atoms_and_changes_feff():
    raw=source();before=inspect_structure(raw);sites=deepcopy(before['sites']);sites[1]['xyz'][0]+=.02
    out=edit_structure({**raw,'sites':sites,'cell':before['cell']})
    assert out['inspection']['atoms']==before['atoms']
    assert out['inspection']['periodic']
    assert out['inspection']['sites'][1]['xyz'][0]==pytest.approx(sites[1]['xyz'][0],abs=1e-8)
    first,_=feff_input(read_structure(raw['structure_text'],'cif'),0,'K',4.8)
    second,_=feff_input(read_structure(out['structure_text'],'cif'),0,'K',4.8)
    assert first!=second and out['provenance']['requires_new_feff']
    assert 'P 1' in out['structure_text']

def test_cell_edits_keep_cartesian_positions():
    raw=source();before=inspect_structure(raw);cell=np.array(before['cell'])*1.02
    after=edit_structure({**raw,'sites':before['sites'],'cell':cell.tolist()})['inspection']
    assert np.array(after['cell'])==pytest.approx(cell)
    assert np.array([s['xyz'] for s in after['sites']])==pytest.approx(np.array([s['xyz'] for s in before['sites']]),abs=1e-8)

def test_rejects_periodic_overlap_and_singular_cell():
    raw=source();value=inspect_structure(raw);sites=deepcopy(value['sites']);sites[1]['xyz']=sites[0]['xyz']
    with pytest.raises(ValueError,match='closer'):edit_structure({**raw,'sites':sites,'cell':value['cell']})
    with pytest.raises(ValueError,match='cell'):edit_structure({**raw,'sites':value['sites'],'cell':[[0,0,0]]*3})

def test_finite_cluster_stays_xyz():
    raw=dict(structure_text='3\nwater\nO 0 0 0\nH 0.95 0 0\nH -0.24 0.92 0\n',format='xyz')
    value=inspect_structure(raw);value['sites'][1]['xyz'][0]=1.01
    out=edit_structure({**raw,'sites':value['sites']})
    assert out['format']=='xyz' and not out['inspection']['periodic']
    assert out['inspection']['sites'][1]['xyz'][0]==pytest.approx(1.01)

def test_rejects_mixed_occupancy_before_expansion():
    raw=source();text=raw['structure_text'].replace('1.0000','0.5000')
    if text==raw['structure_text']:
        pytest.skip('Fixture uses a different occupancy notation')
    with pytest.raises(ValueError,match='occupancies'):read_structure(text,'cif')

def test_explicit_spline_settings_match_larch_defaults(dataset):
    exp=dataset['experiment'];raw=dict(energy=exp['energy'],mu=exp.get('mu',exp['norm']))
    implicit=process_dataset(dict(spectrum=raw,element='Cu'))
    explicit=process_dataset(dict(spectrum=raw,element='Cu',processing=dict(background_nclamp=3,background_clamp_lo=0,background_clamp_hi=1)))
    assert explicit['experiment']['chi']==pytest.approx(implicit['experiment']['chi'],abs=1e-12)
