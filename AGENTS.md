# Plotmark development

- Use the existing checkout and Git history. Release work branches from the recovered living-world branch. Preserve stacked pull requests and recovery files.
- Use Node 24 and `npm ci`. Run the production build and Playwright checks before promotion.
- Keep workspace data and browser profiles local. Use synthetic IndexedDB records for tests, screenshots, and performance measurements.
- Keep `.env*` and `.vercel/` out of source control. Verify the Vercel team, project, and current aliases before deploying.
- Check [status](docs/STATUS.md), [decisions](docs/DECISIONS.md), and the [handoff](docs/HANDOFF.md) before resuming release work.
