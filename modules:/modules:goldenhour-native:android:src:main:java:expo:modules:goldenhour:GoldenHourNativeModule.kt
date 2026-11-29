package expo.modules.goldenhour

import android.Manifest
import android.content.Context
import android.content.Intent
import android.content.pm.PackageManager
import android.net.Uri
import androidx.core.content.ContextCompat
import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition

class GoldenHourNativeModule : Module() {
  private val context: Context
    get() = requireNotNull(appContext.reactContext)

  private val whisperFallback by lazy { WhisperLocalFallback(context) }
  private val dispatchWorker by lazy { EmergencyDispatchWorker(context) }

  override fun definition() = ModuleDefinition {
    Name("GoldenHourNative")

    AsyncFunction("getSecureApiKey") {
      SecureVault.getWisprApiKey(context)
    }

    AsyncFunction("warmWhisperInt8Model") {
      whisperFallback.warmModel()
      true
    }

    AsyncFunction("transcribeOfflinePcm") { base64Pcm: String ->
      whisperFallback.inferBase64Chunk(base64Pcm)
    }

    AsyncFunction("triggerEmergencyCall") { emergencyNumber: String ->
      val uri = Uri.parse("tel:$emergencyNumber")
      val hasCallPerm = ContextCompat.checkSelfPermission(
        context, Manifest.permission.CALL_PHONE
      ) == PackageManager.PERMISSION_GRANTED

      return@AsyncFunction try {
        val action = if (hasCallPerm) Intent.ACTION_CALL else Intent.ACTION_DIAL
        val intent = Intent(action, uri).apply {
          addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
        }
        context.startActivity(intent)
        if (hasCallPerm) "CALL_STARTED" else "DIAL_OPENED"
      } catch (_: Exception) {
        val dialIntent = Intent(Intent.ACTION_DIAL, uri).apply {
          addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
        }
        context.startActivity(dialIntent)
        "DIAL_OPENED"
      }
    }

    AsyncFunction("enqueueEncryptedSmsAndBleRelay") { phone: String, payload: String ->
      dispatchWorker.schedulePurgeAfter24Hours()
      dispatchWorker.enqueueSmsWithRetry(phone, payload)
      dispatchWorker.broadcastBleSosPacket(payload)
      true
    }
  }
}
