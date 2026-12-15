# Companion verification

Xcode 27.3 (27C47) and Swift 6.4.4 on macOS 27.3. The iPhone 18 Pro simulator ran iOS 27.3 (24C64). The app targets iOS 16 or later. The two test bundles target iOS 17 or later to match Xcode’s test frameworks.

| Check | Result |
| --- | --- |
| SwiftPM on macOS, Debug and Release | 11/11 passed in each configuration |
| Simulator build, install and launch | Passed. Confirmed the empty Tasks screen |
| Swift Testing on iOS | 11/11 passed |
| XCTest UI automation on iOS | 2/2 passed |
| Swift formatting, plist and scheme syntax | Passed |

The core suite covers title validation, editing, completion order, duplicate and concurrent requests, reopening across bed boundaries, persistence, invalid files, failed writes and drawing changes. The same tests run on both platforms.

- `testTaskGardenRoundTrip` creates a task, completes it, checks the first growth stage in Garden, reopens it, checks the count returns to zero and verifies the active task after relaunch.
- `testCancelEditPreservesOriginalWithLargeText` uses dark mode and accessibility text, edits a title, cancels and verifies the original title before opening Garden.

Reviewed the portrait screenshots of Tasks, the editor and Garden in both flows. Physical devices, landscape layout, VoiceOver, Reduce Motion and earlier OS releases were outside this run.

The first simulator boot reported a data migration failure at the five-minute mark. Plotmark then installed and launched successfully. The app was built, launched and tested again after aligning the test deployment targets. Xcode skipped App Intents metadata generation because the app does not use that framework.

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
"${xc[@]}" -jobs 2 build
xcrun simctl install "$SIM" DerivedData/Build/Products/Debug-iphonesimulator/Plotmark.app
SIMCTL_CHILD_PLOTMARK_TEST_ID="$(uuidgen)" xcrun simctl launch --terminate-running-process "$SIM" com.plotmark.Plotmark
xcrun simctl io "$SIM" screenshot .build/verify/manual.png
N=4
"${xc[@]}" -jobs 2 -resultBundlePath ".build/verify/Run$N.xcresult" test
xcrun xcresulttool get test-results summary --path ".build/verify/Run$N.xcresult"
xcrun xcresulttool export attachments --path ".build/verify/Run$N.xcresult" --output-path ".build/verify/attachments$N"
```

Debug launches with a valid `PLOTMARK_TEST_ID` use a separate temporary directory. The UI tests generate a fresh UUID per test and reuse it for the relaunch check. Screenshots are in the Xcode test report. Derived data, fixture stores, and test bundles stay local.
