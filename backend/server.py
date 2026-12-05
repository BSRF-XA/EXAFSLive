"""Single-user local web app and versioned scientific compute API."""
import argparse
import importlib.util
import json
import os
import re
import secrets
import signal
import socket
import sys
import threading
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from urllib.parse import urlsplit
sys.path.insert(0,str(Path(__file__).resolve().parent))
from common import VERSION, digest, dump, read_json, dumps
from jobs import JobQueue
from projects import pack, unpack

ROOT = Path(__file__).resolve().parents[1]


class LocalHTTPServer(ThreadingHTTPServer):
    # Python 3.12 inherits a TCP listen backlog of only 5. Independent browser
    # processes can open six connections each while importing the module graph.
    # Winsock refuses overflow connections before an HTTP handler sees them.
    # Reserve space before bind/activate; assigning it after construction is too late.
    request_queue_size = 128
    daemon_threads = True
    allow_reuse_address = os.name != 'nt'

    def server_bind(self):
        if os.name == 'nt':
            self.socket.setsockopt(socket.SOL_SOCKET,socket.SO_EXCLUSIVEADDRUSE,1)
        super().server_bind()


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument('--port', type=int, default=8765)
    parser.add_argument('--port-count', type=int, default=1)
    parser.add_argument('--ready-file', default='')
    parser.add_argument('--host', default='127.0.0.1')
    parser.add_argument('--work-dir', default=str(ROOT/'work'))
    parser.add_argument('--instance-id', default='')
    parser.add_argument('--unix-socket', type=Path, help='Private socket for the authenticated reverse proxy')
    parser.add_argument('--public-origin', help='Browser origin, for example https://xafs.example.org')
    args = parser.parse_args()
    if bool(args.unix_socket) != bool(args.public_origin):
        parser.error('--unix-socket and --public-origin must be supplied together')
    if args.host != '127.0.0.1':
        parser.error('For network access use the authenticated reverse proxy and --unix-socket.')
    if args.unix_socket:
        origin = urlsplit(args.public_origin)
        if (origin.scheme not in ('http', 'https') or not origin.hostname or origin.username is not None
                or origin.password is not None or origin.path or origin.query or origin.fragment
                or args.ready_file or args.instance_id or not args.unix_socket.is_absolute()):
            parser.error('Use an absolute socket path and a single HTTP(S) origin without path or credentials.')
        os.umask(0o077)
    work = Path(args.work_dir).resolve()
    work.mkdir(parents=True, exist_ok=True)
    # Acquire ownership before queue recovery can change any existing job status.
    import fcntl
    work_lock = (work/'.service.lock').open('a')
    try:
        fcntl.flock(work_lock, fcntl.LOCK_EX | fcntl.LOCK_NB)
    except BlockingIOError:
        parser.error('This workspace already has a running EXAFS Live instance.')
    for var in ('OMP_NUM_THREADS', 'MKL_NUM_THREADS', 'OPENBLAS_NUM_THREADS'):
        os.environ.setdefault(var, '1')
    os.environ.setdefault('LARCHDIR', str(work/'larch'))
    os.environ.setdefault('MPLCONFIGDIR', str(work/'matplotlib'))
    token = secrets.token_urlsafe(32)
    workspace_file = work/'workspace.json'
    if not workspace_file.exists():
        dump(workspace_file, {'id': secrets.token_hex(16)})
    workspace_id = read_json(workspace_file)['id']
    queue = JobQueue(work)

    def record_path(kind, identifier):
        if not re.fullmatch('[a-f0-9]{64}', identifier):
            raise ValueError('Invalid record identifier.')
        return work/kind/(identifier+'.json')

    def example():
        data = read_json(ROOT/'dist/data.json')
        for p in data['paths']:
            path = ROOT/'reference/feff'/(p['id']+'.dat')
            p['feff_text'] = path.read_text(encoding='utf-8')
            p['sha256'] = digest(p['feff_text'])
        data['metadata'] = {**data.get('metadata', {}), 'formula': 'Cu', 'absorber': 'Cu', 'edge': 'K',
                            'spectrum_name': 'Cu foil · 10 K', 'structure_name': 'Prepared FCC Cu',
                            'selected_paths': len(data['paths']), 'available_paths': len(data['paths']),
                            'feff_reused': True, 'model_id': digest([p['sha256'] for p in data['paths']]),
                            'spectrum_id': digest(data['experiment'])}
        data['provenance'].setdefault('preprocessing', dict(ft_kmin=2.5, ft_kmax=13, dk=1, rbkg=1))
        data['provenance']['version'] = VERSION
        data['provider'] = dict(id='feff8l', spectrum=True, path_contributions=True,
                                adjustable_parameters=['amplitude', 'de0', 'dr', 'sigma2'])
        return data

    class Handler(SimpleHTTPRequestHandler):
        extensions_map = {**SimpleHTTPRequestHandler.extensions_map, '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css', '.svg': 'image/svg+xml'}
        def __init__(self, *a, **kw):
            super().__init__(*a, directory=str(ROOT/'dist'), **kw)

        def translate_path(self, path):
            # Version the entire module/worker graph, including relative imports.
            # The base URL in index.html separates it from pre-upgrade caches.
            path = re.sub(r'^/_ui/[A-Za-z0-9._-]+/', '/', path)
            return super().translate_path(path)

        def parse_request(self):
            if not super().parse_request():
                return False
            if args.unix_socket and self.headers.get('Host') not in local_hosts:
                self.send_error(403, 'Incorrect site address')
                return False
            return True

        def log_message(self, *a):
            pass

        def list_directory(self, path):
            self.send_error(403)
            return None

        def end_headers(self):
            origin = self.headers.get('Origin')
            if origin in origins:
                self.send_header('Access-Control-Allow-Origin', origin)
                self.send_header('Vary', 'Origin')
            self.send_header('X-Content-Type-Options', 'nosniff')
            self.send_header('Referrer-Policy', 'same-origin')
            # A portable installation is updated in place. Never mix cached UI
            # modules with newly installed HTML, even within a patch release.
            self.send_header('Cache-Control', 'no-store')
            super().end_headers()

        def binary(self, raw, content_type, code=200, filename=None):
            self.send_response(code)
            self.send_header('Content-Type', content_type)
            self.send_header('Content-Length', str(len(raw)))
            if filename:
                self.send_header('Content-Disposition', f'attachment; filename="{filename}"')
            self.end_headers()
            try:
                self.wfile.write(raw)
            except (BrokenPipeError, ConnectionResetError):
                pass

        def reply(self, value, code=200):
            self.binary(dumps(value).encode('utf-8'), 'application/json; charset=utf-8', code)

        def authorized(self):
            return self.headers.get('Origin') in (None, *origins) and secrets.compare_digest(self.headers.get('X-EXAFS-Token', ''), token)

        def body(self, binary=False):
            size = int(self.headers.get('Content-Length', '0'))
            if not 0 < size <= 100_000_000:
                raise ValueError('Request must be between 1 byte and 100 MB.')
            raw = self.rfile.read(size)
            if binary:
                return raw
            if 'application/json' not in self.headers.get('Content-Type', ''):
                raise ValueError('JSON request required.')
            return json.loads(raw, parse_constant=lambda s: (_ for _ in ()).throw(ValueError('Nonfinite JSON value')))

        def do_OPTIONS(self):
            if self.headers.get('Origin') not in origins:
                self.reply({'error': 'Origin not allowed'}, 403)
                return
            self.send_response(204)
            self.send_header('Access-Control-Allow-Methods', 'GET, POST, OPTIONS')
            self.send_header('Access-Control-Allow-Headers', 'Content-Type, X-EXAFS-Token')
            self.end_headers()

        def do_GET(self):
            route = urlsplit(self.path).path
            try:
                if route in ('/api/health', '/api/v1/health'):
                    if self.headers.get('Origin') not in (None, *origins):
                        self.reply({'error': 'Origin not allowed'}, 403)
                        return
                    self.reply(dict(service='EXAFS Live', version=VERSION, instance_id=args.instance_id,
                                    dependencies={n: importlib.util.find_spec(n) is not None for n in ('larch', 'ase', 'botorch')}))
                    return
                if route == '/api/local-config':
                    if self.headers.get('Host') not in local_hosts or self.headers.get('Origin') not in (None, *origins):
                        self.reply({'error': 'Open the configured demo address or supply a service token.'}, 403)
                        return
                    self.reply(dict(token=token, workspace_id=workspace_id))
                    return
                if not route.startswith('/api/'):
                    super().do_GET()
                    return
                if not self.authorized():
                    self.reply({'error': 'Invalid token or origin'}, 401)
                    return
                if route in ('/api/check', '/api/v1/check'):
                    self.reply(dict(connected=True))
                    return
                if route == '/api/v1/example':
                    self.reply(example())
                    return
                match = re.fullmatch(r'/api/(?:v1/)?(?:jobs|fits)/([a-f0-9]{32})(?:/(result|log|best))?', route)
                if match:
                    folder = queue.folder(match[1])
                    if match[2] == 'log':
                        path = folder/'job.log'
                        self.reply(dict(log=path.read_text(encoding='utf-8', errors='replace')[-20000:] if path.exists() else ''))
                    else:
                        name = {'result': 'result.json', 'best': 'best.json'}.get(match[2], 'status.json')
                        if not (folder/name).exists():
                            self.reply({'error': 'Result not ready'}, 409)
                        else:
                            self.reply(read_json(folder/name))
                    return
                match = re.fullmatch(r'/api/v1/(spectra|models|datasets)/([a-f0-9]{64})', route)
                if match:
                    self.reply(read_json(record_path({'models': 'model_records'}.get(match[1], match[1]), match[2])))
                    return
                self.reply({'error': 'Not found'}, 404)
            except FileNotFoundError:
                self.reply({'error': 'Record not found'}, 404)
            except Exception as exc:
                self.reply({'error': str(exc)}, 400)

        def do_POST(self):
            if not self.authorized():
                self.reply({'error': 'Invalid token or origin'}, 401)
                return
            route = urlsplit(self.path).path
            try:
                if route == '/api/v1/shutdown' and args.instance_id:
                    self.reply(dict(stopping=True))
                    threading.Thread(target=server.shutdown, daemon=True).start()
                    return
                if route == '/api/v1/projects/import':
                    self.reply(unpack(self.body(binary=True)))
                    return
                payload = self.body()
                if not isinstance(payload, dict):
                    raise ValueError('Request must be an object.')
                if route == '/api/v1/structures/edit':
                    from model import edit_structure
                    self.reply(edit_structure(payload))
                    return
                if route in ('/api/inspect', '/api/v1/inspect'):
                    from model import inspect_structure
                    self.reply(inspect_structure(payload))
                    return
                if route == '/api/v1/projects':
                    raw = pack(payload)
                    pid = digest(payload)
                    output = work/'projects'/(pid+'.exafslive')
                    output.parent.mkdir(parents=True, exist_ok=True)
                    output.write_bytes(raw)
                    self.binary(raw, 'application/zip', filename='EXAFS-Live.exafslive')
                    return
                if route == '/api/v1/datasets':
                    data = payload.get('dataset')
                    if not isinstance(data, dict) or not all(k in data for k in ('k', 'ktoe', 'experiment', 'paths', 'groups', 'metadata')):
                        raise ValueError('Invalid processed dataset.')
                    if len(data['paths']) > 128 or not data['paths']:
                        raise ValueError('A fitted dataset requires 1–128 FEFF paths.')
                    identifier = digest(data)
                    dump(record_path('datasets', identifier), data)
                    self.reply(dict(id=identifier, spectrum_id=data['metadata'].get('spectrum_id'), model_id=data['metadata'].get('model_id')))
                    return
                match = re.fullmatch(r'/api/v1/(?:jobs|fits)/([a-f0-9]{32})/cancel', route)
                if match:
                    self.reply(queue.cancel(match[1]))
                    return
                kinds = {'/api/jobs': 'legacy', '/api/v1/preprocess': 'preprocess', '/api/v1/spectra': 'preprocess',
                         '/api/v1/models': 'model', '/api/v1/fits': 'fit', '/api/v1/predictions': 'prediction'}
                if route in kinds:
                    kind = kinds[route]
                    if kind == 'fit':
                        from schemas import FitConfig
                        FitConfig.parse(payload.get('config', {}))
                        data = read_json(record_path('datasets', payload['dataset_id']))
                        for field in ('spectrum_id', 'model_id'):
                            if payload.get(field) != data['metadata'].get(field):
                                raise ValueError('The submitted spectrum/model revision does not match the stored dataset.')
                    jid = queue.submit(kind, payload)
                    self.reply(dict(id=jid, kind=kind), 202)
                    return
                self.reply({'error': 'Not found'}, 404)
            except FileNotFoundError:
                self.reply({'error': 'Dataset not found. Register the current dataset before fitting.'}, 404)
            except Exception as exc:
                self.reply({'error': str(exc)}, 400)

    if not 1 <= args.port_count <= 50:
        raise ValueError('Port count must be between 1 and 50.')
    if args.unix_socket:
        from socketserver import ThreadingUnixStreamServer
        class GatewayServer(ThreadingUnixStreamServer):
            daemon_threads = True
            request_queue_size = 128
        local_hosts = {origin.netloc}
        origins = {args.public_origin}
        server = GatewayServer(str(args.unix_socket), Handler)
        args.unix_socket.chmod(0o660)
    else:
        for port in range(args.port,args.port+args.port_count):
            try:
                server = LocalHTTPServer((args.host, port), Handler)
                break
            except OSError as exc:
                # Advance only for a genuinely occupied port, preserving real errors.
                if exc.errno not in (48,98,10048) and not (os.name=='nt' and getattr(exc,'winerror',exc.errno) in (10048,10013)):raise
        else:
            raise OSError('All requested local service ports are occupied.')
        args.port=server.server_port
        local_hosts={f'127.0.0.1:{args.port}',f'localhost:{args.port}'}
        origins={f'http://{h}' for h in local_hosts}
    if args.ready_file:
        Path(args.ready_file).write_text(dumps(dict(url=f'http://{args.host}:{args.port}',pid=os.getpid(),instance_id=args.instance_id,version=VERSION)),encoding='utf-8')
    def stop(*_):
        threading.Thread(target=server.shutdown, daemon=True).start()
    signal.signal(signal.SIGTERM, stop)
    if args.unix_socket:
        print('EXAFS Live ready on private socket', flush=True)
    else:
        print(f'Open http://{args.host}:{args.port}\nCompute service token: {token}', flush=True)
    try:
        server.serve_forever()
    except KeyboardInterrupt:
        pass
    finally:
        server.server_close()
        queue.close()
        if args.unix_socket:
            args.unix_socket.unlink(missing_ok=True)
        work_lock.close()


if __name__ == '__main__':
    main()
