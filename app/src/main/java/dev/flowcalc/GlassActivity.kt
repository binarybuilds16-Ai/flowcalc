package dev.flowcalc

import android.annotation.SuppressLint
import android.content.*
import android.os.Bundle
import android.speech.RecognizerIntent
import android.view.ViewGroup
import android.webkit.*
import android.widget.Toast
import androidx.activity.ComponentActivity
import androidx.activity.OnBackPressedCallback
import androidx.activity.result.contract.ActivityResultContracts.*
import androidx.core.view.ViewCompat
import androidx.core.view.WindowInsetsCompat
import androidx.lifecycle.lifecycleScope
import java.io.ByteArrayInputStream
import kotlinx.coroutines.*
import org.json.JSONObject

private const val ORIGIN = "https://appassets.androidplatform.net"

class GlassActivity : ComponentActivity() {
    private lateinit var web: WebView
    private var pending: String? = null

    private fun message(s: String) = Toast.makeText(this, s, Toast.LENGTH_SHORT).show()

    private val export =
        registerForActivityResult(CreateDocument("text/plain")) { uri ->
            val text = pending
            pending = null
            if (uri != null && text != null)
                lifecycleScope.launch {
                    try {
                        withContext(Dispatchers.IO) {
                            checkNotNull(contentResolver.openOutputStream(uri))
                                .bufferedWriter()
                                .use { it.write(text) }
                        }
                        message("File saved")
                    } catch (_: Exception) {
                        message("Unable to save file")
                    }
                }
        }

    private val recognition =
        registerForActivityResult(StartActivityForResult()) { result ->
            val text =
                result.data?.getStringArrayListExtra(RecognizerIntent.EXTRA_RESULTS)?.firstOrNull()
            if (result.resultCode == RESULT_OK && text != null)
                web.evaluateJavascript(
                    "editNumber(null," + JSONObject.quote(text.replace(",", "")) + ")",
                    null,
                )
        }

    private val journal by lazy { Journal(applicationContext) }

    private val feedback by lazy { KeyFeedback(applicationContext) }

    inner class Device {
        @JavascriptInterface
        fun historyPut(raw: String): Boolean = runCatching { journal.put(raw) }.isSuccess

        @JavascriptInterface
        fun historyRead(key: String, page: Boolean): String =
            runCatching { journal.read(key, page) }.getOrDefault("null")

        @JavascriptInterface
        fun historyClear(): Boolean = runCatching { journal.clear() }.isSuccess


        @JavascriptInterface
        fun keyFeedback(commit: Boolean, haptic: Boolean, sound: Boolean) {
            feedback.play(commit, haptic, sound)
        }

        @JavascriptInterface
        fun classic() = runOnUiThread {
            startActivity(Intent(this@GlassActivity, MainActivity::class.java))
        }

        @JavascriptInterface
        fun copy(text: String) = runOnUiThread {
            getSystemService(android.content.ClipboardManager::class.java)
                ?.setPrimaryClip(ClipData.newPlainText("FlowCalc", text))
        }

        @JavascriptInterface
        fun speak() = runOnUiThread {
            try {
                recognition.launch(
                    Intent(RecognizerIntent.ACTION_RECOGNIZE_SPEECH)
                        .putExtra(
                            RecognizerIntent.EXTRA_LANGUAGE_MODEL,
                            RecognizerIntent.LANGUAGE_MODEL_FREE_FORM,
                        )
                        .putExtra(RecognizerIntent.EXTRA_PREFER_OFFLINE, true)
                )
            } catch (_: Exception) {
                message("Speech recognition unavailable")
            }
        }

        @JavascriptInterface
        fun exportFile(name: String, text: String) = runOnUiThread {
            if (name in listOf("FlowCalc.txt", "FlowCalc.csv", "FlowCalc-layout.txt")) {
                pending = text
                try {
                    export.launch(name)
                } catch (_: Exception) {
                    pending = null
                    message("No document picker available")
                }
            }
        }
    }

