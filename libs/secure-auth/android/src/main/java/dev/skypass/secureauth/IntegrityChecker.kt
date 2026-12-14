package dev.skypass.secureauth

/** Host facts the checker needs, injected so the rules can be unit-tested on a plain JVM. */
data class DeviceProbe(
    val buildTags: String?,
    val fingerprint: String?,
    val model: String?,
    val hardware: String?,
    val product: String?,
    val fileExists: (String) -> Boolean,
    val loadedLibraries: () -> List<String>,
    val debuggerAttached: Boolean,
)

data class IntegrityResult(val signals: List<String>, val compromised: Boolean)

object IntegrityChecker {
    private val suBinaries = listOf(
        "/system/bin/su", "/system/xbin/su", "/sbin/su", "/system/sbin/su",
        "/vendor/bin/su", "/data/local/xbin/su", "/data/local/bin/su", "/su/bin/su",
        "/system/app/Superuser.apk", "/data/adb/magisk",
    )
    private val instrumentationMarkers = listOf("frida", "xposed", "substrate")

    fun evaluate(probe: DeviceProbe): IntegrityResult {
        val signals = mutableListOf<String>()
        if (suBinaries.any(probe.fileExists)) signals += "root-binary"
        if (probe.buildTags?.contains("test-keys") == true) signals += "test-keys"
        val libraries = probe.loadedLibraries().map { it.lowercase() }
        if (libraries.any { lib -> instrumentationMarkers.any(lib::contains) }) signals += "instrumentation"
        if (probe.debuggerAttached) signals += "debugger"
        if (isEmulator(probe)) signals += "emulator"

        // An emulator or an attached debugger is worth reporting but does not mean the OS was tampered with.
        val compromised = signals.any { it != "debugger" && it != "emulator" }
        return IntegrityResult(signals, compromised)
    }

    private fun isEmulator(probe: DeviceProbe): Boolean {
        val fingerprint = probe.fingerprint.orEmpty()
        return fingerprint.startsWith("generic") ||
            fingerprint.contains("emulator") ||
            probe.hardware in setOf("goldfish", "ranchu") ||
            probe.product.orEmpty().contains("sdk_gphone") ||
            probe.model.orEmpty().contains("Emulator")
    }
}
