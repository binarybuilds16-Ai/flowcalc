package dev.flowcalc

import android.media.AudioManager
import android.os.Vibrator
import java.util.concurrent.Executors
import java.util.concurrent.TimeUnit
import org.junit.Assert.assertEquals
import org.junit.Test
import org.junit.runner.RunWith
import org.robolectric.RobolectricTestRunner
import org.robolectric.RuntimeEnvironment
import org.robolectric.Shadows.shadowOf
import org.robolectric.annotation.Config
import org.robolectric.shadows.ShadowToneGenerator

@RunWith(RobolectricTestRunner::class)
@Config(sdk = [34])
class FeedbackTest {
    @Test fun independentSettings() {
        val app = RuntimeEnvironment.getApplication()
        val motor = shadowOf(app.getSystemService(Vibrator::class.java))
        motor.setHasVibrator(true)
        val audio = app.getSystemService(AudioManager::class.java)!!
        audio.ringerMode = AudioManager.RINGER_MODE_NORMAL
        val queue = Executors.newSingleThreadExecutor()
        val feedback = KeyFeedback(app, queue)
        fun flush() { queue.submit {}.get(5, TimeUnit.SECONDS) }
        try {
            feedback.play(false, true, false)
            flush()
            assertEquals(14L, motor.milliseconds)
            assertEquals(0, ShadowToneGenerator.getPlayedTones().size)
            feedback.play(true, false, true)
            flush()
            assertEquals(14L, motor.milliseconds)
            assertEquals(1, ShadowToneGenerator.getPlayedTones().size)
            audio.ringerMode = AudioManager.RINGER_MODE_SILENT
            feedback.play(true, true, true)
            flush()
            assertEquals(24L, motor.milliseconds)
            assertEquals(1, ShadowToneGenerator.getPlayedTones().size)
        } finally { feedback.close() }
    }
}
