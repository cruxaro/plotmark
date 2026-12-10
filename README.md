# Plotmark

Plotmark is a browser-based task list. Each finished task grows a garden by one step. Open shows unfinished tasks, Today shows unfinished tasks due today or overdue, and Completed shows finished tasks.

## Run locally

Use Node.js 24 and npm.

```sh
npm ci
npm run dev
```

## Run checks

```sh
npm run format:check
npm run lint
npm run typecheck
npm test
npm run build
npx playwright install chromium webkit
npm run test:e2e
```

Playwright serves the production build and runs desktop and phone-sized checks in Chromium and WebKit. On Linux, use `npx playwright install --with-deps chromium webkit` to install the system dependencies too.

## Garden and storage

Open Garden to view the plot in 3D. Drag to rotate, pinch to zoom, or use the camera buttons. A still illustration and the field guide show the same grove and wildlife when WebGL 2 is unavailable. **Water new growth** plays one optional reveal for the batch of growth already earned. The history arrows browse recorded states, and **Return to live** opens the current plot.

Progress shows the garden’s recorded daily totals over 7 or 30 days. Select a date to open that state in Garden. Pin up to three open tasks in **Up next**, or press **⌘K** / **Ctrl+K** to find a task by title.

A garden starts with a bare six-plant bed. Three contributions grow each plant from a sprout to a young plant to a mature plant. The next contribution plants a new sprout. Finishing the first bed opens the river valley. Each subsequent contribution adds a tree, and every 24 trees fills a grove. Wildlife arrives as the first grove grows. Use **Trailhead** to revisit the original bed, or **Browse beds** to see the legacy bed view. Garden renders one grove at a time. The forest uses the same saved totals as the beds and Progress, so earlier gardens open at the growth they already earned.

Dexie stores tasks and a completion ledger in the `plotmark` IndexedDB database for the app’s address and browser profile. Completing or reopening a task updates its state, the ledger, and garden history in one transaction. A task can contribute once, including across tabs. Reopening removes its contribution. Deleting a completed task keeps only its ID in the ledger to preserve its growth.

When an earlier database upgrades, its current growth becomes the starting state. History records timestamps and garden totals from that point forward. Due dates are stored as local calendar dates. Plotmark runs without an account or server-side task storage. Clearing this site’s data removes tasks and garden history.

Font licenses are included for [IBM Plex Sans](public/IBM-Plex-Sans-OFL.txt) and [IBM Plex Mono](public/IBM-Plex-Mono-OFL.txt).
