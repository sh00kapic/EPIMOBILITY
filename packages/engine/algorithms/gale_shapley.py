"""Gale-Shapley: deferred acceptance, student-proposing, with capacities (hospitals/residents).
Stable (no blocking pair), student-optimal, not manipulable by students.
The algorithm itself is in student_pool.py; this module connects it to `Problem` and `Result`."""

from ..models.Student import Student
from ..models.University import University
from .problem import Problem, Result
from .student_pool import StudentPool


def gale_shapley(p: Problem) -> Result:
    pool = StudentPool([Student(s.id, p.eligible[s.id]) for s in p.students])
    unis = [University(u, sorted(rank, key=rank.get), p.cap[u]) for u, rank in p.rank.items()]
    pool.stable_marriage_multi(unis)
    assignment = {s.name: s.choice for s in pool.pool}
    cutoff = {u.name: min(p.score[(s, u.name)] for s in u.choices) for u in unis if u.choices}
    return Result("gale_shapley", assignment, cutoff)
