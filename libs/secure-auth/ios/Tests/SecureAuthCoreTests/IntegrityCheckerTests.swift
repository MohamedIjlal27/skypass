import XCTest
@testable import SecureAuthCore

final class IntegrityCheckerTests: XCTestCase {
    private func probe(
        files: Set<String> = [],
        writable: Bool = false,
        images: [String] = [],
        debugger: Bool = false,
        simulator: Bool = false
    ) -> IntegrityProbe {
        IntegrityProbe(
            fileExists: { files.contains($0) },
            canWrite: { _ in writable },
            loadedImages: { images },
            debuggerAttached: { debugger },
            isSimulator: simulator
        )
    }

    func testCleanDeviceReportsNothing() {
        let result = IntegrityChecker.evaluate(probe(images: ["/usr/lib/libSystem.B.dylib"]))
        XCTAssertEqual(result, IntegrityResult(signals: [], compromised: false))
    }

    func testJailbreakArtifactIsCompromised() {
        let result = IntegrityChecker.evaluate(probe(files: ["/Applications/Cydia.app"]))
        XCTAssertEqual(result.signals, ["jailbreak-path"])
        XCTAssertTrue(result.compromised)
    }

    func testWritableSystemPathMeansSandboxEscape() {
        let result = IntegrityChecker.evaluate(probe(writable: true))
        XCTAssertEqual(result.signals, ["sandbox-escape"])
        XCTAssertTrue(result.compromised)
    }

    func testInjectedLibraryIsMatchedCaseInsensitively() {
        let result = IntegrityChecker.evaluate(probe(images: ["/tmp/FridaGadget.dylib"]))
        XCTAssertEqual(result.signals, ["instrumentation"])
        XCTAssertTrue(result.compromised)
    }

    func testDebuggerAloneIsReportedButNotCompromised() {
        let result = IntegrityChecker.evaluate(probe(debugger: true))
        XCTAssertEqual(result, IntegrityResult(signals: ["debugger"], compromised: false))
    }

    func testSimulatorSkipsFilesystemHeuristics() {
        let result = IntegrityChecker.evaluate(probe(files: ["/Applications/Cydia.app"], simulator: true))
        XCTAssertEqual(result, IntegrityResult(signals: ["emulator"], compromised: false))
    }

    func testVaultErrorCodesMatchTheTypeScriptContract() {
        XCTAssertEqual(VaultError.from(status: errSecItemNotFound).code, "NOT_FOUND")
        XCTAssertEqual(VaultError.from(status: errSecUserCanceled).code, "USER_CANCELED")
        XCTAssertEqual(VaultError.from(status: errSecAuthFailed).code, "BIOMETRY_LOCKOUT")
        XCTAssertEqual(VaultError.from(status: errSecParam).code, "FAILED")
    }
}
