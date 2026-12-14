package dev.skypass.secureauth

import android.util.Base64
import java.security.SecureRandom

/** Seals and opens small blobs with a key that never leaves secure storage. */
interface KeyWrapper {
    fun seal(plain: ByteArray): Pair<ByteArray, ByteArray>
    fun open(iv: ByteArray, sealed: ByteArray): ByteArray
}

/** Simple string persistence, so the store can be tested without an Android context. */
interface Storage {
    fun get(name: String): String?
    fun put(name: String, value: String)
}

/**
 * A random 256-bit key for local database encryption. The raw key is stored only in sealed form,
 * under a hardware-backed Keystore key that needs no user authentication, so it is available at cold start.
 */
class DatabaseKeyStore(
    private val wrapper: KeyWrapper,
    private val storage: Storage,
    // android.util.Base64 is unavailable on the JVM; tests inject java.util.Base64 (API 26+, above our minSdk 22).
    private val encode: (ByteArray) -> String = { Base64.encodeToString(it, Base64.NO_WRAP) },
    private val decode: (String) -> ByteArray = { Base64.decode(it, Base64.NO_WRAP) },
) {
    @Synchronized
    fun getOrCreate(): String {
        val sealed = storage.get(SEALED)
        val iv = storage.get(IV)
        if (sealed != null && iv != null) {
            return encode(wrapper.open(decode(iv), decode(sealed)))
        }
        val key = ByteArray(KEY_BYTES).also { SecureRandom().nextBytes(it) }
        val (newIv, newSealed) = wrapper.seal(key)
        storage.put(IV, encode(newIv))
        storage.put(SEALED, encode(newSealed))
        return encode(key)
    }

    private companion object {
        const val KEY_BYTES = 32
        const val SEALED = "dbkey_sealed"
        const val IV = "dbkey_iv"
    }
}
