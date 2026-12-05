"""Geometric site equivalence, with explicit position tolerance in angstroms.

Input atom order and cell are preserved. This is not a magnetic-symmetry or
electronic-equivalence calculation. Failure never silently merges sites.
"""
import numpy as np

POSITION_TOLERANCE = 1e-3


def distinct_sites(atoms, sites):
    tolerance = POSITION_TOLERANCE
    symmetry = dict(status='unresolved', method=None, symbol=None, tolerance=tolerance)
    sets = [[i] for i in range(len(atoms))]
    try:
        if all(atoms.pbc):
            import spglib
            dataset = spglib.get_symmetry_dataset(
                (atoms.cell.array, atoms.get_scaled_positions(), atoms.numbers),
                symprec=tolerance)
            if dataset is None:
                raise ValueError('Space-group determination did not converge')
            labels = np.asarray(dataset.equivalent_atoms)
            sets = [np.flatnonzero(labels == value).tolist() for value in np.unique(labels)]
            symmetry.update(status='resolved', method='spglib', symbol=dataset.international,
                            spacegroup=int(dataset.number), version=spglib.__version__)
        elif not any(atoms.pbc):
            from pymatgen.core import Molecule
            from pymatgen.symmetry.analyzer import PointGroupAnalyzer
            # A strict coordinate tolerance avoids combining approximately similar
            # environments in disordered clusters. Point-group symmetry acts on
            # the complete imported cluster, not just a radial fingerprint.
            analysis = PointGroupAnalyzer(Molecule(atoms.get_chemical_symbols(), atoms.positions),
                                          tolerance=tolerance, eigen_tolerance=1e-5,
                                          matrix_tolerance=1e-3)
            equivalent = analysis.get_equivalent_atoms()['eq_sets']
            sets = [sorted(map(int, group)) for group in equivalent.values()]
            symmetry.update(status='resolved', method='pymatgen point group', symbol=analysis.sch_symbol)
        else:
            symmetry['reason'] = 'Partial periodicity is not reduced to a 3D space group'
        flattened = [i for group in sets for i in group]
        if sorted(flattened) != list(range(len(atoms))) or any(
                len({int(atoms.numbers[i]) for i in group}) != 1 for group in sets):
            raise ValueError('Site equivalence is not a species-preserving partition')
    except (ValueError, RuntimeError, KeyError, TypeError, IndexError) as exc:
        sets = [[i] for i in range(len(atoms))]
        symmetry.update(status='unresolved', reason=str(exc))
    representatives = []
    for group in sorted(sets, key=min):
        representative = dict(sites[min(group)])
        representative.update(multiplicity=len(group), members=[i+1 for i in sorted(group)])
        representatives.append(representative)
    return representatives, symmetry
