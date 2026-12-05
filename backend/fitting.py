"""Larch residual adapter, bounded refinement and optional Bayesian global search.

The only private Larch boundary is FeffitDataSet._residual; its noise and N_idp
conventions are regression-tested against feffit in the pinned Larch release.
"""
from copy import deepcopy
from dataclasses import dataclass
from pathlib import Path
import re
import time
import warnings
import numpy as np
from scipy.optimize import least_squares
from optimizers import global_search
from projection import BoundedProjection
from scipy.stats import qmc
from lmfit import Parameters
from larch import Group, __version__
from larch.xafs import feffpath, feffit_dataset, feffit_transform
from larch.xafs.xafsutils import KTOE
from common import VERSION, digest, number
from schemas import ParameterSpec, FitConfig
from fit_scope import selected_groups, parameter_sources, interval_analysis


@dataclass
class FitResult:
    payload: dict

    def to_dict(self):
        return {'schema_version': 1, 'kind': 'fit', **self.payload}


class StopFit(Exception):
    pass


def canonical_state(data, source=None):
    source = source or {}
    groups = {}
    old_s02 = source.get('s02')
    for group in data['groups']:
        g = source.get('groups', {}).get(group['id'], {})
        amp = g.get('amplitude', (old_s02 if old_s02 is not None else .9)*g.get('nscale', 1))
        drlimit = .15*group['reff']/data['groups'][0]['reff']
        groups[group['id']] = dict(amplitude=number(amp, 'amplitude', 0, 4),
                                  dr=number(g.get('dr', 0), 'dr', -drlimit, drlimit),
                                  sigma2=number(g.get('sigma2', .003), 'sigma2', 0, .05),
                                  enabled=bool(g.get('enabled', True)))
    return dict(de0=number(source.get('de0', 0), 'de0', -30, 30), groups=groups,
                amplitude_mode=source.get('amplitude_mode', 'effective'), calibrated_s02=source.get('calibrated_s02'))


def default_specs(data, state, links=None, fit_groups=None):
    links = links or dict(amplitude=True, dr=True, sigma2=True)
    groups = [g for g in data['groups'] if state['groups'][g['id']]['enabled'] and (fit_groups is None or g['id'] in fit_groups)]
    if not groups:
        raise ValueError('Enable at least one path group before fitting.')
    out = [dict(role='de0', scope='all', value=state['de0'], minimum=-15, maximum=15, vary=True)]
    for role, bounds in [('amplitude', (0, 2.4)), ('dr', (-.08, .08)), ('sigma2', (0, .02))]:
        for g in (groups[:1] if links.get(role, True) else groups):
            ratio = g['reff']/data['groups'][0]['reff']
            linked = links.get(role, True)
            lo, hi = bounds
            value = state['groups'][g['id']][role]
            if role == 'dr':
                if linked:
                    value /= ratio
                else:
                    lo, hi = lo*ratio, hi*ratio
            out.append(dict(role=role, scope='all' if linked else g['id'], value=value, minimum=lo, maximum=hi, vary=True))
    return out


