package dev.flowcalc

import android.content.Context
import android.media.AudioAttributes
import android.media.AudioManager
import android.media.ToneGenerator
import android.os.Build
import android.os.VibrationAttributes
import android.os.VibrationEffect
import android.os.Vibrator
import android.provider.Settings
import java.util.concurrent.Executors

/** Keep audio setup and system service calls off the keypad and WebView threads. */
class KeyFeedback(
    private val context: Context,
    private val worker: java.util.concurrent.ExecutorService = Executors.newSingleThreadExecutor()
) {
    private var player: ToneGenerator? = null
    private val audio by lazy { context.getSystemService(AudioManager::class.java) }
    private val motor by lazy { context.getSystemService(Vibrator::class.java) }
    private val attributes by lazy {
        AudioAttributes.Builder().setUsage(AudioAttributes.USAGE_ASSISTANCE_SONIFICATION)
            .setContentType(AudioAttributes.CONTENT_TYPE_SONIFICATION).build()
    }

    @Synchronized
    fun play(commit: Boolean, haptic: Boolean, sound: Boolean) {
        if (worker.isShutdown || (!haptic && !sound)) return
        worker.execute {
            if (haptic) runCatching {
                if (motor?.hasVibrator() == true) {
                    val pulse = VibrationEffect.createOneShot(if (commit) 24L else 14L, VibrationEffect.DEFAULT_AMPLITUDE)
                    if (Build.VERSION.SDK_INT >= 33) {
                        val touch = VibrationAttributes.Builder().setUsage(VibrationAttributes.USAGE_TOUCH).build()
                        motor?.vibrate(pulse, touch)
                    } else vibrateLegacy(pulse)
                }
            }
            if (sound) runCatching {
                if (audio?.ringerMode == AudioManager.RINGER_MODE_NORMAL) {
                    val tone = player ?: ToneGenerator(AudioManager.STREAM_MUSIC, 65).also { player = it }
                    tone.startTone(if (commit) ToneGenerator.TONE_PROP_ACK else ToneGenerator.TONE_PROP_BEEP,
                        if (commit) 95 else 45)
                }
            }
        }
    }

    @Suppress("DEPRECATION")
    private fun vibrateLegacy(pulse: VibrationEffect) {
        if (Settings.System.getInt(context.contentResolver, Settings.System.HAPTIC_FEEDBACK_ENABLED, 1) != 0)
            motor?.vibrate(pulse, attributes)
    }

    @Synchronized
    fun close() {
        if (worker.isShutdown) return
        worker.execute { player?.release() }
        worker.shutdown()
    }
}
