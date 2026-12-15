# Companion verification

## Ran locally

The checkout was clean on `main` at `d48009e`. Work stayed on `codex/ios-companion` under `ios/`. Commands below use zsh from `ios/` unless noted.

| Command | Result |
| --- | --- |
| `swift --version` | Apple Swift 6.4.4, arm64 macOS 27.3 |
| `xcode-select -p` | `/Library/Developer/CommandLineTools` |
| `xcodebuild -version` | Failed because the selected tools require full Xcode |
| `xcrun simctl list devices available` | Failed because simctl is absent |
| `xcrun --show-sdk-path --sdk iphonesimulator` | Simulator SDK unavailable |
| `xcodebuild -project Plotmark.xcodeproj -scheme Plotmark -destination 'generic/platform=iOS Simulator' build` | Stopped before compilation because full Xcode is absent |
| `swiftc -swift-version 5 -typecheck -target arm64-apple-ios16.0-simulator Plotmark/*.swift Plotmark/{Core,Screens,Views}/*.swift` | No simulator standard library |
| `swiftc -swift-version 5 -warnings-as-errors -typecheck Plotmark/Core/*.swift` | Passed on macOS in the app’s Swift language mode |
| `swiftc -frontend -parse Plotmark/*.swift Plotmark/{Core,Screens,Views}/*.swift` | App syntax passed |
| `swiftc -frontend -parse PlotmarkUITests/*.swift` | UI test syntax passed |
| `xcrun swift-format lint --strict --recursive --configuration '{"indentation":{"spaces":4},"lineLength":110}' Plotmark PlotmarkTests PlotmarkUITests Package.swift` | Passed |
| `plutil -lint Plotmark.xcodeproj/project.pbxproj Plotmark/Info.plist` | Both passed |
| `xmllint --noout Plotmark.xcodeproj/xcshareddata/xcschemes/Plotmark.xcscheme` | Passed |
| `sips -g pixelWidth -g pixelHeight -g hasAlpha Plotmark/Assets.xcassets/AppIcon.appiconset/Plotmark.png` | 1024 × 1024, opaque |
| `PLOTMARK_ART_DIR="$PWD/docs" swift test --disable-xctest` | Debug passed 11/11. Inspected both exported PNGs |
| `swift test --disable-xctest -c release` | Release passed the same 11/11 |
| `git diff --cached --check` and `git diff --cached --stat` from repository root | Clean whitespace and iOS-only changes |

SwiftPM emitted linker search-path warnings for absent Command Line Tools developer framework and library directories. Both executables linked and ran. Five workspace tests cover validation, editing, ordering, repeat requests and progression. Five store tests use temporary files to exercise relaunches, the bed boundary, concurrent saves, malformed or future data and write failure. One drawing test compares successive renders from 0 through 19 completions and checks the dark palette. The project files and scheme reference all 10 app sources, the asset catalog, three unit test sources and one UI test source.

No web or shared configuration changed. Web checks were outside this pass.

## Pending on a Mac with Xcode

Use the scheme in the README or run the following with an available iPhone simulator UUID.

```sh
cd ios
xcrun simctl list devices available
xcodebuild -project Plotmark.xcodeproj -scheme Plotmark \
  -destination "platform=iOS Simulator,id=$SIMULATOR_UDID" test
```

- Compile and launch UIKit. Run the 11 Swift Testing tests on iOS and the two XCTest UI flows. The Debug app uses a unique temporary store for each UI test. The first checks creation, completion, Garden, reopening and relaunch. The second checks cancelling an edit with large text and dark appearance.
- Review the screenshot attachments in Xcode’s test report. Also inspect the list, editor, Garden and keyboard in portrait and landscape with large accessibility text. Check VoiceOver navigation through the completion and edit actions, plant stages and bed controls. Enable Reduce Motion and verify immediate garden changes.
- No simulator, physical iPhone or assistive technology checks have run. Source parsing cannot validate UIKit APIs, constraints or the accessibility hierarchy.
