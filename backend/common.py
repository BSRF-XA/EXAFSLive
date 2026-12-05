"""Small, dependency-free persistence helpers shared by workers and the HTTP service."""
import hashlib
import json
import math
import os
import tempfile
import time
from pathlib import Path

VERSION = '0.14.6'
SCHEMA_VERSION = 1


def dumps(value):
    return json.dumps(value, ensure_ascii=False, allow_nan=False, separators=(',', ':'))


def digest(value):
    raw = value if isinstance(value, str) else json.dumps(value, sort_keys=True, allow_nan=False)
    return hashlib.sha256(raw.encode('utf-8')).hexdigest()


def dump(path, value):
    path = Path(path)
    path.parent.mkdir(parents=True, exist_ok=True)
    fd, tmp = tempfile.mkstemp(prefix=path.name, suffix='.tmp', dir=path.parent)
    try:
        with os.fdopen(fd, 'w', encoding='utf-8') as stream:
            stream.write(dumps(value))
        # Windows may briefly deny replacement while a status reader has the
        # destination open. Keep the atomic write and retry only this transient
        # sharing conflict; permanent errors still propagate to the caller.
        for attempt in range(8):
            try:
                os.replace(tmp, path)
                break
            except PermissionError:
                if os.name != 'nt' or attempt == 7:
                    raise
                time.sleep(.01*(attempt+1))
    finally:
        if os.path.exists(tmp):
            os.unlink(tmp)


def read_json(path):
    return json.loads(Path(path).read_text(encoding='utf-8'))


def number(value, name, low=None, high=None):
    if isinstance(value, bool):
        raise ValueError(f'{name} must be a number.')
    value = float(value)
    if not math.isfinite(value) or (low is not None and value < low) or (high is not None and value > high):
        raise ValueError(f'{name} is outside its allowed range ({low}, {high}).')
    return value

def write_job_status(path, value):
    """Keep the queue and worker timestamps when replacing a status snapshot."""
    from datetime import datetime
    now = datetime.now().astimezone().isoformat(timespec='milliseconds')
    previous = read_json(path) if path.exists() else {}
    stamp = {key: previous[key] for key in ('queued_at', 'started_at', 'finished_at') if key in previous}
    if value['status'] == 'queued':
        stamp.setdefault('queued_at', now)
    elif value['status'] == 'running':
        stamp.setdefault('started_at', now)
    else:
        stamp.setdefault('finished_at', now)
    dump(path, {**value, **stamp})
