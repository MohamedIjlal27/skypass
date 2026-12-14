import Foundation
import LocalAuthentication

public struct BiometryStatus: Equatable {
    public let type: String
    public let enrolled: Bool
    public let hardwareBacked: Bool
}

public enum Biometry {
    public static func status() -> BiometryStatus {
        let context = LAContext()
        var error: NSError?
        let canEvaluate = context.canEvaluatePolicy(.deviceOwnerAuthenticationWithBiometrics, error: &error)
        // biometryType is only populated after canEvaluatePolicy has run.
        var type = "none"
        switch context.biometryType {
        case .touchID: type = "touchId"
        case .faceID: type = "faceId"
        default:
            if #available(iOS 17.0, macOS 14.0, *), context.biometryType == .opticID { type = "iris" }
        }
        #if targetEnvironment(simulator)
        let hardware = false
        #else
        let hardware = true
        #endif
        return BiometryStatus(type: type, enrolled: canEvaluate, hardwareBacked: hardware && type != "none")
    }
}