class Objective:
    def __init__(self, data, state, specs, config, scratch):
        self.data, self.state, self.config = data, canonical_state(data, state), config
        self.groups = {g['id']: g for g in data['groups']}
        self.fit_groups = selected_groups(data, self.state, config)
        if not self.groups or len(self.groups) > 128 or len(data['paths']) > 128:
            raise ValueError('Fit requires a model with 1–128 paths.')
        if any(not re.fullmatch(r'[A-Za-z][A-Za-z0-9_]{0,39}', gid) for gid in self.groups):
            raise ValueError('Invalid group identifier.')
        self.specs = [ParameterSpec.parse(s, self.groups) for s in (specs or default_specs(data, self.state, fit_groups=self.fit_groups))]
        for spec in self.specs:
            if spec.role == 'coordination':
                if config.calibrated_s02 is None:
                    raise ValueError('Fix S02 before fitting coordination number; record whether assumed or reference-calibrated.')
                if spec.maximum*config.calibrated_s02/self.groups[spec.scope]['degen'] > 4+1e-12:
                    raise ValueError('Coordination bounds exceed supported path amplitude.')
                if any(p.role == 'amplitude' and p.scope in ('all', spec.scope) for p in self.specs):
                    raise ValueError('Use coordination or amplitude for a group, not both.')
        if any(s.scope != 'all' and s.scope not in self.fit_groups for s in self.specs):
            raise ValueError('Parameter group is outside the selected fit groups. Include it in the fit group selection first.')
        names = [s.name for s in self.specs]
        if len(set(names)) != len(names):
            raise ValueError('Duplicate fit parameter.')
        for role in ('amplitude', 'dr', 'sigma2'):
            role_specs = [s for s in self.specs if s.role == role]
            if any(s.scope == 'all' for s in role_specs) and len(role_specs) != 1:
                raise ValueError('A parameter can be shared or group-local, not both.')
        for s in self.specs:
            if s.scope != 'all' and not self.state['groups'][s.scope]['enabled']:
                raise ValueError('Disabled groups cannot have free fit parameters.')
        self.free = [s for s in self.specs if s.vary]
        if not self.free:
            raise ValueError('Select at least one free parameter.')
        self.lo = np.array([s.minimum for s in self.free])
        self.span = np.array([s.maximum-s.minimum for s in self.free])
        self.x0 = (np.array([s.value for s in self.free])-self.lo)/self.span
        self.params = Parameters()
        for s in self.specs:
            self.params.add(s.name, value=s.value, min=s.minimum, max=s.maximum, vary=s.vary)
        kval = np.asarray(data['k'], float)
        if not np.isclose(data.get('ktoe', 0), KTOE, rtol=1e-10, atol=0) or data.get('nfft') != 2048 or not np.isclose(data.get('kstep', 0), .05, atol=1e-12, rtol=0):
            raise ValueError('Processed data must use the supported KTOE constant, 0.05 k step and 2048-point FFT.')
        chi = np.asarray(data['experiment']['chi'], float)
        if kval.ndim != 1 or chi.shape != kval.shape or len(kval) < 60 or len(kval) > 2000:
            raise ValueError('Invalid processed k / chi arrays.')
        if not np.isfinite(kval).all() or not np.isfinite(chi).all() or not np.allclose(kval, .05*np.arange(len(kval)), atol=1e-9):
            raise ValueError('Fit requires finite data on the 0.05 inverse-angstrom k grid.')
        if config.kmax+config.dk/2 > kval[-1]+1e-8:
            raise ValueError('The entire Fourier window, including its taper, must lie inside the data.')
        self.transform = feffit_transform(kmin=config.kmin, kmax=config.kmax, dk=config.dk,
                                         kweight=config.kweight, window=config.window, rmin=config.rmin,
                                         rmax=config.rmax, fitspace='r', nfft=2048, kstep=.05)
        scratch = Path(scratch)
        scratch.mkdir(parents=True, exist_ok=True)
        paths, coverage = [], []
        requested_kmax = data.get('provenance', {}).get('feff_settings', {}).get('kmax', float('inf'))
        enabled = [p for p in data['paths'] if self.state['groups'][p['group']]['enabled']]
        if not enabled:
            raise ValueError('Enable at least one path before fitting.')
        for i, item in enumerate(enabled):
            text = item.get('feff_text')
            if not isinstance(text, str) or not text or len(text) > 1_000_000:
                raise ValueError('Portable FEFF path text is missing. Recalculate or reopen the prepared example.')
            if item.get('sha256', digest(text)) != digest(text):
                raise ValueError('FEFF path checksum mismatch.')
            pathfile = scratch/f'path_{i:04d}.dat'
            pathfile.write_text(text, encoding='utf-8')
            p = feffpath(str(pathfile), label=f'p{i}')
            coverage.append(min(float(p._feffdat.k.max()), float(item['kmax']), float(requested_kmax)))
            if abs(p.reff-item['reff']) > 1e-7 or abs(p.degen-item['degen']) > 1e-7:
                raise ValueError('Path metadata does not match its FEFF data.')
            gid = item['group']
            p.init_path_params(s02=self.expression('amplitude', gid), e0=self.expression('de0', gid),
                               deltar=self.expression('dr', gid), sigma2=self.expression('sigma2', gid))
            paths.append(p)
        exp = Group(k=kval, chi=chi)
        epsilon = data['experiment'].get('epsilon_k')
        self.noise_method = 'provided_epsilon_k' if epsilon is not None else 'larch_high_r'
        self.noise_source = ((data['experiment'].get('noise_source') or 'Provided uncertainty in chi(k)')
                             if epsilon is not None else 'Larch high-R estimate (15–30 angstrom)')
        if epsilon is not None:
            eps = np.asarray(epsilon, float)
            if (eps.ndim and eps.shape != kval.shape) or not np.isfinite(eps).all() or np.any(eps <= 0):
                raise ValueError('Noise estimates must be finite, positive and match the k grid.')
            exp.epsilon_k = float(eps) if eps.ndim == 0 else eps
        self.dataset = feffit_dataset(data=exp, paths=paths, transform=self.transform, refine_bkg=False)
        self.dataset.prepare_fit(self.params)
        if len(self.free) >= self.dataset.n_idp:
            raise ValueError(f'{len(self.free)} free parameters exceed the information limit ({self.dataset.n_idp:.2f}). Reduce free parameters or review the fit intervals.')
        if not np.isfinite(self.dataset.epsilon_r) or self.dataset.epsilon_r <= 1e-15:
            raise ValueError('Noise could not be estimated. Supply positive experimental uncertainties.')
        # The comparison grid stays fixed across all evaluations, including E0 changes.
        window = self.transform.fftf(np.ones_like(kval))  # initializes the taper
        support = self.transform.kwin[:len(kval)] > 1e-14
        de = next((s for s in self.specs if s.role == 'de0'), None)
        dmin, dmax = (de.minimum, de.maximum) if de and de.vary else ((de.value, de.value) if de else (self.state['de0'], self.state['de0']))
        enlo, enhi = kval[support]**2-dmax/data['ktoe'], kval[support]**2-dmin/data['ktoe']
        self.model_kmax = min(coverage)
        if np.min(enlo) < 0 or np.max(enhi) > self.model_kmax**2:
            raise ValueError('Delta E0 bounds move the Fourier window outside valid FEFF wavevectors. Narrow the bounds or adjust k range.')

    def expression(self, role, gid):
        if role != 'de0' and gid not in self.fit_groups:
            return float(self.state['groups'][gid][role])
        if role == 'amplitude':
            cn = next((s for s in self.specs if s.role == 'coordination' and s.scope == gid), None)
            if cn is not None:
                return f'{cn.name}*{self.config.calibrated_s02:.17g}/{self.groups[gid]["degen"]:.17g}'
        spec = next((s for s in self.specs if s.role == role and s.scope in ('all', gid)), None)
        if spec is None:
            value = self.state['de0'] if role == 'de0' else self.state['groups'][gid][role]
            return float(value)
        if role == 'dr' and spec.scope == 'all':
            ratio = self.groups[gid]['reff']/next(iter(self.groups.values()))['reff']
            return f'{spec.name}*{ratio:.17g}'
        return spec.name

    def residual(self, x):
        for s, value in zip(self.free, self.lo+self.span*np.asarray(x)):
            self.params[s.name].value = float(value)
        residual = np.asarray(self.dataset._residual(self.params), float)
        if not np.isfinite(residual).all():
            raise ValueError('Nonfinite model residual. Review the parameter bounds.')
        return residual

    def state_at(self, x):
        state = deepcopy(self.state)
        values = {s.name: s.value for s in self.specs}
        values.update({s.name: float(v) for s, v in zip(self.free, self.lo+self.span*x)})
        for s in self.specs:
            value = values[s.name]
            if s.role == 'de0':
                state['de0'] = value
            else:
                for gid, group in self.groups.items():
                    if gid not in self.fit_groups or s.scope not in ('all', gid) or not state['groups'][gid]['enabled']:
                        continue
                    scale = group['reff']/next(iter(self.groups.values()))['reff'] if s.role == 'dr' and s.scope == 'all' else 1
                    if s.role == 'coordination':
                        state['groups'][gid]['amplitude'] = value*self.config.calibrated_s02/group['degen']
                    else:
                        state['groups'][gid][s.role] = value*scale
        state.update(amplitude_mode='calibrated' if self.config.calibrated_s02 is not None else 'effective',
                     calibrated_s02=self.config.calibrated_s02)
        return state, values


