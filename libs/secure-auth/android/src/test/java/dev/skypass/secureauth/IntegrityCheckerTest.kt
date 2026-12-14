package dev.skypass.secureauth

import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertTrue
import org.junit.Test

class IntegrityCheckerTest {
    private fun probe(
        tags: String? = "release-keys",
        fingerprint: String? = "google/oriole/oriole:14/AP1A:user/release-keys",
        files: Set<String> = emptySet(),
        libraries: List<String> = emptyList(),
        debugger: Boolean = false,
        hardware: String? = "oriole",
    ) = DeviceProbe(
        buildTags = tags,
        fingerprint = fingerprint,
        model = "Pixel 6",
        hardware = hardware,
        product = "oriole",
        fileExists = { it in files },
        loadedLibraries = { libraries },
        debuggerAttached = debugger,
    )

    @Test
    fun cleanDeviceReportsNothing() {
        assertEquals(IntegrityResult(emptyList(), false), IntegrityChecker.evaluate(probe()))
    }

    @Test
    fun suBinaryMeansRooted() {
        val result = IntegrityChecker.evaluate(probe(files = setOf("/system/xbin/su")))
        assertEquals(listOf("root-binary"), result.signals)
        assertTrue(result.compromised)
    }

    @Test
    fun testKeysBuildIsCompromised() {
        val result = IntegrityChecker.evaluate(probe(tags = "test-keys"))
        assertEquals(listOf("test-keys"), result.signals)
        assertTrue(result.compromised)
    }

    @Test
    fun injectedFridaLibraryIsFlagged() {
        val result = IntegrityChecker.evaluate(probe(libraries = listOf("/data/local/tmp/Frida-agent.so")))
        assertEquals(listOf("instrumentation"), result.signals)
        assertTrue(result.compromised)
    }

    @Test
    fun emulatorIsReportedButNotCompromised() {
        val result = IntegrityChecker.evaluate(probe(fingerprint = "generic/sdk_gphone64:14", hardware = "ranchu"))
        assertEquals(listOf("emulator"), result.signals)
        assertFalse(result.compromised)
    }

    @Test
    fun debuggerAloneIsNotCompromised() {
        val result = IntegrityChecker.evaluate(probe(debugger = true))
        assertEquals(listOf("debugger"), result.signals)
        assertFalse(result.compromised)
    }
}
