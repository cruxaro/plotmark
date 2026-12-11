# Release status

## Recovery checkpoint

The clean recovered checkout and remote `codex/living-world` pointed to `61c1422`. GitHub `main` and `v1.1.0` pointed to `7dac383`. Four stacked pull requests were open. `codex/plotmark-release` branches from `61c1422` with the recovered renderer, procedural world, camera, task history, and checks intact.

The original suite passed 27 unit tests and 114 of 116 browser tests on this Mac. Both failures involved Tab focus in the WebKit delete dialog. An explicit dialog focus cycle restored all 116 checks.

## Implementation checkpoint

Version 1.2.0 adds priority, Upcoming, a keyboard calendar, optional recurrence, deletion undo, transactional backups, activity-day statistics, and offline app loading. Regional canopy level-of-detail keeps a subset of the same trees when the sample gets coarser. Verification covers synthetic saves only.

The intended Vercel project is `sid-projects5/plotmark`. Its production alias is `plotmark-six.vercel.app`. The project uses Node 24 and Vite, has no configured user environment variables, and is deployed from the CLI. Generated deployment URLs require Vercel Authentication. An unrelated application uses `plotmark.vercel.app`.
