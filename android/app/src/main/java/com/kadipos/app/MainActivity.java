package com.kadipos.app;

import android.graphics.Color;
import android.os.Bundle;
import android.webkit.WebSettings;
import android.webkit.WebView;
import com.getcapacitor.BridgeActivity;

public class MainActivity extends BridgeActivity {
    @Override
    public void onCreate(Bundle savedInstanceState) {
        registerPlugin(AdhanAlarmPlugin.class);
        super.onCreate(savedInstanceState);
        hardenWebViewSurface();
    }

    @Override
    public void onResume() {
        super.onResume();
        hardenWebViewSurface();
    }

    private void hardenWebViewSurface() {
        getWindow().getDecorView().setBackgroundColor(Color.WHITE);
        if (this.bridge == null) return;
        WebView webView = this.bridge.getWebView();
        if (webView == null) return;
        webView.setBackgroundColor(Color.WHITE);
        WebSettings ws = webView.getSettings();
        if (ws != null) {
            ws.setDomStorageEnabled(true);
            ws.setDatabaseEnabled(true);
            ws.setAllowFileAccess(true);
            ws.setAllowContentAccess(true);
        }
        webView.onResume();
        webView.resumeTimers();
        webView.invalidate();
        webView.requestLayout();
    }
}
