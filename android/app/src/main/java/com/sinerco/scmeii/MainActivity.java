package com.sinerco.scmeii;

import android.app.Activity;
import android.content.ActivityNotFoundException;
import android.content.Intent;
import android.os.Bundle;
import android.speech.RecognizerIntent;
import android.webkit.CookieManager;
import android.webkit.JavascriptInterface;
import android.webkit.WebSettings;
import android.webkit.WebView;
import androidx.activity.result.ActivityResultLauncher;
import androidx.activity.result.contract.ActivityResultContracts;
import com.getcapacitor.BridgeActivity;
import java.util.ArrayList;
import org.json.JSONObject;

public class MainActivity extends BridgeActivity {
    private ActivityResultLauncher<Intent> voiceSearchLauncher;

    @Override
    public void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);

        voiceSearchLauncher = registerForActivityResult(
            new ActivityResultContracts.StartActivityForResult(),
            result -> {
                WebView webView = getBridge() != null ? getBridge().getWebView() : null;
                if (webView == null) return;

                if (result.getResultCode() == Activity.RESULT_OK && result.getData() != null) {
                    ArrayList<String> matches = result.getData().getStringArrayListExtra(RecognizerIntent.EXTRA_RESULTS);
                    String spoken = (matches != null && !matches.isEmpty() && matches.get(0) != null)
                        ? matches.get(0).trim()
                        : "";
                    String quoted = JSONObject.quote(spoken);
                    webView.post(() -> webView.evaluateJavascript(
                        "window.__onAndroidVoiceResult && window.__onAndroidVoiceResult(" + quoted + ");",
                        null
                    ));
                } else {
                    String quotedErr = JSONObject.quote("aborted");
                    webView.post(() -> webView.evaluateJavascript(
                        "window.__onAndroidVoiceError && window.__onAndroidVoiceError(" + quotedErr + ");",
                        null
                    ));
                }
            }
        );

        WebView webView = getBridge() != null ? getBridge().getWebView() : null;
        if (webView != null) {
            WebSettings settings = webView.getSettings();
            settings.setDomStorageEnabled(true);
            settings.setDatabaseEnabled(true);
            settings.setJavaScriptEnabled(true);
            settings.setJavaScriptCanOpenWindowsAutomatically(true);
            settings.setSupportMultipleWindows(true);
            settings.setMediaPlaybackRequiresUserGesture(false);

            // Prevent Google OAuth "disallowed_useragent" block in Android WebView
            String ua = settings.getUserAgentString();
            if (ua != null) {
                settings.setUserAgentString(ua.replace("; wv)", ")").replace("Version/4.0 ", ""));
            }

            CookieManager cookieManager = CookieManager.getInstance();
            cookieManager.setAcceptCookie(true);
            cookieManager.setAcceptThirdPartyCookies(webView, true);

            webView.addJavascriptInterface(new AndroidVoiceBridge(), "AndroidVoiceBridge");
        }
    }

    private class AndroidVoiceBridge {
        @JavascriptInterface
        public boolean isAvailable() {
            Intent intent = new Intent(RecognizerIntent.ACTION_RECOGNIZE_SPEECH);
            return intent.resolveActivity(getPackageManager()) != null;
        }

        @JavascriptInterface
        public void startVoiceSearch(String prompt) {
            runOnUiThread(() -> {
                Intent intent = new Intent(RecognizerIntent.ACTION_RECOGNIZE_SPEECH);
                intent.putExtra(RecognizerIntent.EXTRA_LANGUAGE_MODEL, RecognizerIntent.LANGUAGE_MODEL_FREE_FORM);
                intent.putExtra(RecognizerIntent.EXTRA_LANGUAGE, "id-ID");
                intent.putExtra(RecognizerIntent.EXTRA_LANGUAGE_PREFERENCE, "id-ID");
                intent.putExtra(
                    RecognizerIntent.EXTRA_PROMPT,
                    (prompt != null && !prompt.trim().isEmpty())
                        ? prompt.trim()
                        : "Ucapkan nama atau nomor barang..."
                );

                try {
                    voiceSearchLauncher.launch(intent);
                } catch (ActivityNotFoundException e) {
                    WebView webView = getBridge() != null ? getBridge().getWebView() : null;
                    if (webView != null) {
                        String quotedErr = JSONObject.quote("unavailable");
                        webView.evaluateJavascript(
                            "window.__onAndroidVoiceError && window.__onAndroidVoiceError(" + quotedErr + ");",
                            null
                        );
                    }
                }
            });
        }
    }
}
