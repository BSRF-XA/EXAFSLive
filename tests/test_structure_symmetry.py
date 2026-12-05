import io
import numpy as np
from ase import Atoms
from ase.build import bulk
from ase.io import write
from model import inspect_structure


def inspect(atoms, fmt='cif'):
    stream = io.BytesIO() if fmt == 'cif' else io.StringIO()
    write(stream, atoms, format=fmt)
    value = stream.getvalue()
    return inspect_structure(dict(structure_text=value.decode('latin-1') if isinstance(value, bytes) else value,
                                  format=fmt))


def test_fcc_equivalent_absorbers_preserve_input_indices():
    result = inspect(bulk('Ni', 'fcc', a=3.524, cubic=True))
    assert result['symmetry']['spacegroup'] == 225
    assert result['inequivalent_sites'][0]['members'] == [1, 2, 3, 4]
    assert len(result['inequivalent_sites']) == 1
    assert len(result['sites']) == 4


def test_distinct_same_element_sites_are_not_merged():
    # bcc-like cell with a third, general-position site breaks equivalence.
    atoms = Atoms('Fe3', positions=[[0,0,0],[2,2,2],[.8,1.3,2.7]], cell=[4,4,4], pbc=True)
    result = inspect(atoms)
    assert result['symmetry']['status'] == 'resolved'
    assert len(result['inequivalent_sites']) == 3


def test_rocksalt_separates_species():
    result = inspect(bulk('NaCl','rocksalt',a=5.64,cubic=True))
    assert sorted((s['element'],s['multiplicity']) for s in result['inequivalent_sites']) == [('Cl',4),('Na',4)]


def test_finite_cluster_point_symmetry_and_distortion():
    atoms = Atoms('CuO6', positions=[[0,0,0],[2,0,0],[-2,0,0],[0,2,0],[0,-2,0],[0,0,2],[0,0,-2]])
    result = inspect(atoms,'xyz')
    assert result['symmetry']['status'] == 'resolved'
    assert result['symmetry']['symbol'] == 'Oh'
    assert sorted(s['multiplicity'] for s in result['inequivalent_sites']) == [1,6]
    atoms.positions[1] += [.06,.013,.027]
    distorted = inspect(atoms,'xyz')
    assert len(distorted['inequivalent_sites']) > 2


def test_amorphous_cluster_does_not_merge_radially_similar_sites():
    atoms=Atoms('Ni5',positions=[[0,0,0],[2,0,0],[0,2,0],[.3,.6,2],[1.3,-1.9,.7]])
    result=inspect(atoms,'xyz')
    assert result['symmetry']['status']=='resolved'
    assert len(result['inequivalent_sites'])==5
