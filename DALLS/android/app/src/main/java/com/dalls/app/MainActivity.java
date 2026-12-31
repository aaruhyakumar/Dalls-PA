package com.dalls.app;

import android.content.Intent;
import android.media.AudioAttributes;
import android.os.Bundle;
import android.speech.tts.TextToSpeech;
import android.speech.tts.UtteranceProgressListener;
import android.webkit.JavascriptInterface;
import android.webkit.WebView;
import com.getcapacitor.BridgeActivity;
import java.util.Locale;
import java.util.UUID;
import org.json.JSONObject;

public class MainActivity extends BridgeActivity implements TextToSpeech.OnInitListener {
    private TextToSpeech tts;
    private boolean ttsReady = false;

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);
        initNativeTts();
        attachTtsBridge();
        handleIncomingIntent(getIntent());
    }

    @Override
    protected void onNewIntent(Intent intent) {
        super.onNewIntent(intent);
        setIntent(intent);
        handleIncomingIntent(intent);
    }

    @Override
    public void onDestroy() {
        if (tts != null) {
            tts.stop();
            tts.shutdown();
            tts = null;
            ttsReady = false;
        }
        super.onDestroy();
    }

    private void initNativeTts() {
        tts = new TextToSpeech(this, this);
        tts.setAudioAttributes(
            new AudioAttributes.Builder()
                .setUsage(AudioAttributes.USAGE_MEDIA)
                .setContentType(AudioAttributes.CONTENT_TYPE_SPEECH)
                .build()
        );
        tts.setOnUtteranceProgressListener(new UtteranceProgressListener() {
            @Override
            public void onStart(String utteranceId) {}

            @Override
            public void onDone(String utteranceId) {
                emitTtsDone(utteranceId);
            }

            @Override
            public void onError(String utteranceId) {
                emitTtsDone(utteranceId);
            }
        });
    }

    @Override
    public void onInit(int status) {
        if (status == TextToSpeech.SUCCESS && tts != null) {
            tts.setLanguage(new Locale("en", "IN"));
            tts.setSpeechRate(1.02f);
            ttsReady = true;
        }
    }

    private void emitTtsDone(String utteranceId) {
        if (getBridge() == null) return;
        WebView webView = getBridge().getWebView();
        if (webView == null) return;
        String quoted = JSONObject.quote(utteranceId == null ? "" : utteranceId);
        webView.post(() ->
            webView.evaluateJavascript(
                "window.dispatchEvent(new CustomEvent('dalls:tts-done', { detail: { id: " + quoted + " } }));",
                null
            )
        );
    }

    private void attachTtsBridge() {
        if (getBridge() == null) return;
        WebView webView = getBridge().getWebView();
        if (webView == null) return;
        webView.addJavascriptInterface(new DallsTtsBridge(), "DallsTTS");
    }

    public class DallsTtsBridge {
        @JavascriptInterface
        public boolean isReady() {
            return ttsReady && tts != null;
        }

        @JavascriptInterface
        public String speak(String text, String langTag) {
            if (tts == null || !ttsReady || text == null || text.trim().isEmpty()) {
                return "";
            }
            String utteranceId = UUID.randomUUID().toString();
            runOnUiThread(() -> {
                try {
                    if (langTag != null && !langTag.trim().isEmpty()) {
                        String[] parts = langTag.split("[-_]");
                        Locale loc = parts.length >= 2
                            ? new Locale(parts[0], parts[1])
                            : new Locale(parts[0]);
                        int res = tts.setLanguage(loc);
                        if (res == TextToSpeech.LANG_MISSING_DATA || res == TextToSpeech.LANG_NOT_SUPPORTED) {
                            tts.setLanguage(new Locale("en", "IN"));
                        }
                    } else {
                        tts.setLanguage(new Locale("en", "IN"));
                    }
                    tts.speak(text.trim(), TextToSpeech.QUEUE_FLUSH, null, utteranceId);
                } catch (Exception ex) {
                    emitTtsDone(utteranceId);
                }
            });
            return utteranceId;
        }

        @JavascriptInterface
        public void stop() {
            runOnUiThread(() -> {
                if (tts != null) {
                    tts.stop();
                }
            });
        }
    }

    private void handleIncomingIntent(Intent intent) {
        if (intent == null || getBridge() == null) return;
        WebView webView = getBridge().getWebView();
        if (webView == null) return;

        String action = intent.getAction();
        String type = intent.getType();
        String route = intent.getStringExtra("dalls_route");

        if (Intent.ACTION_SEND.equals(action) && type != null && type.startsWith("text/plain")) {
            String sharedText = intent.getStringExtra(Intent.EXTRA_TEXT);
            if (sharedText != null && !sharedText.trim().isEmpty()) {
                String quoted = JSONObject.quote(sharedText.trim());
                String js = "localStorage.setItem('dalls_shared_text', " + quoted + ");"
                    + "window.dispatchEvent(new CustomEvent('dalls:share', { detail: { text: " + quoted + " } }));";
                webView.postDelayed(() -> webView.evaluateJavascript(js, null), 600);
            }
        } else if (route != null && !route.trim().isEmpty()) {
            String quotedRoute = JSONObject.quote(route.trim());
            String js = "window.location.hash = '#' + " + quotedRoute + ";";
            webView.postDelayed(() -> webView.evaluateJavascript(js, null), 600);
        }
    }
}
