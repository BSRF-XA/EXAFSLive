"""Report installed compute libraries and the Linux FEFF programs used by this release."""
import importlib.metadata
import json
import os
from pathlib import Path
import platform
import shutil
import sys
import tempfile

ROOT = Path(__file__).resolve().parents[1]
requirements = (ROOT/'requirements-compute.txt').read_text().splitlines()
packages = [line.split('==')[0].split('>=')[0] for line in requirements if line.strip()]
versions = {}
for package in packages:
    try:
        versions[package] = importlib.metadata.version(package)
    except importlib.metadata.PackageNotFoundError:
        versions[package] = None
print(json.dumps(dict(python=sys.version.split()[0],platform=platform.platform(),
                      packages=versions,node=shutil.which('node')),indent=2))
if any(value is None for value in versions.values()):
    raise SystemExit('Missing runtime dependencies. Run scripts/install.sh.')

with tempfile.TemporaryDirectory(prefix='exafslive-doctor-') as scratch:
    os.environ.setdefault('LARCHDIR',str(Path(scratch)/'larch'))
    os.environ.setdefault('MPLCONFIGDIR',str(Path(scratch)/'matplotlib'))
    sys.path.insert(0,str(ROOT/'backend'))
    from model import feff_programs
    programs = feff_programs()
    for item in programs:
        if not os.access(item['path'],os.X_OK):
            raise SystemExit('FEFF program lacks execute permission: '+item['module'])
    print('Executable FEFF8L modules: '+', '.join(item['module'] for item in programs))
