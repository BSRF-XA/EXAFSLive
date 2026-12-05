"""Structure-driven FEFF provider; preprocessing is independent of structure."""
import io
import time
import os
import hashlib
import shutil
import subprocess
import tempfile
import re
from pathlib import Path
from typing import Protocol
import numpy as np
from ase.io import read, write
from ase.neighborlist import neighbor_list
from scipy.interpolate import PPoly
from larch import __version__
from larch.xafs import feffpath
from common import VERSION, digest, dump, read_json, number
from processing import preprocess, process_dataset


class ForwardProvider(Protocol):
    capabilities: dict
    def build(self, request: dict, cache_root: Path, progress) -> dict: ...
    def predict(self, request: dict, cache_root: Path, progress) -> dict: ...


def read_structure(text, fmt):
    if fmt not in ('cif', 'xyz'):
        raise ValueError('Use a CIF or XYZ structure.')
    if not isinstance(text, str) or len(text.encode('utf-8')) > 2_000_000:
        raise ValueError('Structure exceeds 2 MB.')
    formula = None
    if fmt == 'xyz':
        lines=text.strip().splitlines()
        try:count=int(lines[0].strip())
        except (ValueError,IndexError):raise ValueError('XYZ must start with its atom count.') from None
        if len(lines)<count+2:
            raise ValueError('XYZ contains fewer atom rows than declared.')
        if any(line.strip() for line in lines[count+2:]):
            raise ValueError('XYZ contains multiple frames or extra atom rows. Export one structure per file.')
        # Use ASE's extended-XYZ header conventions, including unquoted flags
        # and the implicit periodicity of Lattice when pbc is omitted.
        from ase.io.extxyz import key_val_str_to_dict
        xyz_header=key_val_str_to_dict(lines[1])
        if np.any(xyz_header.get('pbc', 'Lattice' in xyz_header)):
            raise ValueError('This XYZ declares periodic boundaries. Import a CIF for a periodic structure.')
    if fmt == 'cif':
        from ase.io.cif import parse_cif
        from ase.formula import Formula
        block = next(parse_cif(io.StringIO(text)))
        occupancy = block.get('_atom_site_occupancy', [])
        if any(abs(float(value)-1) > 1e-6 for value in np.atleast_1d(occupancy)):
            raise ValueError('Resolve partial occupancies into an ordered structure before import.')
        declared = block.get('_chemical_formula_sum')
        if declared:
            try:
                formula = Formula(str(declared).replace(' ', '')).count()
            except (ValueError, AssertionError):
                pass
    source = io.BytesIO(text.encode()) if fmt == 'cif' else io.StringIO(text)
    atoms = read(source, format='extxyz' if fmt=='xyz' else fmt, index=0)
    if not 2 <= len(atoms) <= 2000 or not np.isfinite(atoms.positions).all():
        raise ValueError('Use 2–2000 atoms with finite coordinates.')
    if any(z < 1 or z > 98 for z in atoms.numbers):
        raise ValueError('Unsupported element.')
    for entry in atoms.info.get('occupancy', {}).values():
        if len(entry) != 1 or abs(sum(entry.values())-1) > 1e-6:
            raise ValueError('Resolve partial occupancies into an ordered structure before import.')
    if formula:
        counts = {symbol: atoms.get_chemical_symbols().count(symbol) for symbol in set(atoms.get_chemical_symbols())}
        if set(counts) != set(formula) or any(abs(counts.get(s, 0)/len(atoms)-n/sum(formula.values())) > .001 for s, n in formula.items()):
            raise ValueError('CIF symmetry expansion disagrees with its declared composition. Check symmetry operators, sites and occupancies.')
    if len(neighbor_list('d', atoms, .4, self_interaction=False)):
        raise ValueError('Atoms are closer than 0.4 Å, including periodic images. Resolve the overlap.')
    return atoms


def inspect_structure(payload):
    a = read_structure(payload['structure_text'], payload['format'])
    from structure_symmetry import distinct_sites
    sites = [dict(index=i+1, element=s, xyz=[round(float(v), 8) for v in p])
             for i, (s, p) in enumerate(zip(a.get_chemical_symbols(), a.positions))]
    inequivalent, symmetry = distinct_sites(a, sites)
    return dict(formula=a.get_chemical_formula(), periodic=bool(any(a.pbc)), atoms=len(a), cell=a.cell.tolist(),
                sites=sites, inequivalent_sites=inequivalent, symmetry=symmetry)


