import Capacitor
import Foundation
#if canImport(SecureAuthCore)
import SecureAuthCore
#endif

@objc(SecureAuthPlugin)
public class SecureAuthPlugin: CAPPlugin, CAPBridgedPlugin {
    public let identifier = "SecureAuthPlugin"
    public let jsName = "SecureAuth"
    public let pluginMethods: [CAPPluginMethod] = [
        CAPPluginMethod(name: "getCapabilities", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "storeSecret", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "retrieveSecret", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "hasSecret", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "deleteSecret", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "checkIntegrity", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "getDatabaseKey", returnType: CAPPluginReturnPromise),
    ]

    private let vault = SecretVault()
    private let databaseKey = DatabaseKeyStore()
    // Keychain calls can block on the biometric sheet, so they never run on the main thread.
    private let queue = DispatchQueue(label: "dev.skypass.secure-auth", qos: .userInitiated)

    @objc func getCapabilities(_ call: CAPPluginCall) {
        let status = Biometry.status()
        call.resolve([
            "biometry": status.type,
            "enrolled": status.enrolled,
            "hardwareBacked": status.hardwareBacked,
        ])
    }

    @objc func storeSecret(_ call: CAPPluginCall) {
        guard let value = call.getString("value"), !value.isEmpty else {
            return call.reject("value is required", "FAILED")
        }
        guard Biometry.status().enrolled else {
            return call.reject("No biometrics enrolled", VaultError.biometryUnavailable.code)
        }
        queue.async {
            self.respond(call) {
                try self.vault.store(Data(value.utf8))
                return [:]
            }
        }
    }

    @objc func retrieveSecret(_ call: CAPPluginCall) {
        let reason = call.getString("reason") ?? "Unlock SkyPass"
        queue.async {
            self.respond(call) {
                let data = try self.vault.retrieve(reason: reason)
                return ["value": String(decoding: data, as: UTF8.self)]
            }
        }
    }

    @objc func hasSecret(_ call: CAPPluginCall) {
        queue.async { call.resolve(["exists": self.vault.exists()]) }
    }

    @objc func deleteSecret(_ call: CAPPluginCall) {
        queue.async {
            self.respond(call) {
                try self.vault.delete()
                return [:]
            }
        }
    }

    @objc func checkIntegrity(_ call: CAPPluginCall) {
        let result = IntegrityChecker.live()
        call.resolve(["checked": true, "compromised": result.compromised, "signals": result.signals])
    }

    @objc func getDatabaseKey(_ call: CAPPluginCall) {
        queue.async {
            self.respond(call) { ["key": try self.databaseKey.getOrCreate()] }
        }
    }

    private func respond(_ call: CAPPluginCall, _ work: () throws -> [String: Any]) {
        do {
            call.resolve(try work())
        } catch let error as VaultError {
            call.reject("Secure storage failed (\(error.code))", error.code)
        } catch {
            call.reject(error.localizedDescription, "FAILED")
        }
    }
}
