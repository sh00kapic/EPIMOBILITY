# Glossary

The words used by the platform, in alphabetical order. No technical knowledge is needed.

See also the [frequently asked questions](faq.md).

## Assignment

The university a student gets at the end of a [run](#run). A student gets one university at most.

## Blocking pair

A student and a university that would both prefer each other to what they got.

*Example: Alex prefers university A to the one they got, and A has a free seat or took a student it ranks lower than
Alex. Alex and A are a blocking pair: the assignment was not fair to Alex.*

An assignment with no blocking pair is [stable](#stability).

## Bonus

Points added to a student's [score](#score) when they meet a condition, for example having a personal project.
A bonus can also be negative: it is then a penalty.

## Boston

One of the two ways the platform can assign students. It serves as many first wishes as possible, but it can create
[blocking pairs](#blocking-pair). It is used for comparison only: its results cannot be published.

See also [Gale-Shapley](#gale-shapley).

## Community involvement

A mark from 0 to 100 for what a student does outside their courses, such as running a student club. Some screens call it
*associative*.

## Criterion

Something that counts in the [score](#score), such as the [GPA](#gpa), the English level or
[community involvement](#community-involvement). Each criterion has a [weight](#weight).

## Eliminatory threshold

A minimum a student must reach to be accepted by a university, whatever their [score](#score).

*Example: a university asks for a GPA of 2.7. A student with 2.4 cannot get it, even if seats are left.*

## English level

A level from A1 (beginner) to C2 (proficient). The platform works it out from the TOEIC or IELTS result, so students who
took different tests are compared fairly.

| Level | TOEIC | IELTS |
|---|---|---|
| A1 | 10 to 220 | 0 to 2.5 |
| A2 | 225 to 545 | 3 to 3.5 |
| B1 | 550 to 780 | 4 to 5 |
| B2 | 785 to 940 | 5.5 to 6.5 |
| C1 | 945 to 990 | 7 to 8 |
| C2 | not measured by this test | 8.5 to 9 |

## Gale-Shapley

The way the platform assigns students when the results are to be published. Each student is proposed to the universities
of their list, in order. A full university keeps the students it ranks highest, and the others move on to their next
wish. The result is always [stable](#stability).

See also [Boston](#boston).

## GPA

*Grade point average*: the average of a student's marks, here from 0 to 4.

## Last admitted score

The [score](#score) of the last student a university accepted. When a university is full, a student needs a higher score
than this one to get it. With an equal score, the [tie-break](#tie-break) decides.

## Lottery number

A number drawn at random for each student in a [run](#run). It is used only when two students are still equal after
every other [tie-break](#tie-break). It is kept with the run, so the draw can be checked later.

## Publication

The moment when the administration makes the results of a [run](#run) visible to students. Before that, students see no
result.

## Replay

Computing an old [run](#run) again with the same rules, the same wishes and the same
[lottery numbers](#lottery-number). It proves that the result has not been changed: both must be identical.

## Rules

All the settings used to assign students: [criteria](#criterion) and their [weights](#weight),
[eliminatory thresholds](#eliminatory-threshold), [bonuses](#bonus) and [tie-breaks](#tie-break). The administration can
change them. Each change is saved as a new version, and the old versions are kept.

## Run

One calculation of the assignment for all students. The administration can start several runs to compare them. Students
see nothing until one of them is [published](#publication).

## Score

The number of points that ranks a student for a university, out of 100 with the default [rules](#rules). It adds up the
[criteria](#criterion), each multiplied by its [weight](#weight), then the [bonuses](#bonus).

*Example with the default rules (GPA 50%, English 30%, community involvement 20%): a GPA of 3.2 out of 4 is worth 80
points out of 100, a TOEIC of 785 is worth 60, and a community involvement of 50 is worth 50. The score is
80 × 50% + 60 × 30% + 50 × 20% = 68.*

## Seats

The number of students a university can accept.

## Stability

An assignment is stable when it has no [blocking pair](#blocking-pair): no student can say "I wanted this university
more than the one I got, and it took someone it ranks lower than me".

## Tie-break

The rule that decides between two students with the same [score](#score). By default, the platform compares the GPA,
then the English result, then the [lottery number](#lottery-number).

## Unassigned

A student who got none of their five [wishes](#wish).

## Weight

How much a [criterion](#criterion) counts in the [score](#score). With a weight of 50%, it counts for half of the score.

## What-if comparison

Two [runs](#run) shown side by side, to see what a change of [rules](#rules) would do before publishing anything.

## Wish

A university chosen by a student. Each student ranks five different universities, starting with the one they want most.
Some screens call it a *choice*.
