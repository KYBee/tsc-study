package app.dailyfour

import android.Manifest
import android.annotation.SuppressLint
import android.app.Activity
import android.appwidget.AppWidgetManager
import android.content.ActivityNotFoundException
import android.content.ComponentName
import android.content.ContentValues
import android.content.Intent
import android.content.pm.PackageManager
import android.content.res.Configuration
import android.net.Uri
import android.os.Bundle
import android.provider.MediaStore
import android.view.WindowInsets
import android.view.WindowInsetsController
import android.webkit.JavascriptInterface
import android.webkit.PermissionRequest
import android.webkit.ValueCallback
import android.webkit.WebChromeClient
import android.webkit.WebResourceRequest
import android.webkit.WebResourceResponse
import android.webkit.WebView
import android.webkit.WebViewClient
import android.widget.FrameLayout
import androidx.webkit.WebViewAssetLoader
import java.io.IOException
import org.json.JSONObject

/** Shows the study site from the files inside the app, without a network connection. */
class MainActivity : Activity() {
    private lateinit var web: WebView
    private lateinit var frame: FrameLayout
    private lateinit var speaker: Speaker
    private var files: ValueCallback<Array<Uri>>? = null
    private var microphone: PermissionRequest? = null

    @SuppressLint("SetJavaScriptEnabled")
    override fun onCreate(state: Bundle?) {
        super.onCreate(state)
        speaker = Speaker(this) { id, ok ->
            runOnUiThread {
                web.evaluateJavascript("window.__androidSpeechDone?.(${JSONObject.quote(id)}, $ok)", null)
            }
        }
        web = WebView(this)
        // A web view ignores its own padding, so a frame keeps it clear of the system bars.
        frame = FrameLayout(this).apply { addView(web) }
        colorBars()
        setContentView(frame)
        frame.setOnApplyWindowInsetsListener { view, insets ->
            val bars = insets.getInsets(WindowInsets.Type.systemBars() or WindowInsets.Type.ime())
            view.setPadding(bars.left, bars.top, bars.right, bars.bottom)
            WindowInsets.CONSUMED
        }
        web.settings.javaScriptEnabled = true
        web.settings.domStorageEnabled = true
        web.settings.mediaPlaybackRequiresUserGesture = false
        web.settings.allowFileAccess = false
        web.webViewClient = Pages()
        web.webChromeClient = Dialogs()
        web.addJavascriptInterface(Bridge(), "AndroidApp")
        if (state == null || web.restoreState(state) == null) web.loadUrl(target(intent))
    }

    override fun onConfigurationChanged(config: Configuration) {
        super.onConfigurationChanged(config)
        colorBars()
    }

    /** The page follows dark mode by itself. The bars around it do not, as the page is kept open. */
    private fun colorBars() {
        frame.setBackgroundColor(getColor(R.color.background))
        val night = resources.configuration.uiMode and Configuration.UI_MODE_NIGHT_MASK ==
            Configuration.UI_MODE_NIGHT_YES
        val light = WindowInsetsController.APPEARANCE_LIGHT_STATUS_BARS or
            WindowInsetsController.APPEARANCE_LIGHT_NAVIGATION_BARS
        window.insetsController?.setSystemBarsAppearance(if (night) 0 else light, light)
    }

    override fun onNewIntent(intent: Intent) {
        super.onNewIntent(intent)
        // Opening the app from its icon keeps the page that was open.
        if (intent.data != null) web.loadUrl(target(intent))
    }

    private fun target(intent: Intent): String {
        val path = intent.data?.path?.takeIf { it.startsWith("/today") } ?: "/today"
        return ORIGIN + path
    }

    override fun onSaveInstanceState(state: Bundle) {
        super.onSaveInstanceState(state)
        web.saveState(state)
    }

    @Deprecated("Deprecated in Java")
    override fun onBackPressed() {
        @Suppress("DEPRECATION")
        if (web.canGoBack()) web.goBack() else super.onBackPressed()
    }

    override fun onStop() {
        super.onStop()
        speaker.stop()
    }

    override fun onDestroy() {
        speaker.close()
        web.destroy()
        super.onDestroy()
    }

    private inner class Pages : WebViewClient() {
        private val loader = WebViewAssetLoader.Builder()
            .addPathHandler("/") { path -> page(path) }
            .build()

        private fun page(path: String): WebResourceResponse? {
            val name = path.ifEmpty { "index.html" }
            // Addresses without a file name are screens of the site.
            val file = if (name.substringAfterLast('/').contains('.')) name else "index.html"
            return try {
                WebResourceResponse(typeOf(file), "utf-8", assets.open("web/$file"))
            } catch (_: IOException) {
                WebResourceResponse("text/plain", "utf-8", 404, "Not Found", emptyMap(), null)
            }
        }

        private fun typeOf(file: String) = when (file.substringAfterLast('.')) {
            "html" -> "text/html"
            "js" -> "text/javascript"
            "css" -> "text/css"
            "png" -> "image/png"
            "jpg", "jpeg" -> "image/jpeg"
            "svg" -> "image/svg+xml"
            "webmanifest", "json" -> "application/json"
            else -> "application/octet-stream"
        }

        override fun shouldInterceptRequest(view: WebView, request: WebResourceRequest) =
            loader.shouldInterceptRequest(request.url)

        override fun shouldOverrideUrlLoading(view: WebView, request: WebResourceRequest): Boolean {
            if (request.url.toString().startsWith("$ORIGIN/")) return false
            try {
                startActivity(Intent(Intent.ACTION_VIEW, request.url))
            } catch (_: ActivityNotFoundException) {
                // No app can open the link; the page stays as it is.
            }
            return true
        }
    }

