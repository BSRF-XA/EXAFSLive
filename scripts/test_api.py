"""Authenticated API, revision, project and durable cancellation smoke tests."""
import json
import socket
import subprocess
import sys
import time
from pathlib import Path
from urllib.request import Request,urlopen
from urllib.error import HTTPError
ROOT=Path(__file__).resolve().parents[1]
sys.path.insert(0,str(ROOT/'backend'))
from common import VERSION
work=Path(sys.argv[1]).resolve()
work.mkdir(parents=True,exist_ok=True)
with socket.socket() as s:
    s.bind(('127.0.0.1',0))
    port=s.getsockname()[1]
p=subprocess.Popen([sys.executable,'-u',str(ROOT/'backend/server.py'),'--port',str(port),'--work-dir',str(work)],
                   stdout=subprocess.PIPE,stderr=subprocess.PIPE,text=True)
try:
    p.stdout.readline()
    secret=p.stdout.readline().strip().split(': ',1)[1]
    base=f'http://127.0.0.1:{port}'
    def request(route,data=None,token=secret,origin=None,binary=False):
        headers={'X-EXAFS-Token':token}
        if origin: headers['Origin']=origin
        if data is not None: headers['Content-Type']='application/octet-stream' if binary else 'application/json'
        payload=data if binary else None if data is None else json.dumps(data).encode()
        with urlopen(Request(base+route,data=payload,headers=headers),timeout=45) as r:
            raw=r.read()
            return raw if r.headers.get('Content-Type','').startswith('application/zip') else json.loads(raw)
    def wait(jid):
        deadline=time.monotonic()+120
        while time.monotonic()<deadline:
            status=request('/api/v1/jobs/'+jid)
            if status['status'] in ('succeeded','partial','cancelled','failed','interrupted'):
                return status
            time.sleep(.1)
        raise AssertionError('Job timeout')
    assert request('/api/v1/health')['version']==VERSION
    for token,origin in [('invalid',None),(secret,'https://untrusted.invalid')]:
        try:
            request('/api/v1/check',token=token,origin=origin)
            raise AssertionError('Unauthorized request accepted')
        except HTTPError as exc:
            assert exc.code==401
    data=request('/api/v1/example')
    stored=request('/api/v1/datasets',dict(dataset=data))
    request_fit=dict(dataset_id=stored['id'],spectrum_id=stored['spectrum_id'],model_id=stored['model_id'],
                     config=dict(algorithm='local',budget_seconds=30),revision=4)
    bad=dict(request_fit,model_id='wrong-revision')
    try:
        request('/api/v1/fits',bad)
        raise AssertionError('Mismatched model revision accepted')
    except HTTPError as exc:
        assert exc.code==400
    jid=request('/api/v1/fits',request_fit)['id']
    assert wait(jid)['status']=='succeeded'
    result=request('/api/v1/fits/'+jid+'/result')
    assert result['converged'] and result['provenance']['submitted_revision']==4
    # Queued job cancellation survives the active worker.
    first=request('/api/v1/fits',{**request_fit,'config':dict(algorithm='hybrid',budget_seconds=6)})['id']
    second=request('/api/v1/fits',request_fit)['id']
    request('/api/v1/jobs/'+second+'/cancel',{})
    assert wait(second)['status']=='cancelled'
    assert wait(first)['status'] in ('succeeded','partial')
    project=dict(schema_version=1,spectra=[dict(id='one',name='Cu',raw=dict(energy=data['experiment']['energy'],mu=data['experiment']['norm']))])
    archive=request('/api/v1/projects',project)
    assert request('/api/v1/projects/import',archive,binary=True)==project
    with urlopen(base+'/main.mjs') as response:
        assert response.headers['Content-Type'].startswith('text/javascript')
    with urlopen(base+'/') as response:
        assert b'main.mjs' in response.read()
    report=dict(api_fit=True,revision_guard=True,queued_cancel=True,project_roundtrip=True,authenticated=True,
                foreign_origin_rejected=True,module_mime=True,fit_statistics=result['statistics'])
    (work/'report.json').write_text(json.dumps(report,indent=2))
    print(json.dumps(report,indent=2))
finally:
    p.terminate()
    try:p.wait(timeout=10)
    except subprocess.TimeoutExpired:p.kill();p.wait()