def edit_structure(payload):
    """Edit expanded sites; periodic edits are written as P1, never with stale symmetry."""
    from ase.data import atomic_numbers
    original = read_structure(payload['structure_text'], payload['format'])
    a = original.copy()
    sites = payload.get('sites')
    if not isinstance(sites, list) or len(sites) != len(a):
        raise ValueError('Provide one edited row for every input atom.')
    symbols, positions = [], []
    for row in sites:
        symbol = row.get('element')
        xyz = np.asarray(row.get('xyz'), float)
        if symbol not in atomic_numbers or not 1 <= atomic_numbers[symbol] <= 98:
            raise ValueError('Choose a valid chemical element.')
        if xyz.shape != (3,) or not np.isfinite(xyz).all() or np.max(np.abs(xyz)) > 10000:
            raise ValueError('Atom coordinates must be three finite values in angstroms.')
        symbols.append(symbol)
        positions.append(xyz)
    a.set_chemical_symbols(symbols)
    a.set_positions(positions)
    if any(a.pbc):
        cell = np.asarray(payload.get('cell', a.cell), float)
        if cell.shape != (3, 3) or not np.isfinite(cell).all() or np.linalg.det(cell) <= 1e-4 or np.max(np.abs(cell)) > 1000:
            raise ValueError('Use a finite, right-handed cell with nonzero volume.')
        # Explicit Cartesian editing: changing cell vectors leaves positions fixed.
        a.set_cell(cell, scale_atoms=False)
    _, _, distances = neighbor_list('ijd', a, .4, self_interaction=False)
    if len(distances):
        raise ValueError('Atoms are closer than 0.4 Å, including periodic images. Resolve the overlap.')
    a.info.clear()
    target_format = 'cif' if any(a.pbc) else 'xyz'
    stream = io.BytesIO() if target_format == 'cif' else io.StringIO()
    write(stream, a, format=target_format)
    text = stream.getvalue()
    if isinstance(text, bytes):
        text = text.decode('latin-1')
    result = inspect_structure(dict(structure_text=text, format=target_format))
    return dict(structure_text=text, format=target_format, inspection=result,
                provenance=dict(operation='Explicit Cartesian site/cell edit',
                                parent_sha256=digest(payload['structure_text']),
                                symmetry='P1 expanded sites' if any(a.pbc) else 'Finite cluster',
                                requires_new_feff=True))


def cluster(a, index, radius):
    if any(a.pbc):
        i, j, d = neighbor_list('ijD', a, radius, self_interaction=False)
        selected = i == index
        positions, numbers = d[selected], a.numbers[j[selected]]
    else:
        d = a.positions-a.positions[index]
        r = np.linalg.norm(d, axis=1)
        selected = (np.arange(len(a)) != index) & (r <= radius)
        positions, numbers = d[selected], a.numbers[selected]
    order = np.argsort(np.linalg.norm(positions, axis=1))
    positions, numbers = positions[order], numbers[order]
    if not len(positions):
        raise ValueError('No neighbors inside the cluster radius.')
    if len(positions) > 900:
        raise ValueError('Cluster exceeds 900 neighbors; reduce the radius.')
    if np.any(np.linalg.norm(positions, axis=1) < .4):
        raise ValueError('Overlapping atoms near the absorber.')
    return positions, numbers


def feff_settings(payload, radius):
    cfg = payload.get('feff_settings') or {}
    nleg = number(cfg.get('nleg', 6), 'maximum scattering legs', 2, 8)
    if nleg != int(nleg):
        raise ValueError('Maximum scattering legs must be an integer.')
    return dict(nleg=int(nleg), rpath=number(cfg.get('rpath', min(radius, 6)), 'maximum half-path length', .5, radius),
                kmax=number(cfg.get('kmax', 16), 'FEFF k maximum', 3, 20))


