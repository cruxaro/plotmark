# Release status

## Recovery checkpoint

The clean recovered checkout and remote `codex/living-world` pointed to `61c1422`. GitHub `main` and `v1.1.0` pointed to `7dac383`. Four stacked pull requests were open. `codex/plotmark-release` branches from `61c1422` with the recovered renderer, procedural world, camera, task history, and checks intact.

The original suite passed 27 unit tests and 114 of 116 browser tests on this Mac. Both failures involved Tab focus in the WebKit delete dialog. An explicit dialog focus cycle restored all 116 checks.

## Implementation checkpoint

Version 1.2.0 adds priority, Upcoming, a keyboard calendar, optional recurrence, deletion undo, transactional backups, activity-day statistics, and offline app loading. Regional canopy level-of-detail keeps a subset of the same trees when the sample gets coarser. Verification covers synthetic saves only.

The intended Vercel project is `sid-projects5/plotmark`. Its production alias is `plotmark-six.vercel.app`. GitHub Actions uses Node 24. The prebuilt Vercel deployment was built locally with Node 26.15.0 and has no server runtime or configured user environment variables. Generated deployment URLs require Vercel Authentication. An unrelated application uses `plotmark.vercel.app`.

## Release candidate `bc5d735`

- The candidate passed formatting, lint, type checking, 33 unit and storage tests, and 128 Playwright tests on macOS across Chromium and WebKit at desktop and phone sizes. The checks include axe, 320 CSS pixel reflow, legacy storage, offline refresh, quota rollback, and camera navigation. A separate persistent Chromium profile kept its task and growth after a full browser restart.
- The protected preview reported READY. The authenticated Vercel Deployment Files API matched all seven static file digests and the route configuration against the local artifact. The preview URL returned the expected SSO redirect. The production-target build matched the preview bytes before staging. [Vercel preview](https://plotmark-dbhhemr66-sid-projects5.vercel.app/)
- `npm audit` found zero known vulnerabilities. The deployment includes static assets and has no functions. Task titles render as text, backup imports validate structure and relationships, and test sessions use synthetic records. Attempting to read the old preview with `vercel curl` caused the CLI to create an automation bypass secret. That secret was revoked and Vercel confirmed the bypass list was empty.

## Production release

- Linux CI passed 33 unit and storage tests and all 160 Playwright tests across Chromium, WebKit, and Firefox. The Linux runner uses a virtual audio sink for Firefox. [GitHub Actions](https://github.com/orivstelq/plotmark/actions/runs/48768086380)
- Vercel promoted deployment `dpl_FBy6noAczi2azQZccwtHyJV7apDK`, built from `bc5d735`. The public alias served the expected HTML and assets over HTTPS. The hosted smoke checked the live security headers, 404 routing, v1 data migration, task completion, persistence after refresh, the six camera scales, reset, growth history, browser console, and same-origin network behavior. The layouts fit 320 and 768 CSS pixels. Six additional Chromium and WebKit checks passed for scheduling, backups, and offline refresh. [Production](https://plotmark-six.vercel.app/)
- The release tag points to the deployed commit. The review pull request stays open on the recovered living-world branch. [GitHub release](https://github.com/orivstelq/plotmark/releases/tag/v1.2.0) · [Pull request](https://github.com/orivstelq/plotmark/pull/6)

## Measured rendering

At 10,000 synthetic completions on a MacBook Air with Apple M2 and 8 GiB RAM, Chromium 160 used ANGLE Metal at 1440 × 900 CSS pixels. The first 3D canvas became visible in 1.92 seconds from navigation to the local production build. The table summarizes five seconds of actual rendering calls per scene with ambient motion enabled.

| Scene   | Rendered frames per second | P95 frame interval | Median draw calls per frame |  JS heap |
| ------- | -------------------------: | -----------------: | --------------------------: | -------: |
| Garden  |                       20.2 |            51.0 ms |                         286 | 13.7 MiB |
| Regions |                       20.2 |            50.8 ms |                          53 | 13.1 MiB |
| Orbit   |                       20.0 |            50.8 ms |                           4 | 11.7 MiB |
| Space   |                       20.0 |            50.8 ms |                           7 | 13.0 MiB |

The JavaScript heap was 10.5 MiB after returning to Garden and collecting garbage. This measures the main renderer JavaScript heap. The initial JavaScript measured 132.75 kB gzip, the stylesheet 7.33 kB gzip, and the renderer 162.50 kB gzip. Vite reports the uncompressed 620 kB renderer chunk above its default warning threshold.

The evidence gallery includes desktop and phone renders, a 9.8-second capture of the six camera scales, and a nine-save progression series from 6 to 12,500 contributions. These captures use synthetic browser profiles and the same static files as `bc5d735`. A separate input check exercised two-finger pinch and tap on an emulated phone, and wheel zoom at desktop size.

## Verification limits

Phone layouts were emulated. Physical iPhone and Windows devices were outside this pass. Local Firefox Nightly failed to open its temporary profile on macOS, so Firefox coverage runs in Linux CI. Browsers without WebGL 2 use the still view and Field Guide. Garden lighting has ambient animation and uses a fixed time of day.

## 1.2.1 interaction pass

The two 1.2.0 checks on the handoff commit failed the Chromium desktop wildlife resume test. Run 48769835568 recorded two paints after resume and timed out while waiting for a third. Its workflow retained the trace on the runner and uploaded no artifacts. Six local repeats of the original assertion passed. The previous renderer had independent ambient and invalidation frame callbacks, so one frame could paint twice. The patch uses a single scheduler and tests motion at a controlled frame cadence. CI now uploads failed traces. [Failed Actions run](https://github.com/orivstelq/plotmark/actions/runs/48769835568)

On an M2 MacBook Air at 1440 × 900 with Chromium 160 and ANGLE Metal, the original build’s largest first-ascent frame gap was 467–483 ms across 19, 500, 2,500, 5,000, and 12,500 contributions. The repeatable patch run measured 50–67 ms. P95 frame intervals during ascent, rotation, and descent were 16.7–16.8 ms. These are browser frame intervals during input, with video capture disabled. The worker prepares the globe textures, and the renderer defers local detail builds until the camera is descending.

A controlled reproduction delivered one browser frame after resume. The old build painted twice and would have failed the original wait for a third paint. The patched build painted once and continued on each subsequent frame. This confirms the duplicate-paint path and the sensitivity of the old assertion to frame delivery. The missing trace leaves the trigger of the original CI slowdown undetermined.

The patch passed 33 unit and storage tests and all 160 browser checks on the Mac under Node 24. Chromium and WebKit covered desktop and phone viewports. Firefox 162 ran with isolated application-data storage. GitHub rejected the hosted job before allocating a runner because of its account billing or spending limit. [Blocked Actions run](https://github.com/orivstelq/plotmark/actions/runs/48808595566)

The 1.2.0 production deployment for rollback is `dpl_FBy6noAczi2azQZccwtHyJV7apDK` at commit `bc5d735`. Version 1.2.1 leaves the database schema and backup format unchanged.
