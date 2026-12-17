# Companion verification

The baseline was `cruxaro/main` at `d084a5ae3016045c6d96503ee439c192887e10ed`. Both runs used Xcode 27.3 (27C47) and Swift 6.4.4 on macOS 27.3. The iPhone 18 Pro simulator ran iOS 27.3 (24C64). The app targets iOS 16 or later. The test bundles target iOS 17 or later.

| Check | Baseline | With backup and restore |
| --- | --- | --- |
| SwiftPM on macOS, Debug | 11/11 | 16/16 |
| SwiftPM on macOS, Release | 11/11 | 16/16 |
| Swift Testing on iOS | 11/11 | 16/16 |
| XCTest UI automation on iOS | 2/2 | 3/3 |

The shared **Plotmark** scheme builds, installs and launches the app during the simulator tests. Swift formatting, project and plist syntax, and scheme XML checks passed. The simulator reported a data migration failure during boot, then reached the home screen and ran the suites. Xcode skipped App Intents metadata because the app does not use that framework.

## Coverage

The package and simulator share the same model, drawing and store tests. The backup tests read the original v1 store, export 21 synthetic tasks and restore them to a separate store. They compare ordered tasks, UUIDs, fractional completion timestamps and garden growth through the first stage of bed two. Changing the source file after preview has no effect on the confirmed snapshot.

Other tests cover a same-count rename after preview, repeated confirmation, cancellation, a read-only destination directory, unreadable and malformed input, web and unsupported formats, repeated IDs, invalid titles and the exact byte limit plus one. Failure checks compare the current snapshot with a fresh load from disk.

The existing UI tests cover completion, reopening, relaunch and canceling an edit with accessibility text in dark mode.

### Files walkthrough and limits

`testRestoreAcrossLaunches` uses the native system picker on an English-language iPhone simulator. It creates “Water basil” and “Sow oats,” completes “Water basil” and saves a backup in **On My iPhone**. After relaunch into a separate test workspace with “Keep me,” it selects the exported JSON file in Files. The alert shows one active task, one completed task, a basil sprout and 1 of 18 stages. The test cancels and verifies “Keep me” after relaunch. It selects the same file again, confirms **Replace Workspace**, relaunches and checks both tasks and the first garden stage.

This test leaves a small synthetic `Plotmark-*.json` file in the simulator’s local Files folder each run. It skips on physical devices or if export opens outside **On My iPhone**. For reproduction, use a simulator with the local root selected in Files and check the result bundle for skips. The test compares visible Plotmark files before and after export, so use a folder with room to show the new file. The source and destination have independent storage directories in one app installation.

XCTest paused twice for about a minute waiting for the menu animation on a restore run. The menu was visible during the wait and the run continued without intervention. The simulator screenshots show the preview and restored garden. The picker steps were automated with XCTest. No separate manual picker run, external providers, physical devices, landscape, VoiceOver audio, Reduce Motion or earlier iOS versions were tested.

## Reproduce

Run from `ios/` in zsh. Replace the placeholder with an available iPhone UUID from the device list. Choose a new result bundle path for each run.

```sh
xcode-select -p
xcodebuild -version
xcrun simctl list devices available
xcrun simctl list runtimes
export SIM="YOUR_SIMULATOR_UDID"
xcrun simctl boot "$SIM"  # only when shut down
xcrun simctl bootstatus "$SIM"

swift test --disable-xctest -c debug
swift test --disable-xctest -c release
xcrun swift-format lint --strict --recursive --configuration '{"indentation":{"spaces":4},"lineLength":110}' Plotmark PlotmarkTests PlotmarkUITests Package.swift
plutil -lint Plotmark.xcodeproj/project.pbxproj Plotmark/Info.plist
xmllint --noout Plotmark.xcodeproj/xcshareddata/xcschemes/Plotmark.xcscheme

mkdir -p .build/verify
xc=(xcodebuild -project Plotmark.xcodeproj -scheme Plotmark
    -destination "platform=iOS Simulator,id=$SIM" -derivedDataPath "$PWD/DerivedData"
    -parallel-testing-enabled NO)
N=full
"${xc[@]}" -jobs 2 -resultBundlePath ".build/verify/$N.xcresult" test
xcrun xcresulttool get test-results summary --path ".build/verify/$N.xcresult"
xcrun xcresulttool export attachments --path ".build/verify/$N.xcresult" --output-path ".build/verify/attachments$N"
```

Debug launches with a valid `PLOTMARK_TEST_ID` use a separate temporary directory. The UI tests generate fresh UUIDs and reuse the same one when checking persistence. Screenshots are in the Xcode test report. Derived data, fixture stores, and test bundles stay local.
