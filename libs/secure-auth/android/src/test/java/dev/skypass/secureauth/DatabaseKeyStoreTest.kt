package dev.skypass.secureauth

import org.junit.Assert.assertEquals
import org.junit.Assert.assertNotEquals
import org.junit.Test
import java.security.SecureRandom
import javax.crypto.Cipher
import javax.crypto.KeyGenerator
import javax.crypto.spec.GCMParameterSpec

private fun store(wrapper: KeyWrapper, storage: Storage) = DatabaseKeyStore(
    wrapper,
    storage,
    encode = { java.util.Base64.getEncoder().encodeToString(it) },
    decode = { java.util.Base64.getDecoder().decode(it) },
)

class DatabaseKeyStoreTest {
    private class MapStorage : Storage {
        val values = mutableMapOf<String, String>()
        override fun get(name: String) = values[name]
        override fun put(name: String, value: String) { values[name] = value }
    }

    /** JVM stand-in for the Keystore: same AES-GCM contract, software key. */
    private class SoftwareWrapper : KeyWrapper {
        private val key = KeyGenerator.getInstance("AES").apply { init(256) }.generateKey()
        override fun seal(plain: ByteArray): Pair<ByteArray, ByteArray> {
            val iv = ByteArray(12).also { SecureRandom().nextBytes(it) }
            val cipher = Cipher.getInstance("AES/GCM/NoPadding").apply { init(Cipher.ENCRYPT_MODE, key, GCMParameterSpec(128, iv)) }
            return iv to cipher.doFinal(plain)
        }
        override fun open(iv: ByteArray, sealed: ByteArray): ByteArray =
            Cipher.getInstance("AES/GCM/NoPadding").apply { init(Cipher.DECRYPT_MODE, key, GCMParameterSpec(128, iv)) }.doFinal(sealed)
    }

    @Test
    fun createsOnceAndALaterInstanceReadsTheSameKey() {
        val wrapper = SoftwareWrapper()
        val storage = MapStorage()
        val first = store(wrapper, storage).getOrCreate()
        assertEquals(first, store(wrapper, storage).getOrCreate())
    }

    @Test
    fun neverPersistsTheRawKey() {
        val storage = MapStorage()
        val raw = store(SoftwareWrapper(), storage).getOrCreate()
        assertEquals(false, storage.values.values.contains(raw))
    }

    @Test
    fun differentInstallsGetDifferentKeys() {
        val a = store(SoftwareWrapper(), MapStorage()).getOrCreate()
        val b = store(SoftwareWrapper(), MapStorage()).getOrCreate()
        assertNotEquals(a, b)
    }
}
