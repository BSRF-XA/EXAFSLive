export const algorithmLabels={"differential_evolution": "Differential evolution + local refinement", "lshade": "L-SHADE + local refinement", "adaptive_de": "jDE + local refinement", "cmaes": "CMA-ES + local refinement", "particle_swarm": "Particle swarm + local refinement", "genetic": "Genetic search + local refinement", "multistart": "Sobol + multistart least squares", "dual_annealing": "Dual annealing + local refinement", "basinhopping": "Basin hopping + local refinement", "shgo": "SHGO + local refinement", "direct": "DIRECT + local refinement", "hybrid": "Bayesian LogEI + local refinement", "turbo": "Trust-region Bayesian + local refinement", "local": "Single-start local least squares"};

Object.assign(algorithmLabels,{hybrid_de_fallback:'Bayesian search with differential-evolution fallback',turbo_de_fallback:'Trust-region Bayesian search with differential-evolution fallback',sobol_only:'Initial exploration + local refinement'});

export const algorithmShortLabels={"differential_evolution": "Differential evolution", "lshade": "L-SHADE", "adaptive_de": "jDE", "particle_swarm": "Particle swarm", "genetic": "Genetic search", "cmaes": "CMA-ES", "multistart": "Multistart", "dual_annealing": "Dual annealing", "basinhopping": "Basin hopping", "shgo": "SHGO", "direct": "DIRECT", "hybrid": "Bayesian search", "turbo": "Trust-region Bayesian", "local": "Local least squares"};

algorithmLabels.variable_projection='Bounded variable projection + differential evolution';
algorithmShortLabels.variable_projection='Variable projection';
