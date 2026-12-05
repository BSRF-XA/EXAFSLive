"""Explicit structural-parameter scope, separate from residual and path inclusion.

Larch feffit models a sum of paths and then restricts the complex R residual.
Scope is an EXAFS Live model constraint, not a distance cut on that sum.
"""
import numpy as np


def selected_groups(data, state, config):
    enabled = {g['id'] for g in data['groups'] if state['groups'][g['id']]['enabled']}
    requested = config.fit_groups
    if requested is None:  # Existing API/project contract: shared across enabled groups.
        return enabled
    if not requested or len(requested) != len(set(requested)) or not set(requested) <= enabled:
        raise ValueError('Select at least one enabled path group for parameter fitting.')
    if data.get('ensemble') and set(requested) != enabled:
        raise ValueError('Ensemble parameters are shared across all components and retained paths.')
    return set(requested)


def parameter_sources(objective, gid):
    def source(role):
        if not objective.state['groups'][gid]['enabled']:
            return 'excluded'
        if gid not in objective.fit_groups:
            return 'fixed'
        spec = next((s for s in objective.specs if s.role == role and s.scope in ('all', gid)), None)
        if spec is None or not spec.vary:
            return 'fixed'
        return 'shared_constraint' if spec.scope == 'all' else 'group_fitted'
    amplitude = source('coordination')
    if amplitude == 'fixed':
        amplitude = source('amplitude')
    return dict(coordination='structure_fixed' if objective.data.get('ensemble') else amplitude,
                amplitude=amplitude, distance=source('dr'), sigma2=source('sigma2'))


def interval_analysis(objective, x):
    """Local finite differences of exactly the weighted residual used by Larch.

    Columns are scaled to the user-supplied parameter bounds. The numerical rank
    is a numerical diagnostic, not a proof of experimental identifiability.
    """
    x = np.asarray(x, float)
    columns = []
    try:
        for index in range(len(x)):
            low, high = x.copy(), x.copy()
            low[index], high[index] = max(0, x[index]-1e-5), min(1, x[index]+1e-5)
            columns.append((objective.residual(high)-objective.residual(low))/(high[index]-low[index]))
        jac = np.column_stack(columns)
        singular = np.linalg.svd(jac, compute_uv=False)
        threshold = max(float(singular[0])*1e-10, 1e-15)
        norms = np.sqrt(np.mean(jac*jac, axis=0))
        config = objective.config
        return dict(rmin=config.rmin, rmax=config.rmax, kmin=config.kmin, kmax=config.kmax,
                    residual_components='real_and_imaginary',
                    fit_groups=sorted(objective.fit_groups),
                    included_groups=[g for g, s in objective.state['groups'].items() if s['enabled']],
                    parameter_scope='ensemble_shared' if objective.data.get('ensemble') else 'selected_groups',
                    energy_shift_scope='all_included_paths',
                    numerical_rank=int(np.sum(singular > threshold)),
                    rank_threshold=threshold, singular_values=singular.tolist(),
                    derivative_step_fraction=1e-5,
                    sensitivity=[dict(name=s.name, residual_rms_per_bound_span=float(v),
                                      residual_rms_per_unit=float(v/span))
                                 for s, v, span in zip(objective.free, norms, objective.span)])
    finally:
        objective.residual(x)
