package org.justathoughtblog.epochlex;

import android.app.Activity;
import android.content.ActivityNotFoundException;
import android.content.Intent;
import android.graphics.Color;
import android.graphics.Insets;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.speech.tts.TextToSpeech;
import android.speech.tts.UtteranceProgressListener;
import android.view.View;
import android.view.WindowInsets;
import android.webkit.JavascriptInterface;
import android.webkit.WebResourceRequest;
import android.webkit.WebResourceResponse;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.widget.FrameLayout;
import android.widget.Toast;

import java.io.ByteArrayInputStream;
import java.io.IOException;
import java.nio.charset.StandardCharsets;
import java.util.Locale;

public final class MainActivity extends Activity {
    private static final String LOCAL = "appassets.androidplatform.net";
    private static final String PUBLIC = "epochlex.justathoughtblog.org";
    private static final String HOME = "https://" + LOCAL + "/";
    private WebView web;
    private FrameLayout root;
    private TextToSpeech tts;
    private boolean speechReady;
    private String currentSpeech;

    @Override public void onCreate(Bundle state) {
        super.onCreate(state);
        root = new FrameLayout(this);
        web = new WebView(this);
        root.addView(web, new FrameLayout.LayoutParams(-1, -1));
        setContentView(root);
        if (Build.VERSION.SDK_INT >= 30) {
            getWindow().setDecorFitsSystemWindows(false);
            root.setOnApplyWindowInsetsListener((v, insets) -> {
                Insets bars = insets.getInsets(WindowInsets.Type.systemBars() | WindowInsets.Type.displayCutout());
                Insets ime = insets.getInsets(WindowInsets.Type.ime());
                v.setPadding(bars.left, bars.top, bars.right, Math.max(bars.bottom, ime.bottom));
                // The native container owns system bars, cutout and keyboard spacing.
                // Do not forward those same insets to the embedded WebView.
                return WindowInsets.CONSUMED;
            });
            root.requestApplyInsets();
        }
        applyTheme(false);
        WebSettings settings = web.getSettings();
        settings.setJavaScriptEnabled(true);
        settings.setDomStorageEnabled(true);
        settings.setAllowFileAccess(false);
        settings.setAllowContentAccess(false);
        settings.setMixedContentMode(WebSettings.MIXED_CONTENT_NEVER_ALLOW);
        settings.setSupportMultipleWindows(false);
        settings.setJavaScriptCanOpenWindowsAutomatically(false);
        // Only the bundled, trusted origin is served inside this WebView.
        web.addJavascriptInterface(new Bridge(), "EpochLexAndroid");
        web.setWebViewClient(new WebViewClient() {
            @Override public WebResourceResponse shouldInterceptRequest(WebView view, WebResourceRequest request) {
                Uri uri = request.getUrl();
                if (!isLocal(uri) || !"GET".equals(request.getMethod())) return missing();
                String path = assetPath(uri);
                if (path == null) return missing();
                try {
                    String mime = mimeType(path);
                    String charset = mime.startsWith("text/") || mime.equals("application/json") ||
                            mime.equals("application/manifest+json") || mime.equals("application/javascript") ? "UTF-8" : null;
                    return new WebResourceResponse(mime, charset, getAssets().open(path));
                } catch (IOException missing) {
                    return missing();
                }
            }

            @Override public boolean shouldOverrideUrlLoading(WebView view, WebResourceRequest request) {
                if (!request.isForMainFrame()) return true;
                return route(request.getUrl());
            }

            @Override public boolean shouldOverrideUrlLoading(WebView view, String url) {
                return route(Uri.parse(url));
            }

            @Override public void onPageFinished(WebView view, String url) {
                if (!isLocal(Uri.parse(url))) return;
                view.evaluateJavascript("(function(){const sync=()=>EpochLexAndroid.theme(document.documentElement.dataset.theme==='dark');sync();new MutationObserver(sync).observe(document.documentElement,{attributes:true,attributeFilter:['data-theme']});})()", null);
            }
        });

        tts = new TextToSpeech(this, status -> runOnUiThread(() -> {
            if (status != TextToSpeech.SUCCESS || tts == null) return;
            speechReady = tts.setLanguage(Locale.US) >= TextToSpeech.LANG_AVAILABLE;
            tts.setSpeechRate(0.85f);
            tts.setOnUtteranceProgressListener(new UtteranceProgressListener() {
                @Override public void onStart(String id) {}
                @Override public void onDone(String id) { finishSpeech(id); }
                @Override public void onError(String id) { finishSpeech(id); }
                @Override public void onStop(String id, boolean interrupted) { finishSpeech(id); }
            });
        }));
        if (state == null || web.restoreState(state) == null) web.loadUrl(HOME);
    }

