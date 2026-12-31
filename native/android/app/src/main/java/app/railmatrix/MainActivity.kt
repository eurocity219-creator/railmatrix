package app.railmatrix

import android.Manifest
import android.annotation.SuppressLint
import android.content.Intent
import android.net.Uri
import android.os.Build
import android.os.Bundle
import android.webkit.JavascriptInterface
import android.webkit.WebResourceRequest
import android.webkit.WebView
import android.webkit.WebViewClient
import androidx.activity.ComponentActivity
import androidx.activity.OnBackPressedCallback
import androidx.activity.result.contract.ActivityResultContracts
import androidx.core.content.ContextCompat

/** Hülle um die Web-App. Die laufende Anzeige und das Widget kommen vom System. */
class MainActivity : ComponentActivity() {
    private lateinit var web: WebView
    private val ask = registerForActivityResult(ActivityResultContracts.RequestPermission()) { if (it) startLive() }

    @SuppressLint("SetJavaScriptEnabled")
    override fun onCreate(state: Bundle?) {
        super.onCreate(state)
        web = WebView(this).apply {
            settings.javaScriptEnabled = true
            settings.domStorageEnabled = true
            webViewClient = object : WebViewClient() {
                // Fremde Seiten gehören in den Browser. So sieht auch nur die eigene Seite die Brücke.
                override fun shouldOverrideUrlLoading(view: WebView, request: WebResourceRequest): Boolean {
                    if (request.url.host == Uri.parse(BASE).host) return false
                    startActivity(Intent(Intent.ACTION_VIEW, request.url))
                    return true
                }
            }
            addJavascriptInterface(Bridge(), "RailMatrixNative")
        }
        setContentView(web)
        onBackPressedDispatcher.addCallback(this, object : OnBackPressedCallback(true) {
            override fun handleOnBackPressed() { if (web.canGoBack()) web.goBack() else finish() }
        })
        open(intent)
    }
    override fun onNewIntent(intent: Intent) { super.onNewIntent(intent); open(intent) }
    private fun open(intent: Intent) = web.loadUrl(if (intent.data?.host == "live") "$BASE/#/live" else BASE)

    private fun startLive() = ContextCompat.startForegroundService(this, Intent(this, LiveTripService::class.java))

    inner class Bridge {
        @JavascriptInterface fun start(id: String, ab: String, an: String) = runOnUiThread {
            Trips.set(this@MainActivity, Trip(id, ab, an))
            if (Build.VERSION.SDK_INT >= 33) ask.launch(Manifest.permission.POST_NOTIFICATIONS) else startLive()
        }
        @JavascriptInterface fun stop() = runOnUiThread {
            Trips.set(this@MainActivity, null)
            stopService(Intent(this@MainActivity, LiveTripService::class.java))
        }
    }
}