def fit_dataset(data, request, scratch, progress=lambda value: None, cancelled=lambda: False, checkpoint=lambda value: None):
    cfg = FitConfig.parse(request.get('config', {}))
    started = time.monotonic()
    deadline = started+cfg.budget_seconds if cfg.budget_seconds > 0 else float("inf")
    objective = Objective(data, request.get('state'), request.get('parameters'), cfg, Path(scratch)/'paths')
    warnings_out, history, minima = [], [], []
    best = dict(x=objective.x0.copy(), cost=float('inf'), residual=None)
    evaluations, last_progress = 0, 0.0
    phase_evaluations = {}
    search_details = {}
    stage, reason, algorithm = 'Initial local refinement', 'completed', cfg.algorithm
    stage_deadline = deadline

    def check_time():
        if cancelled():
            raise StopFit('cancelled')
        if time.monotonic() >= deadline:
            raise StopFit('budget_exhausted')
        if time.monotonic() >= stage_deadline:
            raise StopFit('stage_budget')

    def evaluate(x):
        nonlocal evaluations, last_progress
        check_time()
        residual = objective.residual(x)
        evaluations += 1
        phase_evaluations[stage] = phase_evaluations.get(stage, 0)+1
        cost = float(np.dot(residual, residual))
        if cost < best['cost']:
            best.update(x=np.array(x).copy(), cost=cost, residual=residual.copy())
            history.append(dict(evaluation=evaluations, seconds=round(time.monotonic()-started, 4), objective=cost, stage=stage))
        now = time.monotonic()
        if now-last_progress > .5:
            last_progress = now
            state, _ = objective.state_at(best['x'])
            partial = dict(kind='fit', status='running', termination='running', state=state,
                           best_objective=best['cost'], history=history[-200:], evaluations=evaluations,
                           config=cfg.to_dict(), parameters=[], diagnostics=['Current best; diagnostics not complete.'])
            checkpoint(partial)
            progress(dict(message=stage, evaluations=evaluations, elapsed_seconds=round(now-started, 2),
                          best_objective=best['cost'], state=state))
        return residual

    def refine(x, max_nfev=2000):
        result = least_squares(evaluate, np.clip(x, 1e-10, 1-1e-10), bounds=(np.zeros(len(x)), np.ones(len(x))),
                               method='trf', ftol=1e-9, xtol=1e-9, gtol=1e-8, max_nfev=max_nfev)
        minima.append(dict(x=result.x.copy(), cost=float(np.dot(result.fun, result.fun)), success=bool(result.success), jac=result.jac.copy()))
        return result

    # Always create an initial candidate before any optional optimizer import.
    residual = objective.residual(best['x'])
    best.update(cost=float(np.dot(residual, residual)), residual=residual)
    initial_cost = best['cost']
    chosen_local = None
    try:
        stage_deadline = started+cfg.budget_seconds*.2 if cfg.budget_seconds > 0 and cfg.algorithm != 'local' else deadline
        try:
            refine(best['x'])
        except StopFit as exc:
            if str(exc) != 'stage_budget':
                raise
        stage_deadline = started+cfg.budget_seconds*.75 if cfg.budget_seconds > 0 else deadline
        if cfg.algorithm == 'variable_projection' and time.monotonic() < stage_deadline:
            stage = 'Projected nonlinear search'
            projection = BoundedProjection(objective, evaluate)
            candidates = []
            def projected_residual(z):
                x, residual = projection.solve(z)
                return residual
            if len(projection.nonlinear):
                z0 = best['x'][projection.nonlinear].copy()
                local = least_squares(projected_residual, np.clip(z0,1e-10,1-1e-10),
                    bounds=(np.zeros(len(z0)),np.ones(len(z0))), method='trf',
                    ftol=1e-10,xtol=1e-10,gtol=1e-9,max_nfev=2000)
                zs, costs, details = global_search('differential_evolution',
                    lambda z: float(np.dot(v:=projected_residual(z),v)),
                    local.x,seed=cfg.seed,max_evaluations=cfg.max_evaluations,check=check_time)
                for i in np.argsort(costs):
                    if all(np.linalg.norm(zs[i]-z)>.08 for z in candidates):candidates.append(zs[i])
                    if len(candidates)>=5:break
                for z in candidates:
                    least_squares(projected_residual,np.clip(z,1e-10,1-1e-10),
                        bounds=(np.zeros(len(z)),np.ones(len(z))),method='trf',
                        ftol=1e-10,xtol=1e-10,gtol=1e-9,max_nfev=2000)
            else:
                details=dict(evaluations=0)
                projection.solve(np.array([]))
            search_details = dict(method='variable_projection',outer=details,
                projected_linear_parameters=[objective.free[i].name for i in projection.linear],
                nonlinear_dimensions=len(projection.nonlinear),linear_dimensions=len(projection.linear),
                linear_solves=projection.solves,last_linear_rank=projection.rank,
                uncertainty='Full original-parameter Jacobian after final refinement')
            stage_deadline=deadline
            stage='Candidate local refinement'
            refine(best['x'])
        elif cfg.algorithm != 'local' and time.monotonic() < stage_deadline:
            stage = {'hybrid':'Bayesian search','turbo':'Trust-region Bayesian search',
                     'multistart':'Sobol exploration','differential_evolution':'Differential evolution',
                     'adaptive_de':'Self-adaptive differential evolution','particle_swarm':'Particle swarm',
                     'genetic':'Genetic search','cmaes':'CMA-ES search','dual_annealing':'Dual annealing',
                     'lshade':'L-SHADE search','basinhopping':'Basin hopping','shgo':'SHGO search','direct':'DIRECT search'}[cfg.algorithm]
            xs, ys = [], []
            def scalar(x):
                residual = evaluate(x)
                value = float(np.dot(residual, residual))
                xs.append(np.array(x).copy()); ys.append(value)
                return value
            try:
                _, _, search_details = global_search(cfg.algorithm, scalar, best['x'].copy(),
                    seed=cfg.seed, max_evaluations=cfg.max_evaluations, check=check_time)
            except StopFit as exc:
                if str(exc) != 'stage_budget':
                    raise
                search_details = dict(method=cfg.algorithm, termination='stage_time_limit', evaluations=len(xs))
            stage_deadline = deadline
            stage = 'Candidate local refinement'
            candidates = [best['x'].copy()]
            for idx in np.argsort(ys):
                if all(np.linalg.norm(xs[idx]-old) > .08 for old in candidates):
                    candidates.append(xs[idx])
                if len(candidates) >= 6:
                    break
            for x in candidates:
                refine(x)
        stage_deadline = deadline
        check_time()
    except StopFit as exc:
        reason = str(exc)
        if reason == 'stage_budget':
            reason = 'budget_exhausted'
    # Diagnostics must be based on a local solution at the reported best point.
    for local in sorted(minima, key=lambda m: m['cost']):
        if local['success'] and np.max(np.abs(local['x']-best['x'])) < 1e-5:
            chosen_local = local
            break
    if reason == 'completed' and chosen_local is None:
        reason = 'not_converged'
    residual = objective.residual(best['x'])
    cost = float(np.dot(residual, residual))
    n_idp, nvar, nres = float(objective.dataset.n_idp), len(objective.free), len(residual)
    chi_square = cost*n_idp/nres
    reduced = chi_square/(n_idp-nvar)
    transformed_data = objective.dataset._residual(objective.params, data_only=True)
    rfactor = cost/max(float(np.dot(transformed_data, transformed_data)), 1e-300)
    state, values = objective.state_at(best['x'])
    covariance = correlation = None
    errors = {}
    diagnostics = list(warnings_out)
    if search_details.get("gp_failed_iterations"):
        diagnostics.append("GP fitting failed in some iterations; exploratory candidates were used. See search_details in the saved result.")
    if search_details.get("fallback"):
        diagnostics.append("Bayesian optimization used differential evolution after repeated GP failures.")
        algorithm += "_de_fallback"
    elif cfg.algorithm in ("hybrid","turbo") and not search_details.get("bayesian_evaluations"):
        algorithm = "sobol_only"
        diagnostics.append("No Bayesian candidate was evaluated; retained initial exploration and local refinement.")
    if rfactor > .05:
        diagnostics.append('Large R-factor (>0.05): inspect residual structure, path coverage and preprocessing. This is a heuristic adequacy flag, not a universal acceptance threshold.')
    if reduced > 10:
        diagnostics.append('Reduced chi-square >10: the stated noise does not explain the residual; review model mismatch and systematic errors.')
    bound_names = [s.name for s, x in zip(objective.free, best['x']) if x < 1e-4 or x > 1-1e-4]
    if bound_names:
        diagnostics.append('Parameters at bounds: '+', '.join(bound_names))
    if chosen_local is not None and reason == 'completed' and not bound_names:
        jac = chosen_local['jac']/objective.span[None, :]
        _, singular, vh = np.linalg.svd(jac, full_matrices=False)
        rank = int(np.sum(singular > max(singular[0]*1e-10, 1e-15)))
        if rank == nvar:
            # Matches Larch's covariance rescaling: RSS / (N_idp - N_var).
            cov = (vh.T*(1/singular**2))@vh * cost/(n_idp-nvar)
            se = np.sqrt(np.maximum(0, np.diag(cov)))
            if np.all(np.isfinite(se)) and np.all(se > 0):
                corr = cov/np.outer(se, se)
                covariance, correlation = cov.tolist(), corr.tolist()
                errors = {s.name: float(v) for s, v in zip(objective.free, se)}
                pairs = [f'{objective.free[i].name} / {objective.free[j].name}' for i in range(nvar) for j in range(i)
                         if abs(corr[i, j]) >= .9]
                if pairs:
                    diagnostics.append('Strong parameter correlations (|r| >= 0.9): '+', '.join(pairs))
        else:
            diagnostics.append('Rank-deficient Jacobian: individual parameter errors are unavailable.')
    if covariance is None:
        diagnostics.append('Approximate errors unavailable: incomplete convergence, active bounds, or singular covariance.')
    competing = [m for m in minima if m['success'] and m['cost'] <= cost*1.05+1e-8 and np.linalg.norm(m['x']-best['x']) > .1]
    if competing:
        diagnostics.append('Different initializations found materially different parameters with similar residuals.')
    if cfg.calibrated_s02 is None:
        diagnostics.append('S02 is not calibrated. SS amplitudes are N*S02; absolute coordination numbers are not reported.')
    if data.get('metadata', {}).get('selected_paths', 0) < data.get('metadata', {}).get('available_paths', 0):
        diagnostics.append('The FEFF path set is truncated; assess path coverage and model adequacy.')
    objective.residual(best['x'])
    objective.dataset.save_outputs(rmax_out=8, path_outputs=False)
    ds = objective.dataset
    group_results = []
    for gid, group in objective.groups.items():
        s = state['groups'][gid]
        group_results.append(dict(parameter_sources=parameter_sources(objective, gid), id=gid, label=group['label'], chemical=group.get('chemical',''), enabled=s['enabled'], reff=group['reff']+s['dr'],
                                  reference_degeneracy=group['degen'], amplitude_multiplier=s['amplitude'],
                                  coordination_status='excluded' if not s['enabled'] else 'not_applicable_ms' if group['type']!='SS' else 'fixed_s02' if cfg.calibrated_s02 else 's02_not_fixed',
                                  sigma2=s['sigma2'], effective_amplitude=group['degen']*s['amplitude'] if group['type'] == 'SS' else s['amplitude'],
                                  coordination=group['degen']*s['amplitude']/cfg.calibrated_s02 if s['enabled'] and group['type'] == 'SS' and cfg.calibrated_s02 else None,
                                  type=group['type']))
    energy = np.array(data['experiment']['energy'])
    shifted = ds.model.k**2-state['de0']/KTOE
    valid_k = (shifted >= 0)&(shifted <= objective.model_kmax**2)
    model_chi = np.where(valid_k, ds.model.chi, np.nan)
    energy_k = np.sqrt(np.maximum(0, (energy-data['experiment']['e0'])/data['ktoe']))
    energy_model = np.asarray(data['experiment']['bkg_norm'])+np.interp(energy_k, ds.model.k, model_chi)
    energy_model = [float(v) if np.isfinite(v) and e>=data['experiment']['e0']+80 and k<=ds.model.k[-1] else None
                    for e,k,v in zip(energy,energy_k,energy_model)]
    params = [{**s.to_dict(), 'value': values[s.name], 'stderr': errors.get(s.name),
               'at_bound': s.name in bound_names} for s in objective.specs]
    analysis = interval_analysis(objective, best['x'])
    output = FitResult(dict(interval_analysis=analysis, status='succeeded' if reason == 'completed' else 'cancelled' if reason == 'cancelled' else 'partial',
                            termination=reason, converged=reason == 'completed', algorithm=algorithm,
                            config=cfg.to_dict(), parameters=params, state=state, groups=group_results,
                            covariance=covariance, correlation=correlation, covariance_parameters=[s.name for s in objective.free],
                            statistics=dict(rfactor=rfactor, chi_square=chi_square, reduced_chi_square=reduced,
                                            n_independent=n_idp, n_variables=nvar, n_residuals=nres,
                                            initial_objective=initial_cost, best_objective=cost),
                            noise=dict(source=objective.noise_source, method=objective.noise_method,
                                       epsilon_r=float(ds.epsilon_r), epsilon_k_mean=float(np.mean(ds.epsilon_k)),
                                       repeat_noise_floor=data['experiment'].get('noise_floor')),
                            evaluations=evaluations, phase_evaluations=phase_evaluations, search_details=search_details, elapsed_seconds=round(time.monotonic()-started, 3),
                            history=history, diagnostics=diagnostics,
                            uncertainty_note='Local linear approximation conditional on the selected structure, fixed preprocessing and noise model; excludes systematic errors.',
                            curves=dict(energy=energy.tolist(), energy_data=data['experiment']['norm'], energy_model=energy_model, k=ds.model.k.tolist(),
                                        chi=[float(v) if ok else None for v, ok in zip(ds.model.chi, valid_k)],
                                        chi_data=ds.data.chi.tolist(), valid_k=valid_k.tolist(), r=ds.model.r.tolist(),
                                        model_re=ds.model.chir_re.tolist(), model_im=ds.model.chir_im.tolist(),
                                        data_re=ds.data.chir_re.tolist(), data_im=ds.data.chir_im.tolist(),
                                        residual_k=[float(v) if ok else None for v, ok in zip(ds.data.chi-ds.model.chi, valid_k)]),
                            provenance=dict(version=VERSION, larch=__version__, dataset_id=request.get('dataset_id'),
                                            spectrum_id=data.get('metadata', {}).get('spectrum_id'),
                                            model_id=data.get('metadata', {}).get('model_id'),
                                            submitted_revision=request.get('revision'), preprocessing=data.get('provenance',{}).get('preprocessing'), model=data.get('metadata'),
                                            feff_settings=data.get('provenance',{}).get('feff_settings'),
                                            potential=data.get('provenance',{}).get('potential','FEFF reference-path potential'),
                                            polarization=data.get('provenance',{}).get('polarization','Orientation averaged'),
                                            convergence=data.get('provenance',{}).get('convergence','Not established by a single model; compare cluster radius, RPATH, NLEG and retained paths'),
                                            feff_execution=data.get('provenance',{}).get('feff_execution'), feff_input=data.get('provenance',{}).get('feff_input'), parameter_digest=digest(request.get('state', {}))))).to_dict()
    checkpoint(output)
    return output
