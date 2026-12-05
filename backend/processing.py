"""Spectrum-only Larch preprocessing; never requires an atomic structure or FEFF."""
import numpy as np
from larch import Group, __version__
from larch.xafs import pre_edge, autobk, ftwindow, find_e0
from larch.xafs.xafsutils import KTOE
from xraydb import xray_edge, xray_edges
from common import VERSION, digest, number


def preprocess(payload, element=None, edge=None):
    element = element or payload.get('element')
    edge = edge or payload.get('edge', 'K')
    if edge not in ('K', 'L1', 'L2', 'L3'):
        raise ValueError('Supported edges: K, L1, L2, L3.')
    cfg = dict(payload.get('processing') or {})
    raw = payload['spectrum']
    e, mu = np.asarray(raw['energy'], float), np.asarray(raw['mu'], float)
    if e.ndim != 1 or mu.shape != e.shape or not 50 <= len(e) <= 200000:
        raise ValueError('Spectrum must contain 50–200000 energy / signal pairs.')
    if not np.isfinite(e).all() or not np.isfinite(mu).all() or np.min(e) <= 0:
        raise ValueError('Energy and signal must be finite, and energy positive.')
    mask = np.asarray(raw.get('mask', np.ones(len(e))), bool)
    if mask.shape != e.shape:
        raise ValueError('Bad-point mask has the wrong length.')
    shift = number(cfg.get('energy_shift', 0), 'energy shift', -1000, 1000)
    e, mu = e[mask] + shift, mu[mask]
    order = np.argsort(e)
    e, mu = e[order], mu[order]
    unique, inv = np.unique(e, return_inverse=True)
    repeats = len(e)-len(unique)
    if repeats:
        mu, e = np.bincount(inv, weights=mu)/np.bincount(inv), unique
    if len(e) < 50:
        raise ValueError('At least 50 distinct usable energies are required.')
    tab = xray_edge(element, edge)
    if tab is None:
        raise ValueError('Choose a valid element and absorption edge.')
    e0 = cfg.get('e0', payload.get('e0'))
    if e0 is None:
        near = (e > tab.energy-120) & (e < tab.energy+120)
        if near.sum() < 8:
            raise ValueError('The spectrum does not cover the selected edge. Check element and energy units.')
        e0 = float(find_e0(e[near], mu[near]))
    e0 = number(e0, 'E0', tab.energy-150, tab.energy+150)
    higher = [v.energy for v in xray_edges(element).values() if v.energy > tab.energy+5]
    end = min(e[-1], min(higher)-25 if higher else e[-1])
    keep = e <= end
    e, mu = e[keep], mu[keep]
    if len(e) < 50 or e0-e[0] < 50 or end-e0 < 220:
        raise ValueError('Need at least 50 eV pre-edge and 220 eV of isolated post-edge data. Raw preview remains available.')
    pre1 = number(cfg.get('pre1', max(-150, e[0]-e0+2)), 'pre1')
    pre2 = number(cfg.get('pre2', -30), 'pre2')
    norm1 = number(cfg.get('norm1', 150 if end-e0 > 400 else 80), 'norm1')
    norm2 = number(cfg.get('norm2', min(1000, end-e0-5)), 'norm2')
    if not pre1 < pre2 < 0 < norm1 < norm2 or e0+pre1 < e[0] or e0+norm2 > end:
        raise ValueError('Pre-edge and normalization intervals must be ordered and inside the data.')
    if ((e >= e0+pre1)&(e <= e0+pre2)).sum() < 3 or ((e >= e0+norm1)&(e <= e0+norm2)).sum() < 5:
        raise ValueError('Too few points in the selected processing intervals.')
    degree = number(cfg.get('nnorm', 2), 'normalization degree', 0, 3)
    if degree != int(degree):
        raise ValueError('Normalization polynomial degree must be an integer.')
    nnorm = int(degree)
    rbkg = number(cfg.get('rbkg', 1), 'Rbkg', .1, 3)
    bgmin = number(cfg.get('background_kmin', 0), 'background kmin', 0, 12)
    requested = number(cfg.get('background_kmax', 14), 'background kmax', 3, 16)
    kmax = np.floor(min(requested, np.sqrt((end-e0)/KTOE))/.05)*.05
    if bgmin >= kmax:
        raise ValueError('Background k interval is empty.')
    g = Group(energy=e, mu=mu)
    pre_edge(g, e0=e0, pre1=pre1, pre2=pre2, norm1=norm1, norm2=norm2, nnorm=nnorm)
    if not np.isfinite(g.edge_step) or g.edge_step <= 0:
        raise ValueError('A positive absorption edge step is required. Check signal mapping.')
    bgweight = number(cfg.get('background_kweight', 2), 'background k weight', 0, 3)
    bgdk = number(cfg.get('background_dk', 1), 'background taper', .01, 4)
    nclamp = number(cfg.get('background_nclamp', 3), 'background endpoint count', 0, 20)
    if nclamp != int(nclamp):
        raise ValueError('Background endpoint count must be an integer.')
    clamp_lo = number(cfg.get('background_clamp_lo', 0), 'low-energy clamp', 0, 100)
    clamp_hi = number(cfg.get('background_clamp_hi', 1), 'high-energy clamp', 0, 100)
    autobk(g, rbkg=rbkg, kmin=bgmin, kmax=kmax, kweight=bgweight, dk=bgdk, win='hanning', kstep=.05,
           nclamp=int(nclamp), clamp_lo=clamp_lo, clamp_hi=clamp_hi)
    k = .05*np.arange(int(round(kmax/.05))+1)
    if k[-1] > g.k[-1]+1e-8:
        raise ValueError('Background extraction returned insufficient k coverage.')
    ftmin = number(cfg.get('ft_kmin', 2.5), 'FT kmin', 0, 15)
    dk = number(cfg.get('dk', 1), 'window width', .1, 4)
    ftmax = min(number(cfg.get('ft_kmax', payload.get('ft_kmax', 13)), 'FT kmax', 3, 16), k[-1]-dk/2)
    if ftmax <= ftmin+1:
        raise ValueError('Usable Fourier interval is too short.')
    chi = np.interp(k, g.k, g.chi)
    if not np.isfinite(chi).all():
        raise ValueError('Background extraction produced nonfinite EXAFS values.')
    exp = dict(energy=e.tolist(), mu=mu.tolist(), norm=g.norm.tolist(), e0=e0, edge_step=float(g.edge_step),
               pre_edge=g.pre_edge.tolist(), post_edge=g.post_edge.tolist(),
               bkg_norm=((g.bkg-g.pre_edge)/g.edge_step).tolist(), chi=chi.tolist())
    settings = dict(pre1=pre1, pre2=pre2, norm1=norm1, norm2=norm2, nnorm=nnorm, rbkg=rbkg,
                    background_kmin=bgmin, background_kmax=float(kmax), kmax=float(kmax),
                    background_kweight=bgweight, background_dk=bgdk, background_nclamp=int(nclamp),
                    background_clamp_lo=clamp_lo, background_clamp_hi=clamp_hi,
                    ft_kmin=ftmin, ft_kmax=float(ftmax), dk=dk, energy_shift=shift, e0=e0,
                    excluded_points=int((~mask).sum()), repeated_energies_averaged=repeats,
                    energy_end=float(end), tabulated_edge=float(tab.energy))
    return exp, k, settings