def feff_input(a, index, edge, radius, settings=None):
    from ase.data import chemical_symbols
    xyz, z = cluster(a, index, radius)
    cfg = feff_settings({'feff_settings': settings}, radius)
    from xraydb import xray_edge
    if xray_edge(a[index].symbol, edge) is None:
        raise ValueError(f'{a[index].symbol} has no tabulated {edge} edge. Choose an available edge.')
    species = sorted(set(map(int, z)))
    if len(species) > 7:
        raise ValueError('At most seven neighbor potentials are supported.')
    pots = {number: i+1 for i, number in enumerate(species)}
    lines = ['TITLE EXAFS Live '+a.get_chemical_formula(), f'EDGE {edge}', 'S02 1.0',
             'CONTROL 1 1 1 1 1 1', 'PRINT 1 0 0 0 0 3', f'EXAFS {cfg["kmax"]:.3f}', f'NLEG {cfg["nleg"]}',
             f'RPATH {cfg["rpath"]:.3f}', 'EXCHANGE 0', 'POTENTIALS', f'0 {a.numbers[index]} {a[index].symbol}']
    lines += [f'{pots[v]} {v} {chemical_symbols[v]}' for v in species]
    lines += ['ATOMS', f'0 0 0 0 {a[index].symbol}']
    lines += [f'{p[0]:.7f} {p[1]:.7f} {p[2]:.7f} {pots[int(v)]} {chemical_symbols[v]}' for p, v in zip(xyz, z)]
    return '\n'.join(lines+['END', '']), len(xyz)+1


def cache_valid(folder, key):
    try:
        marker = read_json(folder/'complete.json')
        if marker['input_sha256'] != key or not marker['files']:
            return False
        return all((folder/name).is_file() and digest((folder/name).read_text(encoding='utf-8')) == sha
                   for name, sha in marker['files'].items())
    except (OSError, ValueError, KeyError):
        return False


def feff_programs():
    from larch.xafs.feffrunner import FeffRunner, find_exe
    out = []
    for module in FeffRunner.Feff8l_modules:
        program = find_exe('feff8l_'+module)
        if program is None:
            raise RuntimeError(f'FEFF module is unavailable: {module}')
        out.append(dict(module=module, path=str(program), sha256=hashlib.sha256(Path(program).read_bytes()).hexdigest()))
    return out


def run_feff_checked(folder, programs, progress=lambda s: None):
    """Check every executable; caller supplies a fresh directory to exclude stale outputs."""
    records = []
    for item in programs:
        module = item['module']
        progress('Running FEFF8L: '+module)
        log = Path(folder)/('feffrun_'+module+'.log')
        with log.open('w', encoding='utf-8') as stream:
            result = subprocess.run([item['path']], cwd=folder, stdout=stream, stderr=subprocess.STDOUT,
                                    creationflags=subprocess.CREATE_NO_WINDOW if os.name == 'nt' else 0, timeout=560)
        records.append(dict(module=module, returncode=result.returncode, executable_sha256=item['sha256']))
        if result.returncode != 0:
            raise RuntimeError(f'FEFF {module} failed (exit {result.returncode}). Log: {log}')
    return records


