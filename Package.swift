// swift-tools-version: 5.9
import PackageDescription

let package = Package(
    name: "XiaobuClear",
    defaultLocalization: "zh-Hans",
    platforms: [
        .macOS(.v13)
    ],
    products: [
        .executable(name: "XiaobuApp", targets: ["XiaobuApp"]),
        .executable(name: "xiaobu", targets: ["XiaobuCLI"])
    ],
    targets: [
        .target(
            name: "XiaobuCore",
            path: "Sources/XiaobuCore"
        ),
        .executableTarget(
            name: "XiaobuApp",
            dependencies: ["XiaobuCore"],
            path: "Sources/XiaobuApp",
            resources: [
                .copy("Resources")
            ],
            linkerSettings: [
                .linkedFramework("AppKit"),
                .linkedFramework("WebKit"),
                .linkedFramework("UserNotifications"),
                .linkedFramework("QuartzCore")
            ]
        ),
        .executableTarget(
            name: "XiaobuCLI",
            dependencies: ["XiaobuCore"],
            path: "Sources/XiaobuCLI"
        )
    ]
)
