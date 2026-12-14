package dev.skypass.secureauth

import android.content.Context
import android.os.Build
import android.security.keystore.KeyGenParameterSpec
import android.security.keystore.KeyInfo
import android.security.keystore.KeyPermanentlyInvalidatedException
import android.security.keystore.KeyProperties
import android.util.Base64
import androidx.biometric.BiometricManager
import androidx.biometric.BiometricManager.Authenticators.BIOMETRIC_STRONG
import androidx.biometric.BiometricPrompt
import androidx.core.content.ContextCompat
import androidx.fragment.app.FragmentActivity
import java.security.KeyStore
import javax.crypto.Cipher
import javax.crypto.KeyGenerator
import javax.crypto.SecretKey
import javax.crypto.SecretKeyFactory
import javax.crypto.spec.GCMParameterSpec

class VaultException(val code: String, message: String) : Exception(message)

/**
 * AES-GCM key in the Android Keystore that can only be used right after a strong biometric match.
 * The ciphertext sits in app-private preferences; without the key it is useless, and the key
 * cannot leave the secure hardware.
 */
class BiometricVault(private val context: Context) {
    private val prefs = context.getSharedPreferences(PREFS, Context.MODE_PRIVATE)

    fun capabilities(): Triple<Boolean, Boolean, Boolean> {
        val manager = BiometricManager.from(context)
        val enrolled = manager.canAuthenticate(BIOMETRIC_STRONG) == BiometricManager.BIOMETRIC_SUCCESS
        val hardware = manager.canAuthenticate(BIOMETRIC_STRONG) != BiometricManager.BIOMETRIC_ERROR_NO_HARDWARE
        return Triple(hardware, enrolled, keyIsHardwareBacked())
    }

    fun hasSecret(): Boolean = prefs.contains(KEY_CIPHERTEXT)

    fun delete() {
        prefs.edit().remove(KEY_CIPHERTEXT).remove(KEY_IV).apply()
        keyStore().deleteEntry(KEY_ALIAS)
    }

    fun store(activity: FragmentActivity, value: String, reason: String, onDone: (VaultException?) -> Unit) {
        try {
            keyStore().deleteEntry(KEY_ALIAS)
            val cipher = Cipher.getInstance(TRANSFORMATION).apply { init(Cipher.ENCRYPT_MODE, createKey()) }
            authenticate(activity, cipher, reason) { authed, error ->
                if (error != null || authed == null) return@authenticate onDone(error)
                val sealed = authed.doFinal(value.toByteArray(Charsets.UTF_8))
                prefs.edit()
                    .putString(KEY_CIPHERTEXT, Base64.encodeToString(sealed, Base64.NO_WRAP))
                    .putString(KEY_IV, Base64.encodeToString(authed.iv, Base64.NO_WRAP))
                    .apply()
                onDone(null)
            }
        } catch (e: Exception) {
            onDone(VaultException("FAILED", e.message ?: "Could not create key"))
        }
    }

    fun retrieve(activity: FragmentActivity, reason: String, onDone: (String?, VaultException?) -> Unit) {
        val sealed = prefs.getString(KEY_CIPHERTEXT, null)
        val iv = prefs.getString(KEY_IV, null)
        if (sealed == null || iv == null) return onDone(null, VaultException("NOT_FOUND", "No stored secret"))
        try {
            val key = keyStore().getKey(KEY_ALIAS, null) as? SecretKey
                ?: throw KeyPermanentlyInvalidatedException()
            val spec = GCMParameterSpec(GCM_TAG_BITS, Base64.decode(iv, Base64.NO_WRAP))
            val cipher = Cipher.getInstance(TRANSFORMATION).apply { init(Cipher.DECRYPT_MODE, key, spec) }
            authenticate(activity, cipher, reason) { authed, error ->
                if (error != null || authed == null) return@authenticate onDone(null, error)
                val plain = authed.doFinal(Base64.decode(sealed, Base64.NO_WRAP))
                onDone(String(plain, Charsets.UTF_8), null)
            }
        } catch (e: KeyPermanentlyInvalidatedException) {
            // A biometric enrolment change killed the key; the stored blob can never be opened again.
            delete()
            onDone(null, VaultException("KEY_INVALIDATED", "Biometrics changed; sign in again"))
        } catch (e: Exception) {
            onDone(null, VaultException("FAILED", e.message ?: "Could not open key"))
        }
    }

