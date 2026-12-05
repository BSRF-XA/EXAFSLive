#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")/.."
py=${EXAFS_PYTHON:-.venv/bin/python}
run=${1:-work/verification-$(date +%Y%m%d-%H%M%S)}
mkdir -p "$run"
run=$(cd "$run" && pwd)
export LARCHDIR="$run/larch" MPLCONFIGDIR="$run/mpl" MPLBACKEND=Agg
export OPENBLAS_NUM_THREADS=1 MKL_NUM_THREADS=1 OMP_NUM_THREADS=1
"$py" scripts/doctor.py
"$py" -m pytest -q tests --basetemp="$run/pytest"
for script in tests/test_*.mjs; do node "$script"; done
node tests/imports.mjs
node scripts/validate.mjs
"$py" scripts/test_api.py "$run/api"
"$py" scripts/test_multisystem.py "$run/feff"
node scripts/validate_imports.mjs "$run/feff"
node scripts/validate_fit.mjs "$run/api"
