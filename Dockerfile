FROM public.ecr.aws/docker/library/python:3.12-slim-bookworm
WORKDIR /opt/exafslive
ENV PIP_NO_CACHE_DIR=1 PIP_DISABLE_PIP_VERSION_CHECK=1 MPLBACKEND=Agg PYTHONDONTWRITEBYTECODE=1
RUN apt-get update && apt-get install -y --no-install-recommends libgfortran5 libgomp1 \
    && rm -rf /var/lib/apt/lists/*
COPY requirements-compute.txt constraints-linux-cpu.txt ./
COPY backend/ backend/
COPY scripts/install.sh scripts/doctor.py scripts/
RUN bash scripts/install.sh
COPY dist/ dist/
COPY reference/ reference/
COPY examples/ examples/
# Git checkouts can inherit umask 077. The runtime user must be able to read the shipped files.
RUN chmod -R a+rX backend dist examples reference scripts requirements-compute.txt constraints-linux-cpu.txt \
    && install -d -m 0700 -o 10001 -g 101 /data \
    && install -d -m 0750 -o 10001 -g 101 /run/exafs
ENV HOME=/data OMP_NUM_THREADS=1 MKL_NUM_THREADS=1 OPENBLAS_NUM_THREADS=1
USER 10001:101
ENTRYPOINT ["/opt/exafslive/.venv/bin/python", "-u", "backend/server.py"]
