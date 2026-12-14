import Foundation
import LocalAuthentication
import Security

public enum VaultError: Error, Equatable {
    case biometryUnavailable
    case userCanceled
    case lockout
    case notFound
    case failed(OSStatus)

    /// Matches `SecureAuthErrorCode` in the TypeScript definitions.
    public var code: String {
        switch self {
        case .biometryUnavailable: return "BIOMETRY_UNAVAILABLE"
        case .userCanceled: return "USER_CANCELED"
        case .lockout: return "BIOMETRY_LOCKOUT"
        case .notFound: return "NOT_FOUND"
        case .failed: return "FAILED"
        }
    }

    static func from(status: OSStatus) -> VaultError {
        switch status {
        case errSecItemNotFound: return .notFound
        case errSecUserCanceled: return .userCanceled
        case errSecAuthFailed: return .lockout
        default: return .failed(status)
        }
    }
}

/// One Keychain item guarded by the Secure Enclave. `.biometryCurrentSet` means the item is destroyed
/// when fingerprints or faces are added or removed, so a new enrolment cannot unlock an old secret.
public struct SecretVault {
    private let service: String
    private let account = "secret"

    public init(service: String = "dev.skypass.secure-auth") {
        self.service = service
    }

    public func store(_ value: Data) throws {
        var accessError: Unmanaged<CFError>?
        guard let access = SecAccessControlCreateWithFlags(
            nil,
            kSecAttrAccessibleWhenPasscodeSetThisDeviceOnly,
            .biometryCurrentSet,
            &accessError
        ) else {
            throw VaultError.biometryUnavailable
        }

        try delete()
        var query = baseQuery()
        query[kSecValueData as String] = value
        query[kSecAttrAccessControl as String] = access
        let status = SecItemAdd(query as CFDictionary, nil)
        guard status == errSecSuccess else { throw VaultError.from(status: status) }
    }

    /// Blocks while the system biometric sheet is up; call off the main thread.
    public func retrieve(reason: String) throws -> Data {
        let context = LAContext()
        context.localizedReason = reason
        var query = baseQuery()
        query[kSecReturnData as String] = true
        query[kSecMatchLimit as String] = kSecMatchLimitOne
        query[kSecUseAuthenticationContext as String] = context

        var result: CFTypeRef?
        let status = SecItemCopyMatching(query as CFDictionary, &result)
        guard status == errSecSuccess, let data = result as? Data else {
            throw VaultError.from(status: status)
        }
        return data
    }

    /// Reads attributes only, which the Keychain serves without a biometric prompt.
    public func exists() -> Bool {
        let context = LAContext()
        context.interactionNotAllowed = true
        var query = baseQuery()
        query[kSecReturnAttributes as String] = true
        query[kSecUseAuthenticationContext as String] = context
        return SecItemCopyMatching(query as CFDictionary, nil) == errSecSuccess
    }

    public func delete() throws {
        let status = SecItemDelete(baseQuery() as CFDictionary)
        guard status == errSecSuccess || status == errSecItemNotFound else {
            throw VaultError.from(status: status)
        }
    }

    private func baseQuery() -> [String: Any] {
        [
            kSecClass as String: kSecClassGenericPassword,
            kSecAttrService as String: service,
            kSecAttrAccount as String: account,
        ]
    }
}
