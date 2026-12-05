"""Real FEFF provider smoke tests; only Cu uses a measured spectrum."""
import os
import sys
import json
from pathlib import Path
ROOT = Path(__file__).resolve().parents[1]
out = Path(sys.argv[1]).resolve()
out.mkdir(parents=True, exist_ok=True)
os.environ.setdefault('LARCHDIR', str(out/'larch'))
os.environ.setdefault('MPLCONFIGDIR', str(out/'matplotlib'))
sys.path.insert(0, str(ROOT/'backend'))
import numpy as np
from ase.build import bulk
from ase.io import write
from xraydb import xray_edge
from model import build, build_model, FeffProvider
from common import dump

fixtures = out/'fixtures'
fixtures.mkdir(exist_ok=True)
write(fixtures/'Pt_fcc.cif', bulk('Pt','fcc',a=3.92,cubic=True), format='cif')
systems = [('Cu_fcc', ROOT/'examples/Cu_fcc.cif','Cu','K'),
           ('Fe_bcc', ROOT/'examples/Fe_bcc.cif','Fe','K'),
           ('ZnS_zincblende', ROOT/'examples/ZnS_zincblende.cif','Zn','K'),
           ('ZnN4_cluster', ROOT/'examples/ZnN4_cluster.xyz','Zn','K'),
           ('Pt_fcc_L3', fixtures/'Pt_fcc.cif','Pt','L3')]
report=[]
for name,target,element,edge in systems:
    if element=='Cu':
        measured=np.loadtxt(ROOT/'dist/cu.xmu')
        energy,mu=measured[:,0],measured[:,1]
        kind='Measured Cu foil at 10 K'
    else:
        e0=xray_edge(element,edge).energy
        energy=np.linspace(e0-180,e0+1100,1800)
        step=1/(1+np.exp(np.clip(-(energy-e0)/2,-700,700)))
        kk=np.sqrt(np.maximum(0,energy-e0)/3.809982)
        mu=.1+.00001*(energy-e0)+step*(1+.04*np.sin(2*kk*2)*np.exp(-.006*kk**2))
        kind='Synthetic preprocessing fixture; not experimental validation'
    payload=dict(structure_text=target.read_text(),format=target.suffix[1:],absorber_index=1,edge=edge,radius=4,
                 maximum_paths=32,structure_name=target.name,spectrum_name=kind,
                 spectrum=dict(energy=energy.tolist(),mu=mu.tolist()))
    first=build(payload,out/'models',lambda message: print(name+': '+message,flush=True))
    assert first['metadata']['absorber']==element and first['paths']
    again=build(payload,out/'models')
    assert again['metadata']['feff_reused']
    assert first['metadata']['model_id']==again['metadata']['model_id']
    assert np.allclose(first['validation_chi'],again['validation_chi'])
    prediction=FeffProvider().predict(payload,out/'models')
    assert prediction['units']['k']=='angstrom^-1'
    assert prediction['model']['metadata']['feff_reused']
    assert np.allclose(prediction['chi'][:len(first['k'])],first['validation_chi'])
    dump(out/(name+'.json'),first)
    report.append(dict(system=name,reference=kind,paths=len(first['paths']),groups=len(first['groups']),
                       cluster_atoms=first['metadata']['cluster_atoms'],feff_seconds=first['metadata']['feff_seconds'],
                       cache_reuse=True,forward_provider=True,edge=edge))
    dump(out/'report.json',report)
# Corrupt one actual cache file and require a fresh FEFF run.
first_payload=dict(payload)
folder=out/'models'/first['metadata']['cache_id']
item=folder/(first['paths'][0]['id']+'.dat')
item.write_text(item.read_text()+'\ncorrupt-cache',encoding='utf-8')
repaired=build_model(first_payload,out/'models')
assert not repaired['metadata']['feff_reused']
dump(out/'cache-repair.json',dict(corrupted_path_detected=True,recomputed=True))
print(json.dumps(report,indent=2))