    private inner class Dialogs : WebChromeClient() {
        override fun onShowFileChooser(
            view: WebView,
            callback: ValueCallback<Array<Uri>>,
            params: FileChooserParams,
        ): Boolean {
            files?.onReceiveValue(null)
            files = callback
            val pick = Intent(Intent.ACTION_OPEN_DOCUMENT).addCategory(Intent.CATEGORY_OPENABLE).setType("*/*")
            return try {
                @Suppress("DEPRECATION")
                startActivityForResult(pick, PICK_FILE)
                true
            } catch (_: ActivityNotFoundException) {
                files = null
                false
            }
        }

        override fun onPermissionRequest(request: PermissionRequest) {
            if (request.resources.toList() != listOf(PermissionRequest.RESOURCE_AUDIO_CAPTURE)) {
                request.deny()
            } else if (checkSelfPermission(Manifest.permission.RECORD_AUDIO) == PackageManager.PERMISSION_GRANTED) {
                request.grant(request.resources)
            } else {
                microphone = request
                requestPermissions(arrayOf(Manifest.permission.RECORD_AUDIO), ASK_MICROPHONE)
            }
        }
    }

    @Deprecated("Deprecated in Java")
    override fun onActivityResult(code: Int, result: Int, data: Intent?) {
        if (code != PICK_FILE) return
        files?.onReceiveValue(WebChromeClient.FileChooserParams.parseResult(result, data))
        files = null
    }

    override fun onRequestPermissionsResult(code: Int, names: Array<String>, results: IntArray) {
        if (code != ASK_MICROPHONE) return
        val granted = results.firstOrNull() == PackageManager.PERMISSION_GRANTED
        microphone?.let { if (granted) it.grant(it.resources) else it.deny() }
        microphone = null
    }

    /** Called by the page (see src/features/today/nativeApp.ts). Runs outside the main thread. */
    private inner class Bridge {
        private val store = Store(applicationContext)

        @JavascriptInterface
        fun takeAnswers() = store.takeAnswers()

        @JavascriptInterface
        fun ackAnswers(count: Int) = store.ackAnswers(count)

        @JavascriptInterface
        fun savePlan(plan: String) {
            store.savePlan(plan)
            DailyWidget.render(applicationContext)
        }

        @JavascriptInterface
        fun version(): String = packageManager.getPackageInfo(packageName, 0).versionName.orEmpty()

        @JavascriptInterface
        fun readRecord(key: String) = store.readRecord(key)

        @JavascriptInterface
        fun writeRecord(key: String, text: String) = store.writeRecord(key, text)

        @JavascriptInterface
        fun saveFile(name: String, text: String): Boolean = try {
            val values = ContentValues().apply {
                put(MediaStore.Downloads.DISPLAY_NAME, name)
                put(MediaStore.Downloads.MIME_TYPE, "application/octet-stream")
            }
            val uri = contentResolver.insert(MediaStore.Downloads.EXTERNAL_CONTENT_URI, values)
            contentResolver.openOutputStream(uri!!)!!.use { it.write(text.encodeToByteArray()) }
            true
        } catch (_: Exception) {
            false
        }

        @JavascriptInterface
        fun addWidget(): Boolean {
            val manager = AppWidgetManager.getInstance(applicationContext)
            return manager.isRequestPinAppWidgetSupported && manager.requestPinAppWidget(
                ComponentName(applicationContext, DailyWidget::class.java),
                null,
                null,
            )
        }

        @JavascriptInterface
        fun personalQuestions(): String = try {
            assets.open("personal.json").bufferedReader().use { it.readText() }
        } catch (_: IOException) {
            ""
        }

        @JavascriptInterface
        fun speak(id: String, text: String, rate: Float, pitch: Float, voice: String) =
            speaker.speak(id, text, rate, pitch)

        @JavascriptInterface
        fun stopSpeaking() = speaker.stop()

        @JavascriptInterface
        fun voices() = if (speaker.available) "[\"android\"]" else "[]"
    }

    companion object {
        const val ORIGIN = "https://appassets.androidplatform.net"
        private const val PICK_FILE = 1
        private const val ASK_MICROPHONE = 2
    }
}
