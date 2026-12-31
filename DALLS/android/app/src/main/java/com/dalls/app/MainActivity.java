package com.dalls.app;

import android.content.Intent;
import android.media.AudioAttributes;
import android.os.Bundle;
import android.speech.tts.TextToSpeech;
import android.speech.tts.UtteranceProgressListener;
import android.speech.tts.Voice;
import android.webkit.JavascriptInterface;
import android.webkit.WebView;
import com.getcapacitor.BridgeActivity;
import java.util.Locale;
import java.util.Set;
import java.util.UUID;
import org.json.JSONObject;

public class MainActivity extends BridgeActivity implements TextToSpeech.OnInitListener {
    private TextToSpeech tts;
    private boolean ttsReady = false;
    private String activeLangKey = "";
    private String selectedVoiceName = "";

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
            public void onStart(String utteranceId) {
                emitTtsEvent("dalls:tts-start", utteranceId, false);
            }

            @Override
            public void onDone(String utteranceId) {
                emitTtsEvent("dalls:tts-done", utteranceId, false);
            }

            @Override
            public void onError(String utteranceId) {
                emitTtsEvent("dalls:tts-done", utteranceId, true);
            }

            @Override
            public void onStop(String utteranceId, boolean interrupted) {
                emitTtsEvent("dalls:tts-done", utteranceId, interrupted);
            }
        });
    }

    private void selectMostNaturalVoice(Locale targetLocale) {
        if (tts == null) return;
        try {
            Set<Voice> voices = tts.getVoices();
            if (voices == null || voices.isEmpty()) return;
            Voice best = null;
            int bestScore = -1;
            String wantLang = targetLocale.getLanguage();
            String wantCountry = targetLocale.getCountry();
            for (Voice v : voices) {
                if (v == null || v.getLocale() == null) continue;
                Locale vl = v.getLocale();
                if (!vl.getLanguage().equalsIgnoreCase(wantLang)) continue;
                int score = v.getQuality(); // higher = more natural (400 HIGH, 500 VERY_HIGH)
                if (wantCountry != null && !wantCountry.isEmpty() && vl.getCountry().equalsIgnoreCase(wantCountry)) {
                    score += 120;
                }
                if (v.getName() != null && v.getName().toLowerCase(Locale.ROOT).contains("neural")) {
                    score += 80;
                }
                if (v.isNetworkConnectionRequired()) {
                    // Online neural voices sound way more human; small bonus when connected
                    score += 40;
                }
                if (score > bestScore) {
                    bestScore = score;
                    best = v;
                }
            }
            if (best != null) {
                tts.setVoice(best);
                selectedVoiceName = best.getName() + " (q=" + best.getQuality() + ", net=" + best.isNetworkConnectionRequired() + ")";
            } else {
                selectedVoiceName = "default";
            }
        } catch (Exception ignored) {
            selectedVoiceName = "fallback";
        }
    }

    private void applyLocaleWithBestVoice(Locale loc) {
        if (tts == null || loc == null) return;
        String key = loc.getLanguage() + "-" + loc.getCountry();
        if (key.equalsIgnoreCase(activeLangKey)) return;
        int res = tts.setLanguage(loc);
        Locale target = (res == TextToSpeech.LANG_MISSING_DATA || res == TextToSpeech.LANG_NOT_SUPPORTED)
            ? new Locale("en", "IN")
            : loc;
        if (!target.equals(loc)) {
            tts.setLanguage(target);
        }
        selectMostNaturalVoice(target);
        activeLangKey = target.getLanguage() + "-" + target.getCountry();
    }

    @Override
    public void onInit(int status) {
        if (status == TextToSpeech.SUCCESS && tts != null) {
            activeLangKey = "";
            applyLocaleWithBestVoice(new Locale("en", "IN"));
            tts.setSpeechRate(0.98f);
            tts.setPitch(1.03f);
            ttsReady = true;
        }
    }

    private void emitTtsEvent(String eventName, String utteranceId, boolean isError) {
        if (getBridge() == null) return;
        WebView webView = getBridge().getWebView();
        if (webView == null) return;
        String quoted = JSONObject.quote(utteranceId == null ? "" : utteranceId);
        webView.post(() ->
            webView.evaluateJavascript(
                "window.dispatchEvent(new CustomEvent('" + eventName + "', { detail: { id: " + quoted + ", error: " + isError + " } }));",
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
        public boolean isSpeaking() {
            return tts != null && ttsReady && tts.isSpeaking();
        }

        @JavascriptInterface
        public String getVoiceInfo() {
            return selectedVoiceName;
        }

        @JavascriptInterface
        public void setSpeechRate(float rate) {
            runOnUiThread(() -> {
                if (tts != null) {
                    float clamped = Math.max(0.6f, Math.min(1.8f, rate));
                    tts.setSpeechRate(clamped);
                }
            });
        }

        @JavascriptInterface
        public String speak(String text, String langTag) {
            if (tts == null || !ttsReady || text == null || text.trim().isEmpty()) {
                return "";
            }
            String utteranceId = UUID.randomUUID().toString();
            runOnUiThread(() -> {
                try {
                    Locale loc = new Locale("en", "IN");
                    if (langTag != null && !langTag.trim().isEmpty()) {
                        String[] parts = langTag.split("[-_]");
                        loc = parts.length >= 2
                            ? new Locale(parts[0], parts[1])
                            : new Locale(parts[0]);
                    }
                    applyLocaleWithBestVoice(loc);
                    tts.speak(text.trim(), TextToSpeech.QUEUE_FLUSH, null, utteranceId);
                } catch (Exception ex) {
                    emitTtsEvent("dalls:tts-done", utteranceId, true);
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
