"""Portable JSON-only projects. Archives are read in memory, never extracted."""
import io
import json
import math
from zipfile import ZipFile, ZIP_DEFLATED
from common import VERSION, dumps

MAX_PROJECT_BYTES = 100_000_000


def validate_project(project):
    if not isinstance(project, dict) or project.get('schema_version') != 1:
        raise ValueError('Unsupported project schema. Expected EXAFS Live project version 1.')
    spectra = project.get('spectra')
    if not isinstance(spectra, list) or not 1 <= len(spectra) <= 100:
        raise ValueError('A project must contain 1–100 spectra.')
    seen = set()
    for record in spectra:
        if not isinstance(record, dict) or not isinstance(record.get('id'), str) or record['id'] in seen:
            raise ValueError('Project spectrum identifiers must be unique strings.')
        seen.add(record['id'])
        if not isinstance(record.get('name'), str) or not isinstance(record.get('raw'), dict):
            raise ValueError('Invalid spectrum record.')
        raw = record['raw']
        if not isinstance(raw.get('energy'), list) or not isinstance(raw.get('mu'), list) or len(raw['energy']) != len(raw['mu']):
            raise ValueError('Invalid raw spectrum arrays.')
        if not 2 <= len(raw['energy']) <= 200000 or any(isinstance(v, bool) or not isinstance(v, (int, float)) or not math.isfinite(v) for key in ('energy', 'mu') for v in raw[key]):
            raise ValueError('Spectrum arrays must contain 2–200000 finite numeric values.')
        if min(raw['energy']) <= 0 or max(raw['energy']) <= min(raw['energy']):
            raise ValueError('Project spectrum energy must be positive and span a nonzero interval.')
        if 'mask' in raw and (not isinstance(raw['mask'], list) or len(raw['mask']) != len(raw['energy']) or any(not isinstance(v, bool) for v in raw['mask'])):
            raise ValueError('Invalid project data mask.')
        processed = record.get('processed')
        if processed is not None:
            if not isinstance(processed, dict) or not all(k in processed for k in ('k', 'kstep', 'nfft', 'experiment', 'metadata')):
                raise ValueError('Invalid processed spectrum record.')
            if len(processed['k']) != len(processed['experiment'].get('chi', [])):
                raise ValueError('Processed k and chi arrays have different lengths.')
        if record.get('modelId') and record['modelId'] not in project.get('models', {}):
            raise ValueError('A referenced project model is missing.')
    models = project.get('models', {})
    if not isinstance(models, dict) or len(models) > 100:
        raise ValueError('Invalid project model collection.')
    for item in models.values():
        model = item.get('result', {}) if isinstance(item, dict) else {}
        if not isinstance(model.get('paths'), list) or not 1 <= len(model['paths']) <= 128 or not model.get('groups'):
            raise ValueError('A project model requires groups and 1–128 paths.')
    encoded = dumps(project).encode('utf-8')
    if len(encoded) > MAX_PROJECT_BYTES:
        raise ValueError('Project exceeds the 100 MB uncompressed limit.')
    return encoded


def pack(project):
    encoded = validate_project(project)
    output = io.BytesIO()
    with ZipFile(output, 'w', ZIP_DEFLATED) as archive:
        archive.writestr('manifest.json', dumps(dict(format='EXAFS Live', schema_version=1, version=VERSION, content='project.json')))
        archive.writestr('project.json', encoded)
    return output.getvalue()


def unpack(raw):
    if len(raw) > MAX_PROJECT_BYTES:
        raise ValueError('Project archive exceeds 100 MB.')
    with ZipFile(io.BytesIO(raw)) as archive:
        infos = archive.infolist()
        if len(infos) != 2 or {f.filename for f in infos} != {'manifest.json', 'project.json'}:
            raise ValueError('Project must contain exactly manifest.json and project.json.')
        if sum(f.file_size for f in infos) > MAX_PROJECT_BYTES:
            raise ValueError('Project expanded size exceeds 100 MB.')
        manifest = json.loads(archive.read('manifest.json'))
        if manifest.get('format') != 'EXAFS Live' or manifest.get('schema_version') != 1:
            raise ValueError('Unsupported project format.')
        project = json.loads(archive.read('project.json'), parse_constant=lambda s: (_ for _ in ()).throw(ValueError('Nonfinite JSON value')))
        validate_project(project)
        return project
