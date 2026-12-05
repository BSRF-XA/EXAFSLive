"""Bounded global-search candidates for the same Larch least-squares objective.

All coordinates are normalized to [0, 1]. Every method receives the same
evaluation allowance and returns candidates for bounded local least squares.
PSO: Clerc/Kennedy constriction. GA: real-coded SBX + polynomial mutation.
BO: BoTorch LogExpectedImprovement (Ament et al., 2023), not ordinary EI.
"""
import warnings
import sys
from pathlib import Path
import numpy as np
from scipy.optimize import differential_evolution, dual_annealing, basinhopping, shgo, direct
from scipy.stats import qmc


class SearchLimit(Exception):
    pass


def _sbx(a, b, rng, eta=15):
    """Bounded simulated-binary crossover, yielding a randomly chosen child."""
    child=a.copy()
    if rng.random()>.9:
        return child
    for j in range(len(a)):
        if rng.random()>.5 or abs(a[j]-b[j])<1e-14:
            continue
        lo,hi=sorted((a[j],b[j]));u=rng.random();delta=hi-lo
        beta=1+2*lo/delta;alpha=2-beta**(-eta-1)
        q=(u*alpha)**(1/(eta+1)) if u<=1/alpha else (1/(2-u*alpha))**(1/(eta+1))
        c1=.5*((lo+hi)-q*delta)
        beta=1+2*(1-hi)/delta;alpha=2-beta**(-eta-1)
        q=(u*alpha)**(1/(eta+1)) if u<=1/alpha else (1/(2-u*alpha))**(1/(eta+1))
        c2=.5*((lo+hi)+q*delta)
        child[j]=c1 if rng.random()<.5 else c2
    return np.clip(child,0,1)


def _mutate(x,rng,eta=20):
    x=x.copy()
    for j in range(len(x)):
        if rng.random()>1/len(x):
            continue
        u=rng.random()
        if u<.5:
            delta=(2*u+(1-2*u)*(1-x[j])**(eta+1))**(1/(eta+1))-1
        else:
            delta=1-(2*(1-u)+2*(u-.5)*x[j]**(eta+1))**(1/(eta+1))
        x[j]=np.clip(x[j]+delta,0,1)
    return x


