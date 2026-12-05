"""Nonperiodic XYZ checks: geometric oracles, real FEFF and bundled Larch."""
import io,json,subprocess,copy
from pathlib import Path
import numpy as np
import pytest
from ase import Atoms
from ase.io import write
from larch.xafs import feffpath
from model import read_structure,inspect_structure,cluster,build_model,edit_structure
from fitting import fit_dataset

ROOT=Path(__file__).resolve().parents[1]
def xyz(a):
    f=io.StringIO();write(f,a,format='xyz');return f.getvalue()

def disordered():
    return Atoms('Cu7',positions=[[.3,-.2,.4],[2.38,.11,.69],[-1.61,.43,.18],[.72,2.21,.06],[-.31,-2.36,.92],[.44,.19,2.73],[1.28,-.81,-1.92]])

def octahedral():
    return Atoms('CuO6',positions=[[0,0,0],[2,0,0],[-2,0,0],[0,2,0],[0,-2,0],[0,0,2],[0,0,-2]])

@pytest.mark.parametrize('kind',['disordered','weakly_symmetric','octahedral','linear','diatomic','planar'])
def test_point_classes_cutoff_and_rigid_motion(kind):
    a={'disordered':disordered,'weakly_symmetric':octahedral,'octahedral':octahedral,
       'linear':lambda:Atoms('OCO',positions=[[-1.16,0,0],[0,0,0],[1.16,0,0]]),
       'diatomic':lambda:Atoms('CuO',positions=[[0,0,0],[1.9,.1,0]]),
       'planar':lambda:Atoms('ZnN4',positions=[[0,0,0],[2,0,0],[-2,0,0],[0,2,0],[0,-2,0]])}[kind]()
    if kind=='weakly_symmetric':a.positions[1]+=[.06,.013,.027]
    inspections=[]
    for moved in (False,True):
        b=a.copy()
        if moved:b.rotate(37,[1,2,3]);b.translate([17,-11,4])
        text=xyz(b);parsed=read_structure(text,'xyz');q=inspect_structure(dict(structure_text=text,format='xyz'));inspections.append(q)
        assert not q['periodic'] and not parsed.pbc.any() and np.allclose(parsed.cell,0)
        assert sorted(i for s in q['inequivalent_sites'] for i in s['members'])==list(range(1,len(a)+1))
        if kind=='disordered':assert len(q['inequivalent_sites'])==len(a)
        if kind=='weakly_symmetric':assert len(q['inequivalent_sites'])>2
        for center in range(len(a)):
            for radius in (1.8,2.5,4.8):
                distances=np.linalg.norm(b.positions-b.positions[center],axis=1)
                selected=(distances<=radius)&(np.arange(len(a))!=center)
                if not selected.any():
                    with pytest.raises(ValueError,match='No neighbors'):cluster(parsed,center,radius)
                else:
                    pos,z=cluster(parsed,center,radius)
                    assert len(z)==selected.sum()
                    assert np.allclose(np.sort(np.linalg.norm(pos,axis=1)),np.sort(distances[selected]),atol=2e-7)
    assert [s['members'] for s in inspections[0]['inequivalent_sites']]==[s['members'] for s in inspections[1]['inequivalent_sites']]

def test_xyz_edit_retains_nonperiodicity_and_breaks_symmetry():
    a=octahedral();q=inspect_structure(dict(structure_text=xyz(a),format='xyz'))
    q['sites'][1]['xyz']=[2.13,.17,.29]
    result=edit_structure(dict(structure_text=xyz(a),format='xyz',sites=q['sites']))
    assert result['format']=='xyz' and not result['inspection']['periodic']
    assert len(result['inspection']['inequivalent_sites'])>2
    assert result['provenance']['requires_new_feff']

@pytest.mark.parametrize('text',[
    '2\noverlap\nCu 0 0 0\nCu .1 0 0\n',
    '2\nnonfinite\nCu 0 0 0\nO nan 2 0\n',
    '3\nmissing row\nCu 0 0 0\nO 2 0 0\n'])
def test_invalid_xyz_fails_before_feff(text):
    with pytest.raises((ValueError,RuntimeError,IndexError)):read_structure(text,'xyz')

def run_model(a,center,folder):
    return build_model(dict(structure_text=xyz(a),format='xyz',absorber_index=center+1,edge='K',radius=4.8,maximum_paths=128,feff_settings=dict(nleg=4,rpath=4.8,kmax=16)),folder)

def path_sum(model,k,folder):
    total=np.zeros(len(k))
    for i,p in enumerate(model['paths']):
        f=folder/f'path_{i}.dat';f.write_text(p['feff_text'],encoding='utf-8')
        ref=feffpath(str(f));ref._calc_chi(k=k,s02=.83,e0=3.2,deltar=.021,sigma2=.0048);total+=ref.chi
    return total

