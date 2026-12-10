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

Open Garden from the header to view the plot in 3D. Drag to turn the bed or use the camera buttons. A still illustration shows the same plants when WebGL 2 is unavailable.

A garden starts with a bare six-plant bed. Three contributions grow each plant from a sprout to a young plant to a mature plant. The next contribution plants a new sprout. After 18 contributions, the following one starts a new bed. The app renders one bed at a time, and you can browse earlier beds.

Dexie stores tasks and a completion ledger in the `plotmark` IndexedDB database for the app’s origin and current browser profile. Completing or reopening a task changes its state and its ledger entry in one transaction. The task ID is the ledger’s primary key, so concurrent completions cannot earn duplicate growth and an aborted write changes neither record. Reopening removes the contribution. Completing the task again restores it. Deleting a completed task removes its title, due date, and timestamps and retains its task ID in the ledger to preserve the growth. Deleting an open task leaves the count unchanged.

The task list and garden count come from the same committed read transaction. Dexie observes changes across tabs. Due dates are stored as local calendar dates. Clearing this site’s data removes tasks and garden history. The app runs without an account or server-side storage.

Font licenses are included for [IBM Plex Sans](public/IBM-Plex-Sans-OFL.txt) and [IBM Plex Mono](public/IBM-Plex-Mono-OFL.txt).
