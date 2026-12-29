# Frequently asked questions

Words such as *score* or *run* are explained in the [glossary](glossary.md).

- [For students](#for-students)
- [For the administration](#for-the-administration)

## For students

### How many wishes do I need?

Five different universities, ranked from the one you want most to the one you want least. A shorter list cannot be
saved.

### Can I change my wishes after saving them?

Yes, as often as you like, until the wishes are closed. Only your last saved list counts.

### Should I put a less popular university first to improve my chances?

No. Rank your five universities in the order you really want them. Your score does not depend on the rank of a wish, and
putting a university lower in your list never helps you get it.

What matters is which five you choose. Check the GPA and the English level each university asks for, and keep at least
one wish where you are well above them.

### How is my score calculated?

By default, your GPA counts for 50%, your English result for 30% and your community involvement for 20%. The
administration can change these values. The [glossary](glossary.md#score) gives an example.

### Why did I not get my first wish?

Your result gives the reason for each wish:

| Reason | What it means |
|---|---|
| You do not meet a requirement | Your GPA or your English level, for example, is below what the university asks for. |
| Your score is lower than the last admitted student's | The university was full, and the students it accepted ranked higher than you. |
| Another student won the tie-break | You had the same score as the last admitted student, and the [tie-break](glossary.md#tie-break) was in their favor. |
| No seats were available | The university had no seat to offer. |
| You got a higher choice | This wish was not looked at, because you got one you ranked higher. |

### I got none of my wishes. What now?

You are *unassigned*: each of your five universities was full or asked for more than your results. The platform does not
place you anywhere else by itself. Contact the administration.

### When will I see my result?

As soon as the administration publishes it. Until then, the results page says that it is not available yet.

### Can other students see my wishes or my result?

No. Each student only sees their own.

### The platform says "Too many attempts" when I sign in. What should I do?

After five wrong passwords, signing in is blocked for up to one minute, even with the right password. Wait, then try
again.

### Are these partnerships real?

No. This is a student project: the school, the students and the partnerships are fictional.

## For the administration

### Which method should I choose, Gale-Shapley or Boston?

Gale-Shapley, for any result you want to publish. It guarantees that no student can point to a university that took
someone it ranks lower. Boston is there for comparison, and the platform refuses to publish it.

With the demonstration data (1,000 students, 100 universities):

| | Gale-Shapley | Boston |
|---|---:|---:|
| Students who get their first wish | 62.9% | 68.9% |
| Students with no university | 17.8% | 18.5% |
| Average rank of the wish obtained | 1.39 | 1.25 |
| Blocking pairs (unfair cases) | 0 | 116 |

### What should I check before publishing?

1. The wishes are closed.
2. The run was started **after** that. A run uses the wishes as they were when it started.
3. The run uses Gale-Shapley and shows 0 blocking pairs.
4. The share of students with no university is acceptable. If it is not, try other rules and compare the two runs.

### Can I cancel a publication?

No, but you can publish another run. Students always see the last one published.

### If I change the rules, do I lose the previous results?

No. Each change creates a new version of the rules. Old versions and old runs are kept, and you can replay a run to
check its result.

### Why do two runs with the same rules give slightly different results?

Either the wishes or the student data changed between the two runs, or the lottery numbers were drawn again. To compare
two sets of rules fairly, give both runs the same draw number, called *seed*.

### Does starting a run change anything for students?

No. Students see nothing until you publish. You can start as many runs as you need.