@pytest.mark.parametrize('center',[0,1])
def test_actual_disordered_feff_geometry_and_slider_equation(tmp_path,center):
    a=disordered();m=run_model(a,center,tmp_path/'feff')
    assert m['local_environment']['cell'] is None and not m['local_environment']['periodic']
    positions,z=cluster(a,center,4.8);assert len(z)==m['metadata']['cluster_atoms']-1
    assert len(m['provenance']['feff_execution'])==6
    reference=np.vstack([np.zeros(3),positions])
    for p in m['paths']:
        points=np.array([x[-3:] for x in p['geometry']],dtype=float)
        assert all(np.min(np.linalg.norm(reference-v,axis=1))<5e-4 for v in points)
        perimeter=np.linalg.norm(points-np.roll(points,1,axis=0),axis=1).sum()
        assert perimeter/2==pytest.approx(p['reff'],abs=2e-4)
    k=.05*np.arange(281)
    data={**m,'k':k.tolist(),'ktoe':3.80998211615486,'kstep':.05,'nfft':2048}
    from larch.xafs.xafsutils import KTOE
    data['ktoe']=float(KTOE)
    q=dict(data=data,states=[dict(de0=3.2,amplitude=.83,dr=.021,sigma2=.0048)])
    result=json.loads(subprocess.run(['node',str(ROOT/'tests/revision_bridge.mjs')],input=json.dumps(q),capture_output=True,text=True,encoding='utf-8',check=True).stdout)['models'][0]
    truth=path_sum(m,k,tmp_path);valid=np.array(result['valid'],bool)&(k>1)
    assert np.max(np.abs(truth[valid]-np.array(result['chi'])[valid]))<1e-10
    inspection=inspect_structure(dict(structure_text=xyz(a),format='xyz'))
    labels=json.loads(subprocess.run(['node',str(ROOT/'tests/path_review_bridge.mjs')],input=json.dumps(dict(inspection=inspection,structure=m,absorber=center+1)),capture_output=True,text=True,encoding='utf-8',check=True).stdout)['labels']
    assert labels and len({v['classId'] for v in labels})==len(z)+1
    # Reference paths are also usable by the actual fitting adapter on synthetic data.
    base=json.loads((ROOT/'dist/data.json').read_text(encoding='utf-8'))
    single=next(g for g in m['groups'] if g['type']=='SS')
    subset=dict(paths=[p for p in m['paths'] if p['group']==single['id']],groups=[single])
    base.update(**subset,provenance=m['provenance'])
    base['k']=k.tolist();base['experiment']['chi']=path_sum(subset,k,tmp_path).tolist();base['experiment']['epsilon_k']=1e-4
    result=fit_dataset(base,dict(config=dict(algorithm='local',budget_seconds=0)),tmp_path/'fit')
    assert result['converged']
    values={p['role']:p['value'] for p in result['parameters']}
    assert values['amplitude']==pytest.approx(.83,abs=1e-4)
    assert values['de0']==pytest.approx(3.2,abs=1e-4)
    assert values['dr']==pytest.approx(.021,abs=1e-5)
    assert values['sigma2']==pytest.approx(.0048,abs=1e-6)

def test_disordered_feff_invariant_under_translation(tmp_path):
    a=disordered();m=run_model(a,0,tmp_path/'one');b=a.copy();b.translate([10,-6,3]);n=run_model(b,0,tmp_path/'one')
    assert m['provenance']['feff_input']==n['provenance']['feff_input']
    assert [p['sha256'] for p in m['paths']]==[p['sha256'] for p in n['paths']]

def test_multiframe_and_periodic_xyz_are_not_silently_reinterpreted():
    text=xyz(disordered())
    with pytest.raises(ValueError,match='multiple frames'):read_structure(text+text,'xyz')
    rows=text.splitlines();rows[1]='Lattice="8 0 0 0 8 0 0 0 8" pbc="T T T"'
    with pytest.raises(ValueError,match='periodic boundaries'):read_structure('\n'.join(rows),'xyz')
    rows[1]='Lattice="8 0 0 0 8 0 0 0 8" pbc="F F F"'
    assert not read_structure('\n'.join(rows),'xyz').pbc.any()

@pytest.mark.parametrize('header',['pbc=T','Lattice="8 0 0 0 8 0 0 0 8"'])
def test_extended_xyz_periodicity_conventions(header):
    rows=xyz(disordered()).splitlines();rows[1]=header
    with pytest.raises(ValueError,match='periodic boundaries'):read_structure('\n'.join(rows),'xyz')

def test_extended_xyz_properties_determine_coordinate_columns():
    text='3\nProperties=species:S:1:tag:I:1:pos:R:3 pbc="F F F"\nCu 10 0 0 0\nO 20 2 0 0\nO 30 -.3 2.1 .2\n'
    atoms=read_structure(text,'xyz')
    assert atoms.get_chemical_symbols()==['Cu','O','O']
    assert not atoms.pbc.any()
    assert np.allclose(atoms.positions,[[0,0,0],[2,0,0],[-.3,2.1,.2]])

def test_large_disordered_xyz_does_not_create_periodic_neighbors():
    rng=np.random.default_rng(2044);points=[np.zeros(3)]
    while len(points)<100:
        p=rng.uniform(-5,5,3)
        if np.linalg.norm(p)<5 and min(np.linalg.norm(p-q) for q in points)>.8:points.append(p)
    a=Atoms('Cu100',positions=points)
    inspected=inspect_structure(dict(structure_text=xyz(a),format='xyz'))
    assert inspected['symmetry']['symbol']=='C1'
    assert len(inspected['inequivalent_sites'])==100
    pos,z=cluster(read_structure(xyz(a),'xyz'),0,3.5)
    assert len(z)==sum(np.linalg.norm(p)<=3.5 for p in points[1:])
    assert len({tuple(np.round(p,7)) for p in pos})==len(pos)

def test_real_disordered_feff_rotation_invariance(tmp_path):
    a=disordered();m=run_model(a,0,tmp_path/'original');a.rotate(37,[1,2,3]);n=run_model(a,0,tmp_path/'rotated')
    k=.05*np.arange(281);use=(k>=2.5)&(k<=13)
    first=path_sum(m,k,tmp_path);second=path_sum(n,k,tmp_path)
    # FEFF prints finite-precision coordinates/factors; compare the orientation-
    # averaged summed signal, allowing only this small numerical discrepancy.
    assert np.linalg.norm((first-second)[use])/np.linalg.norm(first[use])<3e-4
