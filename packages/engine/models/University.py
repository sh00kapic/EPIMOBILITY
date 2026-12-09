#!/usr/bin/env python3
import math

class University:
    def __init__(self, name: str, preferences: list[str]):
        self.name: str = name
        self.preferences: list[str] = preferences
        self.capacity: int = 5
        self.choice: str | None = None
        self.rank: dict[str, int] = {s: i for i, s in enumerate(preferences)}
        self.choices: list[str] = []

    def reset(self):
        self.choice = None

    def reset_multi(self):
        self.choices = []

    def get_uni_choice_index_preferences(self) -> float:
        if self.choice is None:
            return math.inf
        return self.rank[self.choice]
    
    def get_uni_choice_index_preferences_multi(self) -> float:
        if self.choices == []:
            return math.inf
        return self.get_lowest_rank_preferences()

    def get_lowest_rank_preferences(self) -> float:
        return max(self.rank.values())

    def get_lowest_rank_student(self) -> float:
        current_students: list[int] = []
        for c in self.choices:
            current_students.append(self.rank[c])
        return max(current_students)

    def get_max_rank_preference(self) -> float:
        return min(self.rank.values())

    def get_uni_index_preferences(self, s: str) -> float:
        return self.rank.get(s, math.inf)

    def prefers(self, s: str) -> bool:
        choice = self.get_uni_choice_index_preferences()
        pretendant = self.get_uni_index_preferences(s)
        return pretendant < choice

    def prefers_multi(self, s: str) -> bool:
        choice = self.get_uni_choice_index_preferences_multi()
        pretendant = self.get_uni_index_preferences(s)
        return pretendant < choice

    def propose(self, student: str) -> tuple[bool, str | None]:
        if not self.prefers(student):
            return False, None
        evicted = self.choice
        self.choice = student
        return True, evicted

    def remove_lowest_student(self) -> str:
        lowest = int(self.get_lowest_rank_student())
        evicted: str = self.preferences[lowest]
        print(evicted)
        self.choices.remove(evicted)
        return evicted

    def propose_multi(self, student: str) -> tuple[bool, str | None]:
        if not self.prefers_multi(student):
            return False, None
        if len(self.choices) < self.capacity:
            self.choices.append(student)
            return False, None
        evicted = self.remove_lowest_student()
        self.choices.append(student)
        return True, evicted
