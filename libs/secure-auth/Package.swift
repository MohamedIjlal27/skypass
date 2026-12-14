// swift-tools-version:5.9
import PackageDescription

let package = Package(
    name: "SkypassSecureAuth",
    platforms: [.iOS(.v13), .macOS(.v12)],
    products: [
        .library(name: "SkypassSecureAuth", targets: ["SecureAuthPlugin"]),
    ],
    dependencies: [
        .package(url: "https://github.com/ionic-team/capacitor-swift-pm.git", from: "6.0.0"),
    ],
    targets: [
        // Keychain and integrity logic with no Capacitor dependency, so it can be unit-tested on the host.
        .target(name: "SecureAuthCore", path: "ios/Sources/SecureAuthCore"),
        .target(
            name: "SecureAuthPlugin",
            dependencies: [
                "SecureAuthCore",
                .product(name: "Capacitor", package: "capacitor-swift-pm"),
                .product(name: "Cordova", package: "capacitor-swift-pm"),
            ],
            path: "ios/Sources/SecureAuthPlugin"),
        .testTarget(name: "SecureAuthCoreTests", dependencies: ["SecureAuthCore"], path: "ios/Tests/SecureAuthCoreTests"),
    ]
)