class FeffProvider:
    capabilities = dict(id='feff8l', spectrum=True, path_contributions=True,
                        adjustable_parameters=['amplitude', 'de0', 'dr', 'sigma2'],
                        edges=['K', 'L1', 'L2', 'L3'], polarization='orientation-averaged',
                        units=dict(k='angstrom^-1', chi='dimensionless', positions='angstrom'))

    def predict(self, request, cache_root, progress=lambda s: None):
        """Structure-to-spectrum contract, also usable without experimental data.

        Future whole-spectrum providers implement this method and declare path
        contributions / adjustable parameters only when they support them.
        """
        from fitting import canonical_state
        from larch.xafs.xafsutils import KTOE
        model = self.build(request, cache_root, progress)
        kmax = min(number(request.get('kmax', 16), 'prediction kmax', 3, 16),
                   min(p['kmax'] for p in model['paths']))
        k = .05*np.arange(int(np.floor(kmax/.05))+1)
        state = canonical_state(model, request.get('state'))
        chi = np.zeros_like(k)
        valid = np.ones_like(k, dtype=bool)
        for item in model['paths']:
            group = state['groups'][item['group']]
            if not group['enabled']:
                continue
            path = feffpath(str(Path(cache_root)/model['metadata']['cache_id']/(item['id']+'.dat')))
            path._calc_chi(k=k, s02=group['amplitude'], e0=state['de0'], deltar=group['dr'], sigma2=group['sigma2'])
            chi += path.chi
            shifted = k*k-state['de0']/KTOE
            valid &= (shifted >= 0)&(shifted <= item['kmax']**2)
        if not valid.any():
            raise ValueError('Prediction has no valid k coverage.')
        return dict(kind='forward_prediction', schema_version=1, provider=self.capabilities,
                    k=k.tolist(), chi=chi.tolist(), valid=valid.tolist(),
                    units=dict(k='angstrom^-1', chi='dimensionless'),
                    valid_range=dict(kmin=float(k[valid][0]), kmax=float(k[valid][-1]),
                                     domain='Selected ordered structure, single site, orientation averaged; fixed FEFF paths'),
                    state=state, model=model, provenance=model['provenance'])

    def build(self, payload, cache_root, progress=lambda s: None):
        progress('Reading the atomic structure')
        a = read_structure(payload['structure_text'], payload['format'])
        site = number(payload['absorber_index'], 'absorber index', 1, len(a))
        if site != int(site):
            raise ValueError('Absorber index must be an integer.')
        index = int(site)-1
        if not 0 <= index < len(a):
            raise ValueError('Absorber index is out of range.')
        edge = payload.get('edge', 'K')
        if edge not in self.capabilities['edges']:
            raise ValueError('Supported edges: K, L1, L2, L3.')
        radius = number(payload.get('radius', 6), 'cluster radius', 3, 12)
        count = number(payload.get('maximum_paths', 48), 'maximum paths', 1, 128)
        if count != int(count):
            raise ValueError('Maximum paths must be an integer.')
        maxpaths = int(count)
        settings = feff_settings(payload, radius)
        inp, natoms = feff_input(a, index, edge, radius, settings)
        programs = feff_programs()
        executable_hashes = {p['module']: p['sha256'] for p in programs}
        key = digest(dict(contract='feff-checked-v2', larch=__version__, executables=executable_hashes, input=inp))
        folder = Path(cache_root)/key
        folder.mkdir(parents=True, exist_ok=True)
        reused = cache_valid(folder, key) and not payload.get('force_feff', False)
        started = time.monotonic()
        if not reused:
            for old in folder.glob('feff[0-9][0-9][0-9][0-9].dat'):
                old.unlink()
            (folder/'complete.json').unlink(missing_ok=True)
            (folder/'xmu.dat').unlink(missing_ok=True)
            attempt = Path(tempfile.mkdtemp(prefix='attempt-', dir=folder))
            (attempt/'feff.inp').write_text(inp, encoding='utf-8')
            (attempt/('source_structure.'+payload['format'])).write_text(payload['structure_text'], encoding='utf-8')
            execution = run_feff_checked(attempt, programs, progress)
            files = sorted(attempt.glob('feff[0-9][0-9][0-9][0-9].dat'))
            if not files or not (attempt/'xmu.dat').is_file():
                raise RuntimeError('FEFF did not produce complete output. Inspect the job and FEFF logs.')
            for file in attempt.iterdir():
                if file.is_file():
                    shutil.copy2(file, folder/file.name)
            files = sorted(folder.glob('feff[0-9][0-9][0-9][0-9].dat'))
            files += [folder/'xmu.dat', folder/'feff.inp']
            dump(folder/'complete.json', dict(created=time.time(), input_sha256=key, larch=__version__,
                                             execution=execution,
                                             files={f.name: digest(f.read_text(encoding='utf-8')) for f in files}))
        progress('Preparing scattering paths')
        objects = [feffpath(str(f)) for f in folder.glob('feff[0-9][0-9][0-9][0-9].dat')]
        objects.sort(key=lambda p: (p.reff, p.nleg, p.filename))
        selected_ids = payload.get('selected_paths')
        if selected_ids is not None:
            available_ids = {Path(p.filename).stem for p in objects}
            if not isinstance(selected_ids, list) or not set(selected_ids) <= available_ids or not 1 <= len(set(selected_ids)) <= 128:
                raise ValueError('Select 1–128 available paths.')
            selected = [p for p in objects if Path(p.filename).stem in selected_ids]
        else:
            selected = objects[:maxpaths]
        paths, groups = [], []
        for p in selected:
            name, ptype = Path(p.filename).stem, 'SS' if p.nleg == 2 else 'MS'
            chemical = '–'.join(x[0] for x in p.geom[1:])
            found = next((g for g in groups if g['type'] == ptype == 'SS' and g['chemical'] == chemical
                          and abs(g['reff']-p.reff) < 1e-6), None)
            if found is None:
                found = dict(id=f'g{len(groups)+1}', type=ptype, reff=float(p.reff), chemical=chemical, degen=0, count=0,
                             label=f'{a[index].symbol}–{chemical} · {p.reff:.3f} Å' if ptype == 'SS' else f'MS {name[4:]} · {chemical}')
                groups.append(found)
            found['degen'] += float(p.degen)
            found['count'] += 1
            splines = {}
            for n, spline in p.spline_coefs.items():
                pp = PPoly.from_spline(spline._eval_args)
                keep = np.flatnonzero(np.diff(pp.x) > 0)
                splines[n] = dict(x=np.r_[pp.x[keep], pp.x[keep[-1]+1]].tolist(), c=pp.c[:, keep].T.tolist())
            text = Path(p.filename).read_text(encoding='utf-8')
            paths.append(dict(id=name, reff=float(p.reff), degen=float(p.degen), nleg=int(p.nleg), group=found['id'],
                              kmax=min(float(p._feffdat.k.max()), settings['kmax']),
                              tabulated_kmax=float(p._feffdat.k.max()), splines=splines, geometry=[list(x) for x in p.geom],
                              feff_text=text, sha256=digest(text)))
        if not paths:
            raise ValueError('No usable paths were selected.')
        groups.sort(key=lambda g: (g['type'] != 'SS', g['reff']))
        xyz, z = cluster(a, index, radius)
        model = dict(paths=paths, groups=groups, provider=self.capabilities,
                     catalog=[dict(id=Path(p.filename).stem, reff=float(p.reff), nleg=int(p.nleg), degen=float(p.degen)) for p in objects],
                     metadata=dict(formula=a.get_chemical_formula(), absorber=a[index].symbol, absorber_index=index+1, edge=edge,
                                   structure_name=Path(payload.get('structure_name', 'Structure')).name,
                                   periodic=bool(any(a.pbc)), cluster_atoms=natoms, cluster_radius=radius,
                                   available_paths=len(objects), selected_paths=len(paths), selection='Effective distance / explicit selection',
                                   feff_reused=reused, feff_seconds=round(time.monotonic()-started, 3),
                                   model_id=digest(dict(cache=key, paths=[p['id'] for p in paths])), cache_id=key),
                     local_environment=dict(cell=a.cell.tolist() if any(a.pbc) else None, cell_origin=(-a.positions[index]).tolist(), absorber_z=int(a.numbers[index]), absorber_position=[0, 0, 0],
                                            neighbor_z=z.tolist(), relative_positions=xyz.tolist(),
                                            periodic=bool(any(a.pbc)), radius=radius, units='angstrom'),
                     provenance=dict(version=VERSION, larch=__version__, structure_sha256=digest(payload['structure_text']),
                                     feff_input=inp, feff_settings=settings, potential='FEFF default non-self-consistent; no SCF card',
                                     feff_execution=read_json(folder/'complete.json').get('execution'),
                                     polarization='Orientation averaged',
                                     convergence='Not established by a single FEFF run; compare cluster radius, RPATH, NLEG and retained paths'))
        dump(folder/'model.json', model)
        return model


