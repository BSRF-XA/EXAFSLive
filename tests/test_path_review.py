import io,json,subprocess
from pathlib import Path
import numpy as np
import pytest
from larch.xafs import feffpath
from ase import Atoms
from ase.io import write
from model import inspect_structure

ROOT=Path(__file__).resolve().parents[1]
def bridge(v):
 return json.loads(subprocess.run(['node',str(ROOT/'tests/path_review_bridge.mjs')],input=json.dumps(v),capture_output=True,text=True,encoding='utf-8',check=True).stdout)

@pytest.mark.parametrize('name',['cu','ni','pt','feo'])
def test_all_path_rms_against_larch(name,tmp_path):
 if name=='cu':
  d=json.loads((ROOT/'dist/data.json').read_text(encoding='utf-8'))
  for p in d['paths']:p['feff_text']=(ROOT/'reference/feff'/f"{p['id']}.dat").read_text(encoding='utf-8')
 else:
  b=json.loads((ROOT/f'dist/examples/{name}.json').read_text(encoding='utf-8'));d={**b['processed'],**b['model']}
 actual=bridge(dict(data=d));k=np.array(d['k']);use=(k>=2.5)&(k<=12)
 for i,p in enumerate(d['paths']):
  f=tmp_path/f'{i}.dat';f.write_text(p['feff_text'],encoding='utf-8');ref=feffpath(str(f));ref._calc_chi(k=k,s02=.7032,e0=3.2,deltar=.021,sigma2=.0048)
  for w in [1,2,3]:
   expected=np.sqrt(np.mean((k[use]**w*ref.chi[use])**2))
   assert actual['metrics'][w-1][i]['rms']==pytest.approx(expected,rel=1e-10,abs=1e-11)
 if name=='cu':assert actual['routes'][11]==['0','1','0','1','0']

@pytest.mark.parametrize('atoms',[
 Atoms('CuO6',positions=[[0,0,0],[2,0,0],[-2,0,0],[0,2,0],[0,-2,0],[0,0,2],[0,0,-2]]),
 Atoms('Ni5',positions=[[0,0,0],[2,0,0],[0,2,0],[.3,.6,2],[1.3,-1.9,.7]])])
def test_finite_cluster_labels_follow_point_symmetry(atoms):
 stream=io.StringIO();write(stream,atoms,format='xyz');inspection=inspect_structure(dict(structure_text=stream.getvalue(),format='xyz'))
 data=dict(local_environment=dict(absorber_z=int(atoms.numbers[0]),relative_positions=atoms.positions[1:].tolist(),neighbor_z=atoms.numbers[1:].tolist()),paths=[])
 labels=bridge(dict(inspection=inspection,structure=data,absorber=1))['labels']
 assert labels[0]['label']=='0';assert len({x['label'] for x in labels})==len(atoms)
 for a,label in enumerate(labels):
  assert label['classId']==next(i+1 for i,s in enumerate(inspection['inequivalent_sites']) if a+1 in s['members'])