    private fun authenticate(
        activity: FragmentActivity,
        cipher: Cipher,
        reason: String,
        onResult: (Cipher?, VaultException?) -> Unit,
    ) {
        val callback = object : BiometricPrompt.AuthenticationCallback() {
            override fun onAuthenticationSucceeded(result: BiometricPrompt.AuthenticationResult) {
                onResult(result.cryptoObject?.cipher, null)
            }

            override fun onAuthenticationError(errorCode: Int, errString: CharSequence) {
                onResult(null, VaultException(mapError(errorCode), errString.toString()))
            }
        }
        val info = BiometricPrompt.PromptInfo.Builder()
            .setTitle("SkyPass")
            .setSubtitle(reason)
            .setAllowedAuthenticators(BIOMETRIC_STRONG)
            .setNegativeButtonText(activity.getString(android.R.string.cancel))
            .build()
        BiometricPrompt(activity, ContextCompat.getMainExecutor(activity), callback)
            .authenticate(info, BiometricPrompt.CryptoObject(cipher))
    }

    private fun createKey(): SecretKey {
        fun spec(strongBox: Boolean) = KeyGenParameterSpec.Builder(
            KEY_ALIAS,
            KeyProperties.PURPOSE_ENCRYPT or KeyProperties.PURPOSE_DECRYPT,
        )
            .setBlockModes(KeyProperties.BLOCK_MODE_GCM)
            .setEncryptionPaddings(KeyProperties.ENCRYPTION_PADDING_NONE)
            .setKeySize(256)
            .setUserAuthenticationRequired(true)
            .setInvalidatedByBiometricEnrollment(true)
            .apply {
                if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.R) {
                    setUserAuthenticationParameters(0, KeyProperties.AUTH_BIOMETRIC_STRONG)
                }
                if (strongBox && Build.VERSION.SDK_INT >= Build.VERSION_CODES.P) setIsStrongBoxBacked(true)
            }
            .build()

        val generator = KeyGenerator.getInstance(KeyProperties.KEY_ALGORITHM_AES, ANDROID_KEYSTORE)
        return try {
            generator.init(spec(strongBox = true))
            generator.generateKey()
        } catch (_: Exception) {
            // StrongBox is optional hardware; fall back to the TEE-backed keystore.
            generator.init(spec(strongBox = false))
            generator.generateKey()
        }
    }

    /** Known only once a key exists; false before the first secret is stored. */
    private fun keyIsHardwareBacked(): Boolean = try {
        val key = keyStore().getKey(KEY_ALIAS, null) as? SecretKey
        key != null &&
            (SecretKeyFactory.getInstance(key.algorithm, ANDROID_KEYSTORE)
                .getKeySpec(key, KeyInfo::class.java) as KeyInfo).isInsideSecureHardware
    } catch (_: Exception) {
        false
    }

    private fun keyStore(): KeyStore = KeyStore.getInstance(ANDROID_KEYSTORE).apply { load(null) }

    companion object {
        private const val ANDROID_KEYSTORE = "AndroidKeyStore"
        private const val KEY_ALIAS = "dev.skypass.secure-auth.v1"
        private const val TRANSFORMATION = "AES/GCM/NoPadding"
        private const val GCM_TAG_BITS = 128
        private const val PREFS = "skypass_secure_auth"
        private const val KEY_CIPHERTEXT = "ct"
        private const val KEY_IV = "iv"

        fun mapError(code: Int): String = when (code) {
            BiometricPrompt.ERROR_USER_CANCELED, BiometricPrompt.ERROR_NEGATIVE_BUTTON, BiometricPrompt.ERROR_CANCELED -> "USER_CANCELED"
            BiometricPrompt.ERROR_LOCKOUT, BiometricPrompt.ERROR_LOCKOUT_PERMANENT -> "BIOMETRY_LOCKOUT"
            BiometricPrompt.ERROR_NO_BIOMETRICS, BiometricPrompt.ERROR_HW_NOT_PRESENT, BiometricPrompt.ERROR_HW_UNAVAILABLE -> "BIOMETRY_UNAVAILABLE"
            else -> "FAILED"
        }
    }
}