    @SuppressLint("SetJavaScriptEnabled")
    override fun onCreate(state: Bundle?) {
        super.onCreate(state)
        web = WebView(this)
        setContentView(web)
        ViewCompat.setOnApplyWindowInsetsListener(findViewById<ViewGroup>(android.R.id.content)) {
            view,
            insets ->
            val bars =
                insets.getInsets(
                    WindowInsetsCompat.Type.systemBars() or
                        WindowInsetsCompat.Type.displayCutout() or
                        WindowInsetsCompat.Type.ime()
                )
            view.setPadding(bars.left, bars.top, bars.right, bars.bottom)
            WindowInsetsCompat.CONSUMED
        }
        web.settings.apply {
            javaScriptEnabled = true
            domStorageEnabled = true
            allowFileAccess = false
            allowContentAccess = false
            mixedContentMode = WebSettings.MIXED_CONTENT_NEVER_ALLOW
        }
        web.webChromeClient = WebChromeClient()
        web.webViewClient =
            object : WebViewClient() {
                override fun shouldOverrideUrlLoading(
                    view: WebView,
                    request: WebResourceRequest,
                ): Boolean {
                    if (request.url.toString() in listOf("$ORIGIN/", "$ORIGIN/index.html"))
                        return false
                    if (
                        request.isForMainFrame &&
                            request.url.toString() in
                                listOf("https://frankfurter.dev/", "https://gold-api.com/")
                    ) {
                        runCatching { startActivity(Intent(Intent.ACTION_VIEW, request.url)) }
                    }
                    return true
                }

                override fun shouldInterceptRequest(
                    view: WebView,
                    request: WebResourceRequest,
                ): WebResourceResponse {
                    fun fail(status: Int) =
                        WebResourceResponse(
                            "application/json",
                            "UTF-8",
                            status,
                            "Unavailable",
                            emptyMap(),
                            ByteArrayInputStream("{}".toByteArray()),
                        )
                    if (
                        request.method != "GET" ||
                            request.url.scheme != "https" ||
                            request.url.authority != "appassets.androidplatform.net"
                    )
                        return fail(403)
                    val path =
                        request.url.path?.removePrefix("/").orEmpty().ifBlank { "index.html" }
                    if (path == "api/gold" || path == "v6/latest/USD") {
                        if (request.isForMainFrame) return fail(403)
                        return try {
                            val data = MarketFeeds.get(path)
                            WebResourceResponse(
                                "application/json",
                                "UTF-8",
                                200,
                                "OK",
                                mapOf("Cache-Control" to "no-store"),
                                ByteArrayInputStream(data.toByteArray()),
                            )
                        } catch (_: Exception) {
                            fail(503)
                        }
                    }
                    val type =
                        mapOf(
                            "index.html" to "text/html",
                            "style.css" to "text/css",
                            "demo.js" to "application/javascript",
                            "history.js" to "application/javascript",
                            "currency.js" to "application/javascript",
                            "silk.webp" to "image/webp",
                            "fonts/manrope.ttf" to "font/ttf",
                            "favicon.svg" to "image/svg+xml",
                        )[path] ?: return fail(404)
                    return WebResourceResponse(
                        type,
                        if (type.startsWith("text") || type.contains("javascript")) "UTF-8"
                        else null,
                        assets.open(path),
                    )
                }
            }
        web.addJavascriptInterface(Device(), "Android")
        onBackPressedDispatcher.addCallback(
            this,
            object : OnBackPressedCallback(true) {
                override fun handleOnBackPressed() {
                    web.evaluateJavascript("typeof androidBack==='function' && androidBack()") {
                        if (it != "true") finish()
                    }
                }
            },
        )
        web.loadUrl("$ORIGIN/index.html")
    }

    override fun onPause() {
        web.evaluateJavascript("if(typeof persist==='function')persist()", null)
        super.onPause()
    }

    override fun onDestroy() {
        (web.parent as? ViewGroup)?.removeView(web)
        web.destroy()
        feedback.close()
        journal.close()
        super.onDestroy()
    }
}