    private boolean isLocal(Uri uri) {
        return "https".equals(uri.getScheme()) && LOCAL.equals(uri.getHost()) && uri.getPort() == -1;
    }

    private String assetPath(Uri uri) {
        String path = uri.getPath();
        if (path == null || !path.startsWith("/") || path.contains("\\") || path.indexOf(0) >= 0) return null;
        for (String segment : path.split("/")) if ("..".equals(segment) || ".".equals(segment)) return null;
        path = path.substring(1);
        if (path.isEmpty() || path.endsWith("/")) path += "index.html";
        else if (!path.substring(path.lastIndexOf('/') + 1).contains(".")) path += "/index.html";
        return path;
    }

    private boolean route(Uri uri) {
        String scheme = uri.getScheme();
        if (isLocal(uri)) {
            if (uri.getPath() != null && uri.getPath().endsWith(".pdf")) {
                openExternal(uri.buildUpon().authority(PUBLIC).build());
                return true;
            }
            // Normalize a directory URL so the page's relative assets resolve correctly.
            String path = uri.getPath();
            if (path != null && !path.endsWith("/") && !path.substring(path.lastIndexOf('/') + 1).contains(".")) {
                web.loadUrl(uri.buildUpon().path(path + "/").build().toString());
                return true;
            }
            return false;
        }
        if ("https".equals(scheme) && PUBLIC.equals(uri.getHost()) && uri.getPort() == -1) {
            String path = assetPath(uri);
            if (path != null && path.endsWith(".html")) {
                try (java.io.InputStream ignored = getAssets().open(path)) {
                    Uri local = uri.buildUpon().authority(LOCAL).build();
                    String localPath = local.getPath();
                    if (localPath != null && !localPath.endsWith("/") && !localPath.substring(localPath.lastIndexOf('/') + 1).contains(".")) {
                        local = local.buildUpon().path(localPath + "/").build();
                    }
                    web.loadUrl(local.toString());
                    return true;
                } catch (IOException ignored) {}
            }
        }
        if ("https".equals(scheme) || "http".equals(scheme) || "mailto".equals(scheme)) openExternal(uri);
        return true;
    }

    private void openExternal(Uri uri) {
        try { startActivity(new Intent(Intent.ACTION_VIEW, uri)); }
        catch (ActivityNotFoundException error) { Toast.makeText(this, "No app available to open this link.", Toast.LENGTH_SHORT).show(); }
    }

    private static WebResourceResponse missing() {
        return new WebResourceResponse("text/plain", "UTF-8", 404, "Not Found",
                java.util.Collections.emptyMap(), new ByteArrayInputStream("Page not available in this app edition.".getBytes(StandardCharsets.UTF_8)));
    }