def process_dataset(payload):
    exp, k, settings = preprocess(payload)
    # Repeated scans provide a conditional noise estimate after identical processing.
    repeats = payload.get('repeat_spectra', [])
    if len(repeats) >= 2:
        if len(repeats) > 100:
            raise ValueError('At most 100 repeat scans are supported.')
        curves = []
        for raw in repeats:
            raw = dict(raw)
            parent = payload['spectrum']
            if 'mask' in parent:
                if len(raw['energy']) != len(parent['energy']) or not np.allclose(raw['energy'], parent['energy'], rtol=0, atol=1e-8):
                    raise ValueError('Repeat scans must share the merged energy grid for bad-point exclusion.')
                raw['mask'] = (np.asarray(raw.get('mask', np.ones(len(raw['energy']))), bool) & np.asarray(parent['mask'], bool)).tolist()
            child = dict(payload, spectrum=raw, repeat_spectra=[], processing={**settings, 'e0': exp['e0']})
            item, kk, _ = preprocess(child)
            if kk[-1] < k[-1]-1e-8:
                raise ValueError('Repeat scans must cover the merged k range.')
            curves.append(np.interp(k, kk, item['chi']))
        # Standard error of the mean, not the standard deviation of a single scan.
        epsilon = np.std(curves, axis=0, ddof=1)/np.sqrt(len(curves))
        usable = epsilon > 1e-12
        if np.count_nonzero(usable) < len(epsilon)/2:
            exp['noise_source'] = 'Larch high-R estimate: repeats have insufficient measurable variation'
        else:
            floor = max(1e-12, float(np.median(epsilon[usable]))*1e-6)
            exp['epsilon_k'] = np.maximum(epsilon, floor).tolist()
            exp['noise_source'] = 'Standard error across identically processed repeat scans'
            exp['noise_floor'] = floor
    sid = digest(dict(spectrum=payload['spectrum'], settings=settings, element=payload['element'], edge=payload.get('edge', 'K'), repeats=repeats))
    return dict(k=k.tolist(), ktoe=float(KTOE), kstep=.05, nfft=2048, experiment=exp, paths=[], groups=[],
                window=ftwindow(k, xmin=settings['ft_kmin'], xmax=settings['ft_kmax'], dx=settings['dk'], window='hanning').tolist(),
                metadata=dict(spectrum_id=sid, absorber=payload['element'], edge=payload.get('edge', 'K'),
                              spectrum_name=payload.get('spectrum_name', 'Spectrum')),
                provenance=dict(version=VERSION, larch=__version__, preprocessing=settings, spectrum_sha256=digest(payload['spectrum'])))
