"""Durable, single-worker queue with cooperative cancellation and a watchdog."""
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path
import os
import secrets
import subprocess
import sys
import threading
import time
from common import dump, read_json, write_job_status

TERMINAL = {'succeeded', 'failed', 'partial', 'cancelled', 'interrupted'}


def terminate_tree(process):
    if process.poll() is not None:
        return
    import psutil
    try:
        parent = psutil.Process(process.pid)
        children = parent.children(recursive=True)
        for child in reversed(children):
            try:
                child.kill()
            except psutil.NoSuchProcess:
                pass
        parent.kill()
        process.wait(timeout=5)
    except (psutil.NoSuchProcess, subprocess.TimeoutExpired):
        pass


class JobQueue:
    def __init__(self, work):
        self.work = Path(work)
        self.root = self.work/'jobs'
        self.root.mkdir(parents=True, exist_ok=True)
        self.lock, self.stopping = threading.Lock(), threading.Event()
        self.pool = ThreadPoolExecutor(max_workers=1)
        for folder in self.root.iterdir():
            if not folder.is_dir() or not (folder/'status.json').is_file():
                continue
            try:
                status = read_json(folder/'status.json')
                if status['status'] not in TERMINAL:
                    self.preserve_best(folder, 'interrupted', 'Service restarted; task interrupted. Current best retained if available; resubmit to run again.')
            except (OSError, ValueError, KeyError):
                continue

    def folder(self, jid):
        if len(jid) != 32 or any(c not in '0123456789abcdef' for c in jid):
            raise ValueError('Invalid job identifier.')
        folder = self.root/jid
        if not folder.is_dir():
            raise FileNotFoundError('Job not found.')
        return folder

    def submit(self, kind, payload):
        with self.lock:
            active = 0
            for p in self.root.glob('*/status.json'):
                try:
                    active += read_json(p)['status'] not in TERMINAL
                except (OSError, ValueError):
                    pass
            if active >= 16:
                raise ValueError('Compute queue is full. Wait or cancel a task.')
            jid = secrets.token_hex(16)
            folder = self.root/jid
            folder.mkdir()
            dump(folder/'input.json', dict(kind=kind, payload=payload))
            write_job_status(folder/'status.json', dict(status='queued', kind=kind, message='Waiting to start calculation'))
            self.pool.submit(self.execute, folder)
        return jid

    def cancel(self, jid):
        folder = self.folder(jid)
        status = read_json(folder/'status.json')
        if status['status'] not in TERMINAL:
            (folder/'cancel').touch()
        return dict(requested=True, status=status['status'])

    def preserve_best(self, folder, status, message):
        result = folder/'best.json'
        if result.exists():
            best = read_json(result)
            best.update(status='cancelled' if status == 'cancelled' else 'partial', converged=False,
                        termination=status, diagnostics=best.get('diagnostics', [])+[message])
            dump(folder/'result.json', best)
        write_job_status(folder/'status.json', dict(status=status, message=message, has_result=(folder/'result.json').exists()))

    def execute(self, folder):
        try:
            self._execute(folder)
        except Exception as exc:
            with (folder/'job.log').open('a', encoding='utf-8') as log:
                log.write(f'\nQueue failure: {type(exc).__name__}: {exc}\n')
            self.preserve_best(folder, 'failed', f'Queue failure: {exc}')

    def _execute(self, folder):
        if self.stopping.is_set() or (folder/'cancel').exists():
            write_job_status(folder/'status.json', dict(status='cancelled', message='Cancelled before execution.'))
            return
        request = read_json(folder/'input.json')
        budget = float(request['payload'].get('config', {}).get('budget_seconds', 0)) if request['kind'] == 'fit' else 600
        started = time.monotonic()
        cancelled_at = None
        env = os.environ.copy()
        env['PYTHONIOENCODING'] = 'utf-8'
        with (folder/'job.log').open('w', encoding='utf-8') as log:
            process = subprocess.Popen([sys.executable, str(Path(__file__).with_name('worker.py')), str(folder), str(self.work)],
                                       stdout=log, stderr=subprocess.STDOUT, env=env, start_new_session=os.name != 'nt',
                                       creationflags=subprocess.CREATE_NO_WINDOW if os.name=='nt' else 0)
            while process.poll() is None:
                now = time.monotonic()
                if self.stopping.is_set():
                    terminate_tree(process)
                    self.preserve_best(folder, 'interrupted', 'Service stopped; saved the last available candidate.')
                    return
                if (folder/'cancel').exists():
                    cancelled_at = cancelled_at or now
                    if now-cancelled_at > 3:
                        terminate_tree(process)
                        self.preserve_best(folder, 'cancelled', 'Cancelled; retained current best without convergence claims.')
                        return
                if budget > 0 and now-started > budget+20:
                    terminate_tree(process)
                    self.preserve_best(folder, 'partial' if request['kind'] == 'fit' else 'failed', 'Worker time budget exhausted; no convergence claim.')
                    return
                time.sleep(.15)
            status = read_json(folder/'status.json')
            if status['status'] not in TERMINAL:
                self.preserve_best(folder, 'failed', 'Compute process exited unexpectedly. Inspect the job log.')

    def close(self):
        self.stopping.set()
        self.pool.shutdown(wait=True, cancel_futures=True)
