import Foundation
import Security

/// A random 256-bit key kept in the Keychain, readable once the device has been unlocked after boot
/// and never synced or restored to another device.
public struct DatabaseKeyStore {
    private let service: String
    private let account = "database-key"

    public init(service: String = "dev.skypass.secure-auth.db") {
        self.service = service
    }

    public func getOrCreate() throws -> String {
        if let existing = try read() { return existing.base64EncodedString() }

        var bytes = [UInt8](repeating: 0, count: 32)
        guard SecRandomCopyBytes(kSecRandomDefault, bytes.count, &bytes) == errSecSuccess else {
            throw VaultError.failed(errSecAllocate)
        }
        var query = baseQuery()
        query[kSecValueData as String] = Data(bytes)
        query[kSecAttrAccessible as String] = kSecAttrAccessibleAfterFirstUnlockThisDeviceOnly
        let status = SecItemAdd(query as CFDictionary, nil)
        if status == errSecDuplicateItem, let winner = try read() {
            // Another thread created the key between our read and add; use theirs.
            return winner.base64EncodedString()
        }
        guard status == errSecSuccess else { throw VaultError.from(status: status) }
        return Data(bytes).base64EncodedString()
    }

    public func delete() throws {
        let status = SecItemDelete(baseQuery() as CFDictionary)
        guard status == errSecSuccess || status == errSecItemNotFound else {
            throw VaultError.from(status: status)
        }
    }

    private func read() throws -> Data? {
        var query = baseQuery()
        query[kSecReturnData as String] = true
        query[kSecMatchLimit as String] = kSecMatchLimitOne
        var result: CFTypeRef?
        let status = SecItemCopyMatching(query as CFDictionary, &result)
        if status == errSecItemNotFound { return nil }
        guard status == errSecSuccess, let data = result as? Data else { throw VaultError.from(status: status) }
        return data
    }

    private func baseQuery() -> [String: Any] {
        [
            kSecClass as String: kSecClassGenericPassword,
            kSecAttrService as String: service,
            kSecAttrAccount as String: account,
        ]
    }
}