def global_search(method, cost, x0, *, seed, max_evaluations, check=lambda:None):
    rng=np.random.default_rng(seed);d=len(x0);limit=int(max_evaluations)
    xs,ys=[],[]
    details=dict(method=method,evaluation_limit=limit,seed=seed,termination='evaluation_limit')
    def evaluate(x):
        check()
        if len(xs)>=limit:
            raise SearchLimit()
        x=np.clip(np.asarray(x,float),0,1)
        y=float(cost(x))
        if not np.isfinite(y):
            raise ValueError('Nonfinite objective in global search.')
        xs.append(x.copy());ys.append(y)
        return y
    count=min(limit,max(16,min(64,4*d)))
    sampler=qmc.Sobol(d=d,scramble=True,seed=seed)
    population=sampler.random_base2(int(np.ceil(np.log2(count))))[:count]
    population[0]=np.clip(x0,0,1)
    try:
        if method=='multistart':
            points=qmc.Sobol(d=d,scramble=True,seed=seed).random_base2(int(np.ceil(np.log2(limit))))[:limit]
            points[0]=x0
            for x in points:evaluate(x)
        elif method=='differential_evolution':
            result=differential_evolution(evaluate,[(0,1)]*d,init=population,rng=rng,
                                          strategy='best1bin',mutation=(.5,1),recombination=.7,
                                          polish=False,tol=1e-7,atol=1e-12,
                                          maxiter=limit,workers=1,updating='immediate')
            details['termination']='population_converged' if result.success else 'iteration_limit'
        elif method=='adaptive_de':
            values=np.array([evaluate(x) for x in population]);factors=np.full(count,.5);crossovers=np.full(count,.9)
            details['variant']='jDE: self-adapting F and CR, rand/1/bin'
            while len(xs)<limit:
                for i in range(count):
                    f=.1+.9*rng.random() if rng.random()<.1 else factors[i]
                    cr=rng.random() if rng.random()<.1 else crossovers[i]
                    a,b,c=rng.choice(np.delete(np.arange(count),i),3,replace=False)
                    mutant=population[a]+f*(population[b]-population[c])
                    mask=rng.random(d)<cr;mask[rng.integers(d)]=True
                    trial=np.clip(np.where(mask,mutant,population[i]),0,1);value=evaluate(trial)
                    if value<=values[i]:population[i]=trial;values[i]=value;factors[i]=f;crossovers[i]=cr
        elif method=='particle_swarm':
            values=np.array([evaluate(x) for x in population]);personal=population.copy();personal_values=values.copy()
            velocity=rng.uniform(-.1,.1,population.shape)
            while len(xs)<limit:
                best=personal[np.argmin(personal_values)].copy()
                velocity=.729843788*(velocity+2.05*rng.random(population.shape)*(personal-population)+2.05*rng.random(population.shape)*(best-population))
                velocity=np.clip(velocity,-.2,.2)
                trial=population+velocity;hit=(trial<0)|(trial>1);velocity[hit]*=-.5
                population=np.clip(trial,0,1)
                for i,x in enumerate(population):
                    value=evaluate(x)
                    if value<personal_values[i]:personal[i]=x.copy();personal_values[i]=value
        elif method=='genetic':
            values=np.array([evaluate(x) for x in population])
            def tournament():
                i,j=rng.integers(0,len(population),2)
                return population[i if values[i]<=values[j] else j]
            while len(xs)<limit:
                children=[];scores=[]
                for _ in range(len(population)):
                    child=_mutate(_sbx(tournament(),tournament(),rng),rng)
                    scores.append(evaluate(child));children.append(child)
                # Elitist (mu + lambda) survival retains the best parent.
                combined=np.vstack([population,children]);all_scores=np.r_[values,scores]
                keep=np.argsort(all_scores)[:len(population)]
                population=combined[keep];values=all_scores[keep]
        elif method=='cmaes':
            vendor=str(Path(__file__).with_name('vendor'))
            if vendor not in sys.path:sys.path.insert(0,vendor)
            import cma
            details['implementation']='pycma '+cma.__version__
            es=cma.CMAEvolutionStrategy(np.clip(x0,.01,.99),.25,{'bounds':[0,1],'seed':max(1,seed),'verbose':-9,'verb_log':0,'maxfevals':limit})
            while not es.stop():
                candidates=es.ask();values=[evaluate(x) for x in candidates];es.tell(candidates,values)
            details['termination']='; '.join(es.stop())
        elif method=='lshade':
            # Tanabe/Fukunaga CEC2014, H=6, p=.11, archive ratio=2.6.
            # Sobol initialization + incumbent replaces uniform initialization.
            initial=min(limit,max(4,18*d));population=qmc.Sobol(d=d,scramble=True,seed=seed).random_base2(int(np.ceil(np.log2(initial))))[:initial]
            population[0]=x0;values=np.array([evaluate(x) for x in population])
            mf=np.full(6,.5);mc=np.full(6,.5);memory=0;archive=[]
            details.update(variant='L-SHADE with Sobol initialization',initial_population=initial)
            while len(xs)<limit:
                n=len(population);order=np.argsort(values);new=population.copy();new_values=values.copy();sf=[];sc=[];gains=[]
                union=np.vstack([population,archive]) if archive else population
                for i in range(n):
                    index=rng.integers(6);cr=0 if mc[index]<0 else np.clip(rng.normal(mc[index],.1),0,1)
                    f=-1
                    while f<=0:f=mf[index]+.1*rng.standard_cauchy()
                    f=min(f,1);pbest=population[rng.choice(order[:max(2,int(round(.11*n)))])]
                    r1=rng.choice(np.delete(np.arange(n),i));r2=rng.choice(np.delete(np.arange(len(union)),[i,r1]))
                    mutant=population[i]+f*(pbest-population[i])+f*(population[r1]-union[r2])
                    mutant=np.where(mutant<0,population[i]/2,np.where(mutant>1,(1+population[i])/2,mutant))
                    mask=rng.random(d)<cr;mask[rng.integers(d)]=True
                    trial=np.where(mask,mutant,population[i]);value=evaluate(trial)
                    if value<=values[i]:new[i]=trial;new_values[i]=value
                    if value<values[i]:archive.append(population[i].copy());sf.append(f);sc.append(cr);gains.append(values[i]-value)
                if sf:
                    w=np.asarray(gains)/sum(gains);sf=np.array(sf);sc=np.array(sc)
                    mf[memory]=sum(w*sf*sf)/sum(w*sf)
                    mc[memory]=-1 if mc[memory]<0 or max(sc)==0 else sum(w*sc*sc)/sum(w*sc)
                    memory=(memory+1)%6
                size=max(4,int(round(initial+(4-initial)*len(xs)/limit)));keep=np.argsort(new_values)[:size]
                population=new[keep];values=new_values[keep];capacity=int(round(2.6*size))
                if len(archive)>capacity:archive=[archive[j] for j in rng.choice(len(archive),capacity,replace=False)]
        elif method=='dual_annealing':
            dual_annealing(evaluate,[(0,1)]*d,x0=x0,rng=rng,maxfun=limit,maxiter=limit,no_local_search=True)
        elif method=='basinhopping':
            class Step:
                stepsize=.25
                def __call__(self,x):return np.clip(x+rng.uniform(-self.stepsize,self.stepsize,d),0,1)
            basinhopping(evaluate,x0,niter=limit,rng=rng,take_step=Step(),
                         minimizer_kwargs={'method':'L-BFGS-B','bounds':[(0,1)]*d,'options':{'maxiter':100}})
        elif method=='shgo':
            shgo(evaluate,[(0,1)]*d,n=min(limit,max(32,8*d)),iters=4,sampling_method='sobol',
                 options={'maxfev':limit},minimizer_kwargs={'method':'SLSQP','options':{'maxiter':100}})
        elif method=='direct':
            # DIRECT's C wrapper cannot safely propagate Python cancellation.
            # Save it and finish cheap sentinel calls, then re-raise it intact.
            pending=[]
            def bounded_cost(x):
                if pending or len(xs)>=limit:return 1e300
                try:return evaluate(x)
                except Exception as exc:pending.append(exc);return 1e300
            direct(bounded_cost,[(0,1)]*d,maxfun=limit,maxiter=limit,locally_biased=False)
            if pending:raise pending[0]
        elif method in ('hybrid','turbo'):
            import torch
            from botorch.exceptions.errors import ModelFittingError
            from botorch.models import SingleTaskGP
            from botorch.models.transforms.outcome import Standardize
            from botorch.fit import fit_gpytorch_mll
            from botorch.acquisition.analytic import LogExpectedImprovement
            from botorch.optim import optimize_acqf
            from gpytorch.mlls import ExactMarginalLogLikelihood
            from gpytorch.kernels import MaternKernel,ScaleKernel
            torch.set_num_threads(1);torch.manual_seed(seed)
            details.update(acquisition='LogExpectedImprovement',kernel='Matern 5/2 ARD',bayesian_evaluations=0)
            for x in population:evaluate(x)
            offset=0;length=.8;successes=failures=0;restarts=0;gp_failures=0;consecutive_failures=0
            while len(xs)<limit:
                check()
                # Bound GP memory while retaining good points and coverage.
                indices=np.arange(offset,len(xs))
                if len(indices)>256:
                    good=indices[np.argsort(np.asarray(ys)[indices])[:128]]
                    other=rng.choice(np.setdiff1d(indices,good),128,replace=False)
                    indices=np.r_[good,other]
                train_x=torch.tensor(np.array(xs)[indices],dtype=torch.double)
                train_y=-torch.log1p(torch.tensor(np.array(ys)[indices],dtype=torch.double)).unsqueeze(-1)
                try:
                    with warnings.catch_warnings():
                        warnings.simplefilter('ignore')
                        gp=SingleTaskGP(train_x,train_y,train_Yvar=torch.full_like(train_y,1e-6),
                                        covar_module=ScaleKernel(MaternKernel(nu=2.5,ard_num_dims=d)),outcome_transform=Standardize(m=1))
                        fit_gpytorch_mll(ExactMarginalLogLikelihood(gp.likelihood,gp),optimizer_kwargs={'options':{'maxiter':60}},max_attempts=2)
                        check()
                        acq=LogExpectedImprovement(gp,best_f=train_y.max())
                        bounds=torch.stack([torch.zeros(d),torch.ones(d)]).double()
                        if method=='turbo':
                            center=train_x[train_y.argmax()]
                            weights=gp.covar_module.base_kernel.lengthscale.detach().reshape(-1)
                            weights=weights/weights.prod().pow(1/d)
                            bounds=torch.stack([(center-weights*length/2).clamp(0,1),(center+weights*length/2).clamp(0,1)])
                        candidate,_=optimize_acqf(acq,bounds=bounds,q=1,num_restarts=5,raw_samples=64,options={'maxiter':60,'batch_limit':1})
                    x=candidate.detach().cpu().numpy()[0]
                    consecutive_failures=0
                    details['bayesian_evaluations']+=1
                except (ModelFittingError, RuntimeError, ValueError) as exc:
                    gp_failures+=1;consecutive_failures+=1
                    details.update(gp_failed_iterations=gp_failures,last_gp_error=type(exc).__name__+': '+str(exc))
                    if consecutive_failures>=3:
                        remaining=limit-len(xs)
                        if remaining>=5:
                            _,_,fallback=global_search('differential_evolution',evaluate,xs[int(np.argmin(ys))],seed=seed+1,max_evaluations=remaining,check=check)
                            details.update(fallback='differential_evolution',fallback_details=fallback)
                        else:
                            for _ in range(remaining):evaluate(rng.random(d))
                        break
                    x=rng.random(d)
                if np.min(np.linalg.norm(np.array(xs)-x,axis=1))<1e-7:x=rng.random(d)
                previous=min(ys[offset:]);value=evaluate(x)
                if method=='turbo':
                    improved=value<previous-1e-3*abs(previous)
                    successes=successes+1 if improved else 0;failures=0 if improved else failures+1
                    if successes>=3:length=min(1.6,2*length);successes=0
                    if failures>=max(4,d):length/=2;failures=0
                    if length<.5**7:
                        offset=len(xs);length=.8;successes=failures=0;restarts+=1
                        for x in rng.random((count,d)):evaluate(x)
                    details.update(variant='TuRBO-1 with LogEI',trust_region_length=length,restarts=restarts)
        else:
            raise ValueError('Unknown global search method: '+method)
    except SearchLimit:
        pass
    if len(xs)<limit and details['termination']=='evaluation_limit':details['termination']='solver_terminated'
    details['evaluations']=len(xs)
    return np.array(xs),np.array(ys),details
