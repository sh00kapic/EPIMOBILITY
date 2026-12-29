#!/usr/bin/env python3
import math


class University:
    def __init__(self, name: str, preferences: list[str], capacity: int = 5):
        """
        Initialize the university. An university may accept a
        certain number of student. It could also reject depending
        of their preference. Consequently, it is important to correctly
        set the order of the university preferences list

        Args:
        name: the university name. It is important to define it correctly
        so the student can find it without error (case-sensitive)
        preferences: the university preferences in term of students.
        Beware, this list MUST be sorted. The lower the student index,
        the best the student profile is, for the university at least.
        capacity: the number of seats, for the multi-seat version.
        """
        self.name: str = name
        self.preferences: list[str] = preferences
        self.capacity: int = capacity
        self.choice: str | None = None
        self.rank: dict[str, int] = {s: i for i, s in enumerate(preferences)}
        self.choices: list[str] = []

    def reset(self):
        """
        reset the university choice

        This is the single-seat version. See the multi-seat version
        with the method reset-multi.
        """
        self.choice = None

    def reset_multi(self):
        """
        reset the university choices.

        This is the multi-seat version. For the single one, this
        the reset method.
        """
        self.choices = []

    def get_uni_choice_index_preferences(self) -> float:
        """
        Get the university choice based an intern index

        This is the single-seat version, see the multi-seat
        method: get_uni_choice_index_preferences_multi
        """
        if self.choice is None:
            return math.inf
        return self.rank[self.choice]

    def get_uni_choice_index_preferences_multi(self) -> float:
        """
        Get the university choice based on the lowest rank.
        """
        if self.choices == []:
            return math.inf
        return self.get_lowest_rank_student()

    def get_lowest_rank_preferences(self) -> float:
        """
        Return the lowest student rank, and consequently
        the highest index available from the rank dict.
        """
        return max(self.rank.values())

    def get_lowest_rank_student(self) -> float:
        """
        Return the lowest student rank from the student
        list who get temporarily accepted.
        """
        current_students: list[int] = []
        for c in self.choices:
            current_students.append(self.rank[c])
        return max(current_students)

    def get_max_rank_preference(self) -> float:
        """
        Return the highest student rank, and consequently
        the lowest index available from the rank dict.

        """
        return min(self.rank.values())

    def get_uni_index_preferences(self, s: str) -> float:
        return self.rank.get(s, math.inf)

    def prefers(self, s: str) -> bool:
        """
        Check if the pretendant student is eligible to be the preferred
        choice or not.
        Single-seat version, see prefers_multi for the multi-seat version.

        Args:
        s: the pretendant student name
        """
        choice = self.get_uni_choice_index_preferences()
        pretendant = self.get_uni_index_preferences(s)
        return pretendant < choice

    def prefers_multi(self, s: str) -> bool:
        """
        Check if the pretendant student is eligible to be one of the preferred
        choice or not.
        Multi-seat version, see prefers for the single-seat version.

        Args:
        s: the pretendant student name
        """
        if self.capacity == 0:
            return False
        if len(self.choices) < self.capacity:
            return s in self.rank
        return self.get_uni_index_preferences(s) < self.get_lowest_rank_student()

    def propose(self, student: str) -> tuple[bool, str | None]:
        """
        Accept or not the student in parameter based
        on its personnal preferences.
        If the student is accepted, then reject the student with the lowest
        preference rank.

        This is the single-seat version of the algorithm. See the new one
        method in reference: propose_multi
        """
        if not self.prefers(student):
            return False, None
        evicted = self.choice
        self.choice = student
        return True, evicted

    def remove_lowest_student(self) -> str:
        """
        Remove the student with the lowest rank from the university choices
        """
        lowest = int(self.get_lowest_rank_student())
        evicted: str = self.preferences[lowest]
        self.choices.remove(evicted)
        return evicted

    def propose_multi(self, student: str) -> tuple[bool, str | None]:
        """
        Accept or not the student in parameter based
        on its personnal preferences.
        If the student is accepted, then reject the student with the lowest
        preference rank.

        This is the multi-seat version of the algorithm. See the old one
        method in reference: propose

        Args:
        student: the pretendant student name
        """
        if not self.prefers_multi(student):
            return False, None
        if len(self.choices) < self.capacity:
            self.choices.append(student)
            return True, None
        evicted = self.remove_lowest_student()
        self.choices.append(student)
        return True, evicted
