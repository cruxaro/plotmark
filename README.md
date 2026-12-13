# Plotmark

Plotmark is a browser-based task workspace with a garden that grows as you finish tasks. Open shows unfinished tasks. Today includes overdue tasks, Upcoming shows future deadlines, and Calendar lists tasks by due date. Use Up next for up to three pinned tasks, or filter a view by priority.

## Run locally

Open the [live Plotmark app](https://plotmark-six.vercel.app/) or use Node.js 24 and npm to run it locally.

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
npx playwright install chromium webkit firefox
npm run test:e2e
```

Playwright serves the production build and runs desktop and phone-sized checks in Chromium and WebKit, with desktop coverage in Firefox. On Linux, use `npx playwright install --with-deps chromium webkit firefox` to install the system dependencies too.

## Plan and back up work

Open a task’s actions menu to edit its priority or repeat schedule. Repeating tasks need a due date. Completing an occurrence schedules one future task. Reopening and completing the original again earns one contribution and keeps the scheduled task. Undo is available after completion or deletion.

Use **⌘K** or **Ctrl+K** to find a task. Use **⌘⌥N** or **Ctrl+Alt+N** to focus the new-task field. In Calendar, use the arrow keys to move between dates.

Open **Workspace data** to download a local JSON backup of tasks and garden history. Restoring a backup replaces those records in the current browser, so export the current workspace first if you want to keep it. After a successful online visit and cache setup, Plotmark can reopen offline and save changes locally.

## Garden and storage

Garden opens full screen near the first bed. Drag to turn, pinch or scroll to rise through the forest, valley, and earned regions to orbit and space. Use the camera buttons for keyboard control and **Reset view** to return to Trailhead. Select a region on the globe or use the region menu to descend. Sound is optional and fades as you leave the atmosphere. A still illustration and the Field Guide show the grove, wildlife, and settlements when WebGL 2 is unavailable. **Water new growth** plays one optional reveal for the batch of growth already earned. The history arrows browse recorded states, and **Return to live** opens the current plot.

Progress shows the garden’s recorded daily totals, completion days, and longest streak over 7 or 30 days. Select a date to open that state in Garden.

A garden starts with a bare six-plant bed. Three contributions grow each plant from a sprout to a young plant to a mature plant. The next contribution plants a new sprout. Finishing the first bed opens the river valley. Each subsequent contribution adds a tree, and every 24 trees fills a grove. Milestones open wider terrain around Trailhead, including habitats, wildlife, cottages, and farmland. The same coordinates are used for the regional map and globe. Groves and discoveries continue beyond 10,000 contributions. Use **Trailhead** to revisit the original bed, or select **Forest overview** to see the connected valleys. The detailed view loads nearby groves and the overview draws simplified canopy.

Open **ⓘ** in the navigation to browse the Journey. Its previews use the same scenery as Garden, including future discoveries. Visits and previews read the saved total or the selected historical total. They leave task and growth records intact.

Dexie stores tasks and a completion ledger in the `plotmark` IndexedDB database for the app’s address and browser profile. Completing or reopening a task updates its state, the ledger, and garden history in one transaction. A task can contribute once, including across tabs. Reopening removes its contribution. Deleting a completed task keeps only its ID in the ledger to preserve its growth.

When an earlier database upgrades, its current growth becomes the starting state. History records timestamps and garden totals from that point forward. Due dates are stored as local calendar dates. Plotmark runs without an account or server-side task storage. Clearing this site’s data removes tasks and garden history.

Font licenses are included for [IBM Plex Sans](public/IBM-Plex-Sans-OFL.txt) and [IBM Plex Mono](public/IBM-Plex-Mono-OFL.txt).

See [release notes](docs/RELEASE-1.2.0.md), [architecture decisions](docs/DECISIONS.md), and [deployment handoff](docs/HANDOFF.md).
