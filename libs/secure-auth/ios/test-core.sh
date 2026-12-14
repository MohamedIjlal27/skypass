#!/usr/bin/env bash
# Runs the XCTest suite for SecureAuthCore on the host. The package manifest at the plugin root also
# declares the Capacitor-dependent target, which only builds for iOS, so the core is tested in isolation.
set -euo pipefail

here="$(cd "$(dirname "$0")" && pwd)"
work="$(mktemp -d)"
trap 'rm -rf "$work"' EXIT

mkdir -p "$work/Sources" "$work/Tests"
cp -R "$here/Sources/SecureAuthCore" "$work/Sources/"
cp -R "$here/Tests/SecureAuthCoreTests" "$work/Tests/"
cat > "$work/Package.swift" <<'MANIFEST'
// swift-tools-version:5.9
import PackageDescription

let package = Package(
    name: "SecureAuthCoreHost",
    platforms: [.macOS(.v12)],
    targets: [
        .target(name: "SecureAuthCore"),
        .testTarget(name: "SecureAuthCoreTests", dependencies: ["SecureAuthCore"]),
    ]
)
MANIFEST

cd "$work" && swift test
