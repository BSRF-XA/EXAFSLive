"""The fitting contract. Derived/shared parameters never add free dimensions."""
from dataclasses import asdict, dataclass
from common import number


@dataclass(frozen=True)
class ParameterSpec:
    name: str
    role: str
    scope: str
    value: float
    minimum: float
    maximum: float
    vary: bool = True
    unit: str = ''

    @classmethod
    def parse(cls, raw, groups):
        role = raw.get('role')
        scope = raw.get('scope', 'all')
        if role not in ('amplitude', 'coordination', 'de0', 'dr', 'sigma2'):
            raise ValueError('Fit parameters are coordination, amplitude, de0, dr and sigma2. S02 must be fixed.')
        if scope != 'all' and scope not in groups:
            raise ValueError('Unknown parameter group.')
        if role == 'coordination' and (scope == 'all' or groups[scope]['type'] != 'SS'):
            raise ValueError('Coordination number requires a single-scattering group.')
        if role == 'de0' and scope != 'all':
            raise ValueError('Delta E0 must be shared by all paths.')
        name = f'{role}__{scope}'
        lo = number(raw['minimum'], name + ' lower bound')
        hi = number(raw['maximum'], name + ' upper bound')
        if lo >= hi:
            raise ValueError('Parameter lower bound must be below upper bound; use Fixed to lock a value.')
        value = number(raw['value'], name, lo, hi)
        if role in ('amplitude', 'coordination', 'sigma2') and lo < 0:
            raise ValueError('Amplitude, coordination and sigma2 must be nonnegative.')
        limits = {'amplitude': (0, 4), 'de0': (-30, 30), 'sigma2': (0, .05)}
        if role in limits and (lo < limits[role][0] or hi > limits[role][1]):
            raise ValueError(f'{role} exceeds the supported forward-model limits {limits[role]}.')
        if role == 'dr':
            ratio = 1 if scope == 'all' else groups[scope]['reff'] / next(iter(groups.values()))['reff']
            if lo < -.15 * ratio or hi > .15 * ratio:
                raise ValueError('Delta R exceeds the supported reference-path perturbation range.')
        return cls(name, role, scope, value, lo, hi, bool(raw.get('vary', True)),
                   {'coordination': '', 'amplitude': '', 'de0': 'eV', 'dr': 'angstrom', 'sigma2': 'angstrom^2'}[role])

    def to_dict(self):
        return asdict(self)


@dataclass(frozen=True)
class FitConfig:
    kmin: float = 2.5
    kmax: float = 13
    rmin: float = 1
    rmax: float = 3
    kweight: int = 2
    window: str = 'hanning'
    dk: float = 1
    budget_seconds: float = 0
    seed: int = 2026
    algorithm: str = 'differential_evolution'
    max_evaluations: int = 2048
    calibrated_s02: float | None = None
    s02_basis: str = 'unspecified'
    fit_groups: list[str] | None = None
    group_selection: str = 'manual'

    @classmethod
    def parse(cls, raw):
        for key, default in [('kweight', 2), ('seed', 2026), ('max_evaluations', 2048)]:
            value = number(raw.get(key, default), key)
            if not value.is_integer():
                raise ValueError(f'{key} must be an integer.')
        fit_groups = raw.get('fit_groups')
        if fit_groups is not None and (not isinstance(fit_groups, list) or not all(isinstance(g, str) for g in fit_groups)):
            raise ValueError('Fit groups must be a list of group identifiers.')
        selection = raw.get('group_selection', 'manual')
        if selection not in ('manual', 'peak_in_interval', 'ensemble_shared'):
            raise ValueError('Unknown fit group selection mode.')
        cfg = cls(fit_groups=fit_groups, group_selection=selection, window=raw.get('window', 'hanning'), kmin=number(raw.get('kmin', 2.5), 'kmin', 0, 16),
                  kmax=number(raw.get('kmax', 13), 'kmax', 0, 16),
                  rmin=number(raw.get('rmin', 1), 'rmin', 0, 8),
                  rmax=number(raw.get('rmax', 3), 'rmax', 0, 8),
                  kweight=int(number(raw.get('kweight', 2), 'kweight', 1, 3)),
                  dk=number(raw.get('dk', 1), 'dk', .1, 4),
                  budget_seconds=number(raw.get('budget_seconds', 0), 'budget', 0),
                  seed=int(number(raw.get('seed', 2026), 'seed', 0, 2**31-1)),
                  algorithm=raw.get('algorithm', 'differential_evolution'),
                  max_evaluations=int(number(raw.get('max_evaluations', 2048), 'search evaluations', 8, 1000000)),
                  calibrated_s02=None if raw.get('calibrated_s02') is None else number(raw['calibrated_s02'], 'S02', .1, 1.5),
                  s02_basis=raw.get('s02_basis','unspecified'))
        if cfg.s02_basis not in ('assumed', 'reference', 'unspecified'):
            raise ValueError('S02 basis must be assumed, reference or unspecified.')
        if cfg.window not in ('hanning', 'parzen', 'welch', 'sine', 'kaiser'):
            raise ValueError('Unsupported Fourier window.')
        if cfg.kmin >= cfg.kmax or cfg.rmin >= cfg.rmax:
            raise ValueError('Fit intervals must have a positive width.')
        if cfg.algorithm not in ('variable_projection', 'hybrid', 'local', 'multistart', 'differential_evolution', 'adaptive_de', 'particle_swarm', 'genetic', 'cmaes', 'dual_annealing', 'basinhopping', 'shgo', 'direct', 'turbo', 'lshade'):
            raise ValueError('Unknown fitting algorithm.')
        return cfg

    def to_dict(self):
        return asdict(self)
