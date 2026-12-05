"""Bounded separable least squares for EXAFS amplitudes/coordination numbers.

Fixed nonlinear parameters make the complex-R residual affine in N/amplitude.
Solve that subproblem with BVLS; retain every original residual call in the
evaluation count. No penalty, changed noise weights, or extra prior is added.
Golub & Pereyra, SIAM J Numer Anal 10 (1973), doi:10.1137/0710036.
The bounded extension uses SciPy lsq_linear; outer derivatives are numerical.
"""
import numpy as np
from scipy.optimize import lsq_linear


class BoundedProjection:
    def __init__(self, objective, evaluate):
        self.objective, self.evaluate = objective, evaluate
        self.linear = np.array([i for i,s in enumerate(objective.free)
                                if s.role in ('coordination','amplitude')], dtype=int)
        self.nonlinear = np.array([i for i,s in enumerate(objective.free)
                                   if s.role not in ('coordination','amplitude')], dtype=int)
        self.solves = 0
        self.rank = None

    def solve(self, nonlinear):
        x = self.objective.x0.copy()
        x[self.nonlinear] = nonlinear
        if not len(self.linear):
            return x, self.evaluate(x)
        # Coordinates are normalized to [0,1]. Zero means the actual lower
        # bound, including nonzero lower bounds and fixed-path contributions.
        x[self.linear] = 0
        base = self.evaluate(x)
        columns=[]
        for index in self.linear:
            basis=x.copy();basis[index]=1
            columns.append(self.evaluate(basis)-base)
        matrix=np.column_stack(columns)
        result=lsq_linear(matrix,-base,bounds=(0,1),method='bvls',tol=1e-12,max_iter=1000)
        if not result.success or not np.isfinite(result.x).all():
            raise ValueError('Bounded amplitude subproblem failed to converge.')
        x[self.linear]=result.x
        self.solves+=1
        self.rank=int(np.linalg.matrix_rank(matrix))
        # Re-evaluate the genuine Larch residual, including cancellation and
        # best-point bookkeeping. Never report the linear surrogate as truth.
        return x,self.evaluate(x)
