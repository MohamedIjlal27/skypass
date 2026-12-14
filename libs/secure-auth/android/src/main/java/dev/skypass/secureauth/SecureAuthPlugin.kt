package dev.skypass.secureauth

import android.os.Build
import android.os.Debug
import androidx.fragment.app.FragmentActivity
import com.getcapacitor.JSArray
import com.getcapacitor.JSObject
import com.getcapacitor.Plugin
import com.getcapacitor.PluginCall
import com.getcapacitor.PluginMethod
import com.getcapacitor.annotation.CapacitorPlugin
import java.io.File

@CapacitorPlugin(name = "SecureAuth")
class SecureAuthPlugin : Plugin() {
    private lateinit var vault: BiometricVault
    private lateinit var databaseKey: DatabaseKeyStore

    override fun load() {
        vault = BiometricVault(context)
        val prefs = context.getSharedPreferences("skypass_db_key", android.content.Context.MODE_PRIVATE)
        databaseKey = DatabaseKeyStore(
            KeystoreKeyWrapper(),
            object : Storage {
                override fun get(name: String) = prefs.getString(name, null)
                override fun put(name: String, value: String) = prefs.edit().putString(name, value).apply()
            },
        )
    }

    @PluginMethod
    fun getCapabilities(call: PluginCall) {
        val (hardware, enrolled, hardwareBacked) = vault.capabilities()
        call.resolve(
            JSObject()
                .put("biometry", if (hardware) "fingerprint" else "none")
                .put("enrolled", enrolled)
                .put("hardwareBacked", hardwareBacked),
        )
    }

    @PluginMethod
    fun storeSecret(call: PluginCall) {
        val value = call.getString("value")
        if (value.isNullOrEmpty()) return call.reject("value is required", "FAILED")
        val reason = call.getString("reason") ?: "Enable biometric unlock"
        onMain(call) { activity ->
            vault.store(activity, value, reason) { error ->
                if (error != null) call.reject(error.message, error.code) else call.resolve()
            }
        }
    }

    @PluginMethod
    fun retrieveSecret(call: PluginCall) {
        val reason = call.getString("reason") ?: "Unlock SkyPass"
        onMain(call) { activity ->
            vault.retrieve(activity, reason) { secret, error ->
                if (secret != null) call.resolve(JSObject().put("value", secret)) else
                    call.reject(error?.message ?: "Unknown error", error?.code ?: "FAILED")
            }
        }
    }

    @PluginMethod
    fun hasSecret(call: PluginCall) {
        call.resolve(JSObject().put("exists", vault.hasSecret()))
    }

    @PluginMethod
    fun deleteSecret(call: PluginCall) {
        vault.delete()
        call.resolve()
    }

    @PluginMethod
    fun getDatabaseKey(call: PluginCall) {
        try {
            call.resolve(JSObject().put("key", databaseKey.getOrCreate()))
        } catch (e: Exception) {
            call.reject("Could not open the database key", "FAILED")
        }
    }

    @PluginMethod
    fun checkIntegrity(call: PluginCall) {
        val result = IntegrityChecker.evaluate(
            DeviceProbe(
                buildTags = Build.TAGS,
                fingerprint = Build.FINGERPRINT,
                model = Build.MODEL,
                hardware = Build.HARDWARE,
                product = Build.PRODUCT,
                fileExists = { File(it).exists() },
                loadedLibraries = ::loadedLibraries,
                debuggerAttached = Debug.isDebuggerConnected(),
            ),
        )
        val signals = JSArray().also { array -> result.signals.forEach(array::put) }
        call.resolve(
            JSObject().put("checked", true).put("compromised", result.compromised).put("signals", signals),
        )
    }

    private fun loadedLibraries(): List<String> = try {
        File("/proc/self/maps").readLines().mapNotNull { it.substringAfterLast(' ', "").takeIf(String::isNotEmpty) }.distinct()
    } catch (_: Exception) {
        emptyList()
    }

    private fun onMain(call: PluginCall, block: (FragmentActivity) -> Unit) {
        val host = activity as? FragmentActivity ?: return call.reject("No activity", "FAILED")
        host.runOnUiThread { block(host) }
    }
}
