"""Subprocess isolation for preprocessing, FEFF and fitting."""
import json
import sys
import traceback
import os
import subprocess
from pathlib import Path
from common import dump, read_json, write_job_status

# FEFF subprocesses inherit this worker's redirected logs without opening consoles.
if os.name == 'nt':
    class QuietPopen(subprocess.Popen):
        def __init__(self, *args, **kwargs):
            kwargs['creationflags'] = kwargs.get('creationflags', 0) | subprocess.CREATE_NO_WINDOW
            super().__init__(*args, **kwargs)
    subprocess.Popen = QuietPopen

job, work = Path(sys.argv[1]), Path(sys.argv[2])
request = read_json(job/'input.json')
kind, payload = request['kind'], request['payload']

def progress(value):
    value = value if isinstance(value, dict) else dict(message=value)
    write_job_status(job/'status.json', dict(status='running', kind=kind, **value))

try:
    progress('Preparing calculation')
    if kind == 'fit':
        from fitting import fit_dataset
        dataset = read_json(work/'datasets'/(payload['dataset_id']+'.json'))
        result = fit_dataset(dataset, payload, job, progress=progress, cancelled=lambda: (job/'cancel').exists(),
                             checkpoint=lambda value: dump(job/'best.json', value))
    elif kind == 'preprocess':
        from processing import process_dataset
        result = process_dataset(payload)
        dump(work/'spectra'/(result['metadata']['spectrum_id']+'.json'), result)
    elif kind == 'model':
        from model import build_model
        result = build_model(payload, work/'models', progress)
        dump(work/'model_records'/(result['metadata']['model_id']+'.json'), result)
    elif kind == 'prediction':
        from model import FeffProvider
        result = FeffProvider().predict(payload, work/'models', progress)
        model = result['model']
        dump(work/'model_records'/(model['metadata']['model_id']+'.json'), model)
    elif kind == 'legacy':
        from model import build
        result = build(payload, work/'models', progress)
    else:
        raise ValueError('Unknown task kind.')
    dump(job/'result.json', result)
    state = result.get('status', 'succeeded') if kind == 'fit' else 'succeeded'
    write_job_status(job/'status.json', dict(status=state, kind=kind, message=result.get('termination', 'Complete'), has_result=True))
except Exception as exc:
    traceback.print_exc()
    write_job_status(job/'status.json', dict(status='failed', kind=kind, message=str(exc)))
    sys.exit(1)
