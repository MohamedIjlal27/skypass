import Foundation
#if canImport(Darwin)
import Darwin
import MachO
#endif

/// Everything the checker needs from the host, injected so the rules can be tested without a jailbroken phone.
public struct IntegrityProbe {
    public var fileExists: (String) -> Bool
    public var canWrite: (String) -> Bool
    public var loadedImages: () -> [String]
    public var debuggerAttached: () -> Bool
    public var isSimulator: Bool

    public init(
        fileExists: @escaping (String) -> Bool,
        canWrite: @escaping (String) -> Bool,
        loadedImages: @escaping () -> [String],
        debuggerAttached: @escaping () -> Bool,
        isSimulator: Bool
    ) {
        self.fileExists = fileExists
        self.canWrite = canWrite
        self.loadedImages = loadedImages
        self.debuggerAttached = debuggerAttached
        self.isSimulator = isSimulator
    }
}

public struct IntegrityResult: Equatable {
    public let signals: [String]
    public let compromised: Bool
}

public enum IntegrityChecker {
    static let jailbreakPaths = [
        "/Applications/Cydia.app",
        "/Applications/Sileo.app",
        "/Library/MobileSubstrate/MobileSubstrate.dylib",
        "/usr/sbin/sshd",
        "/etc/apt",
        "/private/var/lib/apt/",
        "/var/jb",
    ]
    static let instrumentationMarkers = ["frida", "cycript", "substrate", "substitute", "libhooker"]
    static let sandboxProbePath = "/private/skypass-integrity-probe"

    public static func evaluate(_ probe: IntegrityProbe) -> IntegrityResult {
        // The simulator shares the Mac's filesystem, so path checks would flag every developer machine.
        if probe.isSimulator {
            return IntegrityResult(signals: ["emulator"], compromised: false)
        }

        var signals: [String] = []
        if jailbreakPaths.contains(where: probe.fileExists) { signals.append("jailbreak-path") }
        if probe.canWrite(sandboxProbePath) { signals.append("sandbox-escape") }
        let images = probe.loadedImages().map { $0.lowercased() }
        if images.contains(where: { image in instrumentationMarkers.contains(where: image.contains) }) {
            signals.append("instrumentation")
        }
        if probe.debuggerAttached() { signals.append("debugger") }

        let compromised = signals.contains { $0 != "debugger" }
        return IntegrityResult(signals: signals, compromised: compromised)
    }

    public static func live() -> IntegrityResult {
        #if targetEnvironment(simulator)
        let simulator = true
        #else
        let simulator = false
        #endif
        return evaluate(IntegrityProbe(
            fileExists: { FileManager.default.fileExists(atPath: $0) },
            canWrite: { path in
                do {
                    try "x".write(toFile: path, atomically: true, encoding: .utf8)
                    try? FileManager.default.removeItem(atPath: path)
                    return true
                } catch {
                    return false
                }
            },
            loadedImages: {
                (0..<_dyld_image_count()).compactMap { index in
                    _dyld_get_image_name(index).map { String(cString: $0) }
                }
            },
            debuggerAttached: {
                var info = kinfo_proc()
                var size = MemoryLayout<kinfo_proc>.stride
                var mib: [Int32] = [CTL_KERN, KERN_PROC, KERN_PROC_PID, getpid()]
                guard sysctl(&mib, UInt32(mib.count), &info, &size, nil, 0) == 0 else { return false }
                return (info.kp_proc.p_flag & P_TRACED) != 0
            },
            isSimulator: simulator
        ))
    }
}
