# Plotmark decisions

## Task and garden records

Dexie stores tasks, a growth ledger keyed by task ID, history revisions, and presentation state in IndexedDB. A completion adds one contribution in the same transaction as the task update and history record. Reopening removes it. Deleting a completed task retains its anonymous ledger entry. Undo restores the original task against that entry, and preserves the three-item pin limit. Other tabs observe committed state via Dexie.

Recurring tasks use their scheduled date as the anchor. Completing one schedules a single future occurrence. Late completions skip missed dates. Monthly schedules clamp to the last day of shorter months and retain the original day for later months. Reopening or undoing a completion leaves the scheduled task in place. Re-completing the same occurrence updates its own contribution and keeps the schedule deduplicated. Set Repeat to Never on the upcoming occurrence to stop the series.

Backup format 1 snapshots the four tables in one read transaction. Restore validates record shape, ID uniqueness, and relationships before replacing the four tables in one write transaction. The UI reviews the count and requires an explicit replacement. A failed write rolls back. Export remains available when a malformed task prevents the workspace from opening. Optional scheduling fields remain compatible with existing database revisions without a schema migration.

## World and offline behavior

A tree’s ordinal determines its grove, location, and species. The saved count controls which objects exist and how large earned trees have grown. Close views load nearby artwork. Regional and orbital views share a map and a nested canopy sample capped at 1,250 trees. The camera blends local terrain, regional terrain, and orbit. A still renderer and field guide expose the environment when WebGL 2 is unavailable.

The service worker precaches a versioned static build after an online visit. It installs a complete set before taking control, then serves the matching shell and assets. IndexedDB and presentation preferences remain browser-origin local. Offline caching depends on browser storage policy. The app uses no backend, account, tracking, or third-party assets.

## Camera frame scheduling

Garden owns one scheduled frame. Input invalidates the camera, and the frame advances its pose, updates any active ambient animation or reveal, and paints once. Hidden tabs and the Journey dialog suspend this scheduler. Resize preserves the adaptive pixel rate. Reduced motion settles camera transitions immediately.

Orbit begins with small deterministic textures. A worker samples the same terrain at higher resolution without blocking input, and the offline shell caches the worker with the main renderer. The scene prepares local art during descent before it becomes visible.
