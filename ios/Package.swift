// swift-tools-version: 6.0
import PackageDescription

// Exercise the app's model, disk store and drawing without an iOS SDK.
let package = Package(
    name: "Plotmark",
    platforms: [.macOS(.v14), .iOS(.v16)],
    targets: [
        .target(name: "Plotmark", path: "Plotmark/Core"),
        .testTarget(name: "PlotmarkTests", dependencies: ["Plotmark"], path: "PlotmarkTests"),
    ]
)
