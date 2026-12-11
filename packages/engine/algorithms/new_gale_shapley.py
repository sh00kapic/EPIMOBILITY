#!/usr/bin/env python3
from collections import deque
from typing import override
from packages.engine.models.Student import Student
from packages.engine.models.University import University

class StudentPool:
    def __init__(self, pool: list[Student]):
        self.pool: list[Student] = pool
        self.student_reject_propposal: str | None = None

    def add(self, student: Student):
        """
        Add a student to the student pool.

        Args:
        student: the student added.
        """
        self.pool.append(student)

    def all_student_engaged(self) -> bool:
        """Check if all the students in a pool are engaged in an university."""
        for s in self.pool:
            if s.choice is None:
                return False
        return True

    def unengage_the_student(self, r: str):
        """
        Unengage the student from its current university.

        Args:
        r: the student name.
        """
        for s in self.pool:
            if r == s.name:
                s.unengage()

    def get_target_uni(self, s: Student, uni_pool: list[University]) -> University | None:
        """
        Get the university the student in parameter aims in priority

        Args:
        student: the student
        uni_pool: the potential university pool the student want to apply
        """
        uni_name: str = s.preferences[s.proposal_index]
        for u in uni_pool:
            if uni_name == u.name:
                return u

    def stable_marriage(self, uni_pool: list[University]):
        """
        Apply the Gale-Shapley algorithm to the student pool from
        an university pool.
        Beware, this version of the algorithm is single-seat only.

        Args:
        uni_pool: the university pool
        """
        cycle = 1
        unis = {u.name: u for u in uni_pool}
        students = {s.name: s for s in self.pool}

        for s in self.pool:
            s.reset()
        for u in uni_pool:
            u.reset()

        free = deque(self.pool)
        while free:
            s = free.popleft()
            if not s.has_proposal_left():
                cycle += 1
                continue
            target_name = s.current_target()
            uni = unis.get(target_name)

            if uni is None:
                s.proposal_index += 1
                free.append(s)
                cycle += 1
                continue
            evicted = s.engage(uni)

            if s.is_engaged():
                if evicted is not None:
                    other = students[evicted]
                    other.unengage()
                    free.append(other)
            else:
                free.append(s)
            cycle += 1

    def stable_marriage_multi(self, uni_pool: list[University]):
        """
        Apply the Gale-Shapley algorithm to the student pool from
        an university pool.
        This version of the algorithm is multi-seat.

        Args:
        uni_pool: the university pool
        """
        cycle = 1
        students = {s.name: s for s in self.pool}
        unis = {u.name: u for u in uni_pool}

        for s in self.pool:
            s.reset()
        for u in uni_pool:
            u.reset_multi()
        free = deque(self.pool)
        while free:
            s = free.popleft()
            if not s.has_proposal_left():
                cycle += 1
                continue
            target_name = s.current_target()
            uni = unis.get(target_name)

            # In case there is no university in the pool
            if uni is None:
                s.proposal_index += 1
                free.append(s)
                cycle += 1
                continue
            evicted = s.engage_multi(uni)
            
            if s.is_engaged():
                if evicted is not None:
                    other = students[evicted]
                    other.unengage()
                    free.append(other)
            else:
                free.append(s)
            cycle += 1
            
    @override
    def __str__(self):
        string = ""
        for s in self.pool:
            string += f"{s.name} -> ["
            for p in s.preferences:
                string += f" {p} "
            string += "]\n"
        return string
