"""Check two hosted workspaces over real Unix sockets, including a service restart."""
import http.client
import json
import os
import socket
import subprocess
import sys
import tempfile
import time
from contextlib import contextmanager
from pathlib import Path

import pytest

ROOT = Path(__file__).resolve().parents[1]
ORIGIN = 'https://test.example'
pytestmark = pytest.mark.skipif(os.name != 'posix', reason='Unix socket deployment')


def request(address, route, data=None, **headers):
    conn = http.client.HTTPConnection('test.example', timeout=15)
    conn.sock = socket.socket(socket.AF_UNIX)
    conn.sock.settimeout(15)
    conn.sock.connect(str(address))
    try:
        body = None if data is None else json.dumps(data)
        conn.request('GET' if body is None else 'POST', route, body, {
            'Host': 'test.example', 'Content-Type': 'application/json', **headers})
        res = conn.getresponse()
        raw = res.read()
        return res.status, json.loads(raw) if 'application/json' in res.getheader('Content-Type','') else raw
    finally:
        conn.close()


@contextmanager
def instance(work, address):
    proc = subprocess.Popen([sys.executable, str(ROOT/'backend/server.py'), '--work-dir', str(work),
                             '--unix-socket', str(address), '--public-origin', ORIGIN])
    try:
        deadline = time.monotonic() + 15
        while not address.exists():
            assert time.monotonic() < deadline and proc.poll() is None, 'Socket startup failed'
            time.sleep(.05)
        assert address.stat().st_mode & 0o777 == 0o660
        yield
    finally:
        proc.terminate()
        proc.wait(timeout=15)


def test_hosted_workspaces(tmp_path):
    # The system socket path length is bounded independently of pytest's temp path.
    with tempfile.TemporaryDirectory() as sockdir:
        a, b = (Path(sockdir)/name for name in ('a.sock','b.sock'))
        with instance(tmp_path/'a', a), instance(tmp_path/'b', b):
            def auth(address):
                status, config = request(address, '/api/local-config', Origin=ORIGIN)
                assert status == 200
                return {'X-EXAFS-Token': config['token']}
            token_a, token_b = auth(a), auth(b)
            workspace = request(a, '/api/local-config')[1]['workspace_id']
            assert request(b, '/api/local-config')[1]['workspace_id'] != workspace
            assert request(a,'/api/local-config',Host='other.example')[0] == 403
            assert request(a,'/api/local-config',Origin='https://other.example')[0] == 403
            assert request(b,'/api/v1/check',**token_a)[0] == 401
            status, cu = request(a,'/api/v1/example',**token_a)
            assert status == 200 and cu['paths']
            status, saved = request(a,'/api/v1/datasets',{'dataset': cu},**token_a)
            assert status == 200
            route = '/api/v1/datasets/' + saved['id']
            assert request(b,route,**token_b)[0] == 404
        with instance(tmp_path/'a', a):
            assert request(a, '/api/local-config')[1]['workspace_id'] == workspace
            assert request(a,route,**token_a)[0] == 401
            assert request(a,route,**auth(a))[1]['metadata'] == cu['metadata']

def test_duplicate_start_preserves_active_workspace(tmp_path):
    with tempfile.TemporaryDirectory() as sockdir:
        sock = Path(sockdir)/'service.sock'
        with instance(tmp_path, sock):
            marker = tmp_path/'jobs'/('a'*32)/'status.json'
            marker.parent.mkdir()
            marker.write_text('{"status":"running"}')
            duplicate = subprocess.run(
                [sys.executable, str(ROOT/'backend/server.py'), '--work-dir', str(tmp_path),
                 '--unix-socket', str(Path(sockdir)/'other.sock'), '--public-origin', ORIGIN],
                capture_output=True, text=True, timeout=15)
            assert duplicate.returncode and 'already has a running' in duplicate.stderr
            assert json.loads(marker.read_text())['status'] == 'running'
            assert request(sock, '/api/v1/health')[0] == 200
