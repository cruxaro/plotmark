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

Garden opens full screen near the first bed. Drag to turn, pinch or scroll to travel from the plot to the valley, regions, and globe. Use the camera buttons for keyboard control. Sound is optional and pauses when you leave Garden or hide the tab. A still illustration and the Field Guide show the same grove, wildlife, and settlements when WebGL 2 is unavailable. **Water new growth** plays one optional reveal for the batch of growth already earned. The history arrows browse recorded states, and **Return to live** opens the current plot.

Progress shows the garden’s recorded daily totals over 7 or 30 days. Select a date to open that state in Garden. Pin up to three open tasks in **Up next**, or press **⌘K** / **Ctrl+K** to find a task by title.

A garden starts with a bare six-plant bed. Three contributions grow each plant from a sprout to a young plant to a mature plant. The next contribution plants a new sprout. Finishing the first bed opens the river valley. Each subsequent contribution adds a tree, and every 24 trees fills a grove. Milestones open habitats, wildlife, cottages, and farmland. Groves and discoveries continue beyond 10,000 contributions. Use **Trailhead** to revisit the original bed, or select **Forest overview** to see the connected valleys. The detailed view loads nearby groves and the overview draws simplified canopy.

Open **ⓘ** in the navigation to browse the Journey. Its previews use the same scenery as Garden, including future discoveries. Visits and previews read the saved total or the selected historical total. They leave task and growth records intact.

Dexie stores tasks and a completion ledger in the `plotmark` IndexedDB database for the app’s address and browser profile. Completing or reopening a task updates its state, the ledger, and garden history in one transaction. A task can contribute once, including across tabs. Reopening removes its contribution. Deleting a completed task keeps only its ID in the ledger to preserve its growth.

When an earlier database upgrades, its current growth becomes the starting state. History records timestamps and garden totals from that point forward. Due dates are stored as local calendar dates. Plotmark runs without an account or server-side task storage. Clearing this site’s data removes tasks and garden history.

Font licenses are included for [IBM Plex Sans](public/IBM-Plex-Sans-OFL.txt) and [IBM Plex Mono](public/IBM-Plex-Mono-OFL.txt).