def build_model(payload, cache_root, progress=lambda s: None):
    return FeffProvider().build(payload, cache_root, progress)


def combine(processed, model):
    if (processed['metadata']['absorber'], processed['metadata']['edge']) != (model['metadata']['absorber'], model['metadata']['edge']):
        raise ValueError('Spectrum and structure must use the same absorber and edge.')
    if min(p['kmax'] for p in model['paths']) < processed['k'][-1]:
        raise ValueError('FEFF does not cover the experimental k grid.')
    return {**processed, **{k: model[k] for k in ('paths', 'groups', 'provider', 'local_environment', 'catalog')},
            'metadata': {**processed['metadata'], **model['metadata']},
            'provenance': {**processed['provenance'], **model['provenance']}}


def build(payload, cache_root, progress=lambda s: None):
    """Compatibility entry point for the 0.6 API and four-system regression."""
    model = build_model(payload, cache_root, progress)
    processed = process_dataset({**payload, 'element': model['metadata']['absorber']})
    result = combine(processed, model)
    total = np.zeros(len(result['k']))
    folder = Path(cache_root)/model['metadata']['cache_id']
    for item in model['paths']:
        p = feffpath(str(folder/(item['id']+'.dat')))
        p._calc_chi(k=np.array(result['k']), s02=.9, e0=0, deltar=0, sigma2=.003)
        total += p.chi
    result['validation_chi'] = total.tolist()
    return result
