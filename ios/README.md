# Plotmark for iPhone

An offline UIKit companion for iOS 16 and later. Each completed task grows one plant by a stage. Tasks live in the app’s sandbox. There is no sign-in, network service, or sync with the web app.

## Run and test

Open `ios/Plotmark.xcodeproj` in Xcode 16 or later. Choose the shared **Plotmark** scheme and an iPhone simulator running iOS 17 or later for testing. Press **⌘R** to run or **⌘U** to run both test targets. No package installation or development team is needed for a simulator.

To run the model, storage, and drawing tests with Swift 6 and Swift Testing on macOS, run `cd ios && swift test --disable-xctest` from the repository root. The package uses the same Core files as the app. Open the Xcode project for UIKit.

## Demo walkthrough

1. Tap **+**, enter “Water the basil” and tap **Save**. Tap the title to rename the task. **Cancel** discards the draft.
2. Tap the empty circle. The task moves to **Completed** and a basil sprout appears. Tap **Garden** to see the first of 18 stages and the six planting slots.
3. Return to **Tasks** and relaunch the app. The task is still completed. Tap the checkmark to reopen it and the sprout disappears.
4. Each third completion matures a plant. The nineteenth starts bed two and reveals the bed navigation buttons.

## Back up or move a workspace

1. In **Tasks**, open the folder button labeled **Workspace backups**. Choose **Export Backup** and save the JSON file in Files. Choose **On My iPhone** for a local copy. Backups contain task titles in plain text. Keep the file somewhere private.
2. On the destination iPhone, export its current workspace first if you want to keep it. Choose **Workspace backups → Restore Backup** and select the file.
3. Check the active and completed counts, garden bed and growth in the preview. **Cancel** leaves the workspace alone. **Replace Workspace** replaces all current tasks and their garden. There is no merge or undo. If a save finishes after the preview, open the backup again to review it against the latest workspace.

The [iPhone document](Plotmark/Core/WorkspaceBackup.swift) has `format` set to `plotmark-ios`, `version` set to `1` and a `workspace` containing the ordered task array. It preserves UUIDs, normalized titles and open or completed status. Completion dates use Foundation’s default fractional seconds since 2001-01-01 UTC. Plotmark derives the garden from those tasks. The web app’s `plotmark` exports have a separate format. The private Application Support file keeps its existing version 1 schema.

Import and export both allow up to 5 MiB (5,242,880 bytes), enough for thousands of tasks while bounding the JSON read on iPhone. Plotmark reads a single coordinated snapshot, checks the limit while reading, then validates task IDs and titles before preview. Confirmation uses that snapshot even if the selected file changes. All processing takes place on the device. A Files provider may sync documents according to its own settings.

## iPhone 18 Pro simulator

The UI tests captured these screens on iOS 27.3 with synthetic tasks. The editor uses dark mode and an accessibility text size.

| Completed task | Garden | Edit task |
| --- | --- | --- |
| ![Completed task and first sprout](docs/tasks.png) | ![One completed task and a basil sprout](docs/garden.png) | ![Editing a task in dark mode](docs/editor-dark.png) |

The Core Graphics drawing test also renders both ends of the first bed’s progression on macOS.

| First task in light mode | Full bed in dark mode |
| --- | --- |
| ![Basil sprout by the lake](docs/sprout.png) | ![Six mature plants at night](docs/full-bed.png) |

## Why progress is derived

[Workspace](Plotmark/Core/Workspace.swift) stores an ID, title and completion state per task. Setting an existing state again does nothing. [Garden](Plotmark/Core/Garden.swift) counts completed tasks, so a retry or title edit cannot award extra growth. Reopening any task subtracts one stage from the newest growth.

The app follows [web title validation](../src/tasks.ts) and [garden rules](../src/garden.ts), including the 240 UTF-16 unit limit after trimming, variety rotation, and three stages per plant. Active tasks keep creation order. Completed tasks show the latest completion first. Scheduling, deletion and the 3D forest stay on the web. The web’s separate ledger preserves anonymous contributions after deletion. This companion has no deletion flow.

[TaskStore](Plotmark/Core/TaskStore.swift) serializes writes through a Swift actor. It atomically replaces a versioned JSON file in Application Support before publishing a new snapshot. This keeps the small, single-scene workspace easy to test. Each edit rewrites the file, a trade-off against indexed updates in Core Data. An unreadable file blocks editing and offers a retry. A failed save keeps the previous snapshot and the editor draft.

See [verification](docs/Verification.md) for commands, test results and coverage limits.

## Résumé bullets

- Built an offline iPhone task manager in Swift with UIKit, Auto Layout and a diffable table view, linking task completion and reopening to a custom Core Graphics garden.
- Implemented actor-serialized JSON persistence and verified task edits, concurrent completions, failure recovery and garden progression with 16 Swift Testing tests in Debug and Release on macOS.
