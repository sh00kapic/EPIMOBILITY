#!/usr/bin/env python3
from .University import University


class Student:
    def __init__(self, name: str, preferences: list[str]):
        """
        Initialize the student

        Args:
        name: the student name
        preferences: the student preferences for its university application.
        This list MUST be sorted. The lowest index the university name have,
        the top priority the university is.
        """
        self.name: str = name
        self.preferences: list[str] = preferences
        self.choice: str | None = None
        self.proposal_index: int = 0

    def engage(self, uni: University) -> str | None:
        """
        The student apply on the target university
        Beware, this is the old single-seat version of the method.
        For the multi-seat, use the engage_multi method.

        Args:
        uni: the targeted university.
        """
        accepted, evicted = uni.propose(self.name)
        if accepted:
            self.choice = uni.name
            return evicted
        self.proposal_index += 1

    def engage_multi(self, uni: University) -> str | None:
        """
        The student apply on the target unversity
        This is the multi-seat version of the method.
        For single-seat, use the engage method.

        Args:
        uni: the target university.
        """
        accepted, evicted = uni.propose_multi(self.name)
        if accepted:
            self.choice = uni.name
            return evicted
        self.proposal_index += 1

    def current_target(self) -> str:
        """
        Return the name of the current university target.
        """
        return self.preferences[self.proposal_index]

    def has_proposal_left(self) -> bool:
        """
        Check if the student have university proposal left or not
        """
        return self.proposal_index < len(self.preferences)

    def is_engaged(self):
        """Check if the student is engaged"""
        return self.choice is not None

    def unengage(self):
        """Un-engage the student from its selected university."""
        self.choice = None
        self.proposal_index += 1

    def reset(self):
        """Reset the student choice and proposal index."""
        self.choice = None
        self.proposal_index = 0
