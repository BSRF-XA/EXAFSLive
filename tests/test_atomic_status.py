import os
import pytest
from common import dump,read_json

@pytest.mark.skipif(os.name!='nt',reason='Windows sharing conflict')
def test_atomic_status_retries_transient_reader_lock(tmp_path,monkeypatch):
    import common
    original=common.os.replace;calls=[]
    def replace(a,b):
        calls.append(1)
        if len(calls)<3:raise PermissionError('sharing violation')
        original(a,b)
    monkeypatch.setattr(common.os,'replace',replace)
    monkeypatch.setattr(common.time,'sleep',lambda _:None)
    dump(tmp_path/'status.json',dict(status='succeeded'))
    assert read_json(tmp_path/'status.json')['status']=='succeeded'
    assert len(calls)==3 and not list(tmp_path.glob('*.tmp'))

@pytest.mark.skipif(os.name!='nt',reason='Windows sharing conflict')
def test_atomic_status_does_not_hide_permanent_failure(tmp_path,monkeypatch):
    import common
    def fail(*args):raise PermissionError('permanent denial')
    monkeypatch.setattr(common.os,'replace',fail)
    monkeypatch.setattr(common.time,'sleep',lambda _:None)
    with pytest.raises(PermissionError):dump(tmp_path/'status.json',{})
    assert not list(tmp_path.glob('*.tmp'))
