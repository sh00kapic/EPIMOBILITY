# How we used AI on the frontend

## Interface mockup

AI created the [EPIMOBILITY mockup (PDF)](epimobility-mockup.pdf). The first page shows
how students can filter universities and explore destinations on a map or in a list.

## Code documentation

AI wrote comments in the [web](../apps/web/src/Student.tsx) and
[mobile](../apps/mobile/src/StudentSession.tsx) code to explain what variables store,
what functions do and when the apps load or save data. The [web guide](../apps/web/README.md)
explains how to run the portal and where to find each feature.

## Web tests

Codex wrote the [web tests](../apps/web/src/tests/) using Vitest and React Testing Library.
They cover actions such as filtering universities, saving a wishlist and editing scoring rules.
The tests use sample API responses so they can run without a backend or database.
