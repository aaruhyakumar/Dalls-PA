package com.dalls.app;

import android.content.Intent;
import android.os.Bundle;
import android.webkit.WebView;
import com.getcapacitor.BridgeActivity;
import org.json.JSONObject;

public class MainActivity extends BridgeActivity {
    @Override
    protected void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);
        handleIncomingIntent(getIntent());
    }

    @Override
    protected void onNewIntent(Intent intent) {
        super.onNewIntent(intent);
        setIntent(intent);
        handleIncomingIntent(intent);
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
