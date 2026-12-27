package dev.flowcalc

import android.view.ViewGroup
import android.webkit.WebView
import org.junit.Assert.*
import org.junit.Test
import org.junit.runner.RunWith
import org.robolectric.Robolectric
import org.robolectric.RobolectricTestRunner
import org.robolectric.annotation.Config

@RunWith(RobolectricTestRunner::class)
@Config(sdk=[34])
class GlassTest {
    @Test fun opensBundledCalculator(){
        val controller=Robolectric.buildActivity(GlassActivity::class.java).setup()
        val activity=controller.get()
        val view=activity.findViewById<ViewGroup>(android.R.id.content).getChildAt(0) as WebView
        assertEquals("https://appassets.androidplatform.net/index.html",view.url)
        assertTrue(view.settings.domStorageEnabled)
        assertFalse(view.settings.allowFileAccess)
        val page=activity.assets.open("index.html").bufferedReader().use{it.readText()}
        assertTrue(page.contains("id=\"vertical\""))
        assertTrue(page.contains("id=\"modeList\""))
        controller.pause().stop().destroy()
    }
}
