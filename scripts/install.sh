#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")/.."
python_bin=${PYTHON_BIN:-python3.12}
"$python_bin" -c 'import platform, sys; assert sys.platform == "linux" and platform.machine() == "x86_64" and sys.version_info[:2] == (3,12), "Requires Linux x86_64 and CPython 3.12"'
"$python_bin" -m venv .venv
py=.venv/bin/python
"$py" -m pip install --upgrade pip
# Fetch only the CPU Torch wheel here. All its dependencies use the regular index.
wheel_dir=$(mktemp -d)
trap 'rm -f -- "$wheel_dir"/*.whl; rmdir -- "$wheel_dir"' EXIT
"$py" -m pip download --no-deps --index-url https://download.pytorch.org/whl/cpu --dest "$wheel_dir" 'torch==2.14.1+cpu'
"$py" -m pip install -c constraints-linux-cpu.txt -r requirements-compute.txt "$wheel_dir"/*.whl
"$py" -m pip check
"$py" scripts/doctor.py
