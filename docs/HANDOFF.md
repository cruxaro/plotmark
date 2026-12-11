# Plotmark handoff

From the project root, run `npm ci`, `npm run dev`, and the checks in the [README](../README.md). `PLOTMARK_TEST_URL` points Playwright at an already running build. Each test uses an isolated browser context and a synthetic workspace.

- `src/tasks.ts` defines scheduling and grouping. `src/storage.ts` owns atomic writes and legacy IndexedDB upgrades. `src/backup.ts` validates versioned backups.
- `src/world-progress.ts`, `src/forest.ts`, and `src/landscape.ts` define progression and deterministic maps. `src/components/world-camera.ts` and `garden-renderer.ts` render the interactive world. `ForestStill.tsx` covers WebGL fallback.
- `vercel.json` configures static hosting and response headers. `vite.config.ts` applies the same headers to local preview and generates the offline asset manifest.

The established Vercel project is `sid-projects5/plotmark`. Link with `vercel link --project plotmark --scope sid-projects5`, inspect aliases and build configuration, and deploy a preview before assigning production domains. Use the browser’s authorized Vercel session to inspect a protected preview. The CLI can automatically add an automation bypass when running `vercel curl` against a protected deployment. Use normal Vercel Authentication for this project.

Use the previous deployment in the same project for a hosting rollback. Its public alias before 1.2.0 pointed at `plotmark-4c0797pep-sid-projects5.vercel.app`. Keep the same production origin so IndexedDB can open the existing workspace. Export a local backup before changing origins or troubleshooting corrupted records.

To capture synthetic screenshots, a camera video, and a local performance sample, run `node scripts/capture-release.mjs http://localhost:4173 <output-directory>` against `npm run preview`. The measurement uses Chromium’s Metal backend on macOS. Keep evidence from real workspaces outside release assets.

For a repeatable wheel ascent, globe rotation, and regional descent, run `node scripts/profile-camera.mjs http://localhost:4173 <output-directory>`. Use `PLOTMARK_COUNTS` to select fixture sizes and `PLOTMARK_CAMERA_VIDEO=1` with a single count to record the round trip. Run timing samples separately from Playwright workers and video capture.

If Playwright Firefox on macOS 27 reports that its profile folder is missing, set `CFFIXED_USER_HOME` to an empty temporary directory for the Firefox test run. This gives the bundled browser its own application-data location while Playwright manages each test profile. [Playwright issue](https://github.com/microsoft/playwright/issues/42768)