    private static String mimeType(String path) {
        if (path.endsWith(".html")) return "text/html";
        if (path.endsWith(".css")) return "text/css";
        if (path.endsWith(".js")) return "application/javascript";
        if (path.endsWith(".json")) return "application/json";
        if (path.endsWith(".webmanifest")) return "application/manifest+json";
        if (path.endsWith(".png")) return "image/png";
        if (path.endsWith(".jpg") || path.endsWith(".jpeg")) return "image/jpeg";
        if (path.endsWith(".svg")) return "image/svg+xml";
        if (path.endsWith(".ico")) return "image/x-icon";
        if (path.endsWith(".pdf")) return "application/pdf";
        if (path.endsWith(".woff2")) return "font/woff2";
        return "text/plain";
    }

    private void applyTheme(boolean dark) {
        int color = Color.parseColor(dark ? "#0F1D2D" : "#F5F2EC");
        root.setBackgroundColor(color);
        web.setBackgroundColor(color);
        getWindow().setStatusBarColor(color);
        getWindow().setNavigationBarColor(color);
        int flags = dark ? 0 : View.SYSTEM_UI_FLAG_LIGHT_STATUS_BAR;
        if (!dark && Build.VERSION.SDK_INT >= 26) flags |= View.SYSTEM_UI_FLAG_LIGHT_NAVIGATION_BAR;
        getWindow().getDecorView().setSystemUiVisibility(flags);
    }

    private void finishSpeech(String id) {
        runOnUiThread(() -> {
            if (web == null || id == null || !id.matches("[0-9]+")) return;
            if (id.equals(currentSpeech)) currentSpeech = null;
            web.evaluateJavascript("document.dispatchEvent(new CustomEvent('epochlex-native-speech',{detail:'" + id + "'}))", null);
        });
    }

    private final class Bridge {
        @JavascriptInterface public void speak(String text, String id) {
            runOnUiThread(() -> {
                if (text == null || id == null || !id.matches("[0-9]+")) return;
                if (!speechReady || tts == null) {
                    Toast.makeText(MainActivity.this, "Pronunciation requires an installed Android text-to-speech voice.", Toast.LENGTH_LONG).show();
                    finishSpeech(id);
                    return;
                }
                if (currentSpeech != null) finishSpeech(currentSpeech);
                currentSpeech = id;
                if (tts.speak(text, TextToSpeech.QUEUE_FLUSH, null, id) == TextToSpeech.ERROR) finishSpeech(id);
            });
        }

        @JavascriptInterface public void share(String title, String text, String url) {
            runOnUiThread(() -> {
                Uri uri = Uri.parse(url);
                if (!"https".equals(uri.getScheme()) || !PUBLIC.equals(uri.getHost())) return;
                Intent send = new Intent(Intent.ACTION_SEND);
                send.setType("text/plain");
                send.putExtra(Intent.EXTRA_SUBJECT, title);
                send.putExtra(Intent.EXTRA_TEXT, text + "\n" + url);
                startActivity(Intent.createChooser(send, "Share EpochLex"));
            });
        }

        @JavascriptInterface public void exitApp() { runOnUiThread(() -> finish()); }

        @JavascriptInterface public void theme(boolean dark) { runOnUiThread(() -> applyTheme(dark)); }
    }

    @Override public void onBackPressed() {
        web.evaluateJavascript("(function(){if(window.EpochLexOnboarding?.handleBack())return true;const s=document.querySelector('.pwa-more-sheet');if(s&&!s.hidden){s.querySelector('.pwa-more-close')?.click();return true;}return false;})()", result -> {
            if ("true".equals(result)) return;
            if (web.canGoBack()) web.goBack(); else super.onBackPressed();
        });
    }

    @Override protected void onSaveInstanceState(Bundle state) { web.saveState(state); super.onSaveInstanceState(state); }
    @Override protected void onStop() {
        if (tts != null) tts.stop();
        if (currentSpeech != null) finishSpeech(currentSpeech);
        super.onStop();
    }
    @Override protected void onDestroy() {
        if (tts != null) { tts.stop(); tts.shutdown(); }
        if (web != null) { web.removeJavascriptInterface("EpochLexAndroid"); root.removeView(web); web.destroy(); web = null; }
        super.onDestroy();
    }
}
