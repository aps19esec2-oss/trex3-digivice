package com.trexdigivice.dmc;

import android.Manifest;
import android.annotation.SuppressLint;
import android.app.Activity;
import android.appwidget.AppWidgetManager;
import android.content.ClipData;
import android.content.ClipboardManager;
import android.content.ComponentName;
import android.content.Context;
import android.content.Intent;
import android.content.pm.PackageManager;
import android.hardware.Sensor;
import android.hardware.SensorEvent;
import android.hardware.SensorEventListener;
import android.hardware.SensorManager;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.os.VibrationEffect;
import android.os.Vibrator;
import android.util.Base64;
import android.webkit.JavascriptInterface;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.widget.Toast;
import java.io.File;
import java.io.FileOutputStream;

/**
 * Full-screen mobile DMC Ver.1 & Ver.2 handheld app powered by the exact shared JS engine.
 * Shares state bi-directionally with the native Android Home Screen Widget via SharedPreferences.
 */
public class MainActivity extends Activity implements SensorEventListener {
    private WebView webView;
    private SensorManager sensorManager;
    private Sensor stepSensor;
    private volatile int lastSteps = 0;
    private volatile String pendingPvpCode = "";

    @SuppressLint({"SetJavaScriptEnabled", "AddJavascriptInterface"})
    @Override
    protected void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);

        capturePvpIntent(getIntent());

        AlertAlarmReceiver.ensureChannel(this);
        AlertAlarmReceiver.schedule(this);

        if (Build.VERSION.SDK_INT >= 33) {
            if (checkSelfPermission(Manifest.permission.POST_NOTIFICATIONS) != PackageManager.PERMISSION_GRANTED) {
                requestPermissions(new String[]{Manifest.permission.POST_NOTIFICATIONS}, 101);
            }
        }

        try {
            sensorManager = (SensorManager) getSystemService(Context.SENSOR_SERVICE);
            if (sensorManager != null) {
                stepSensor = sensorManager.getDefaultSensor(Sensor.TYPE_STEP_COUNTER);
            }
        } catch (Exception ignored) {}

        webView = new WebView(this);
        webView.setBackgroundColor(0xFF050914);
        WebSettings ws = webView.getSettings();
        ws.setJavaScriptEnabled(true);
        ws.setDomStorageEnabled(true);
        ws.setAllowFileAccess(true);
        ws.setAllowFileAccessFromFileURLs(true);
        ws.setAllowUniversalAccessFromFileURLs(true);
        ws.setMediaPlaybackRequiresUserGesture(false);

        webView.setWebViewClient(new WebViewClient());
        webView.addJavascriptInterface(new AndroidBridge(), "AndroidBridge");
        setContentView(webView);

        webView.loadUrl("file:///android_asset/web/index.html");
    }

    @Override
    protected void onNewIntent(Intent intent) {
        super.onNewIntent(intent);
        setIntent(intent);
        capturePvpIntent(intent);
        if (webView != null && pendingPvpCode != null && !pendingPvpCode.isEmpty()) {
            String code = pendingPvpCode;
            pendingPvpCode = "";
            String safe = code.replace("\\", "\\\\").replace("'", "\\'");
            webView.evaluateJavascript("if (window.onPvpCodeReceived) window.onPvpCodeReceived('" + safe + "');", null);
        }
    }

    private void capturePvpIntent(Intent intent) {
        if (intent == null || intent.getData() == null) return;
        Uri data = intent.getData();
        if ("digivice".equals(data.getScheme()) && "pvp".equals(data.getHost())) {
            String c = data.getQueryParameter("c");
            if (c == null || c.isEmpty()) c = data.getQueryParameter("code");
            if (c != null && !c.isEmpty()) {
                pendingPvpCode = c.trim();
            }
        }
    }

    @Override
    protected void onResume() {
        super.onResume();
        if (sensorManager != null && stepSensor != null) {
            try {
                sensorManager.registerListener(this, stepSensor, SensorManager.SENSOR_DELAY_NORMAL);
            } catch (Exception ignored) {}
        }
        // Pull any changes made from Home Screen Widget while app was backgrounded!
        if (webView != null) {
            webView.evaluateJavascript("if (window.onAndroidResume) window.onAndroidResume();", null);
        }
        DigiviceWidgetProvider.refreshAll(this);
    }

    @Override
    protected void onPause() {
        super.onPause();
        if (sensorManager != null) {
            try {
                sensorManager.unregisterListener(this);
            } catch (Exception ignored) {}
        }
        DigiviceWidgetProvider.refreshAll(this);
    }

    @Override
    public void onSensorChanged(SensorEvent event) {
        if (event != null && event.sensor != null && event.sensor.getType() == Sensor.TYPE_STEP_COUNTER) {
            if (event.values != null && event.values.length > 0) {
                lastSteps = Math.max(0, (int) event.values[0]);
            }
        }
    }

    @Override
    public void onAccuracyChanged(Sensor sensor, int accuracy) {}

    @Override
    public void onBackPressed() {
        if (webView != null) {
            webView.evaluateJavascript("window.__handleAndroidBack ? window.__handleAndroidBack() : false", value -> {
                if (!"true".equals(value)) {
                    runOnUiThread(MainActivity.super::onBackPressed);
                }
            });
        } else {
            super.onBackPressed();
        }
    }

    public class AndroidBridge {
        @JavascriptInterface
        public String loadState() {
            return DigiviceStateStore.loadRaw(MainActivity.this);
        }

        @JavascriptInterface
        public void saveState(String json) {
            if (json == null || json.isEmpty()) return;
            DigiviceStateStore.saveRaw(MainActivity.this, json);
            DigiviceWidgetProvider.refreshAll(MainActivity.this);
        }

        @JavascriptInterface
        public int getSteps() {
            return lastSteps;
        }

        @JavascriptInterface
        public String consumePendingPvpCode() {
            String code = pendingPvpCode;
            pendingPvpCode = "";
            return code != null ? code : "";
        }

        @JavascriptInterface
        public void copyText(String text) {
            runOnUiThread(() -> {
                try {
                    ClipboardManager cm = (ClipboardManager) getSystemService(Context.CLIPBOARD_SERVICE);
                    if (cm != null) {
                        cm.setPrimaryClip(ClipData.newPlainText("DMC_PVP", text != null ? text : ""));
                    }
                } catch (Exception ignored) {}
            });
        }

        @JavascriptInterface
        public String readClipboard() {
            try {
                ClipboardManager cm = (ClipboardManager) getSystemService(Context.CLIPBOARD_SERVICE);
                if (cm != null && cm.hasPrimaryClip() && cm.getPrimaryClip() != null && cm.getPrimaryClip().getItemCount() > 0) {
                    CharSequence cs = cm.getPrimaryClip().getItemAt(0).coerceToText(MainActivity.this);
                    return cs != null ? cs.toString() : "";
                }
            } catch (Exception ignored) {}
            return "";
        }

        @JavascriptInterface
        public void shareText(String text) {
            runOnUiThread(() -> {
                try {
                    Intent send = new Intent(Intent.ACTION_SEND);
                    send.setType("text/plain");
                    send.putExtra(Intent.EXTRA_TEXT, text != null ? text : "");
                    startActivity(Intent.createChooser(send, "分享暴龍機對戰碼"));
                } catch (Exception e) {
                    Toast.makeText(MainActivity.this, "無法開啟分享選單", Toast.LENGTH_SHORT).show();
                }
            });
        }

        @JavascriptInterface
        public void sharePngDataUrl(String dataUrl, String caption) {
            runOnUiThread(() -> {
                try {
                    if (dataUrl == null || !dataUrl.contains(",")) return;
                    String b64 = dataUrl.substring(dataUrl.indexOf(',') + 1);
                    byte[] bytes = Base64.decode(b64, Base64.DEFAULT);
                    File shareDir = new File(getCacheDir(), "pvp_share");
                    if (!shareDir.exists()) shareDir.mkdirs();
                    File out = new File(shareDir, "dmc_challenge.png");
                    try (FileOutputStream fos = new FileOutputStream(out)) {
                        fos.write(bytes);
                    }
                    Uri uri = Uri.parse("content://" + ShareFileProvider.AUTHORITY + "/dmc_challenge.png");
                    Intent send = new Intent(Intent.ACTION_SEND);
                    send.setType("image/png");
                    send.putExtra(Intent.EXTRA_STREAM, uri);
                    if (caption != null && !caption.isEmpty()) {
                        send.putExtra(Intent.EXTRA_TEXT, caption);
                    }
                    send.addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION);
                    startActivity(Intent.createChooser(send, "分享暴龍機戰書 QR 圖卡"));
                } catch (Exception e) {
                    Toast.makeText(MainActivity.this, "無法分享圖卡，請改用文字分享", Toast.LENGTH_SHORT).show();
                }
            });
        }

        @JavascriptInterface
        public void vibrate(String kind) {
            try {
                Vibrator v = (Vibrator) getSystemService(Context.VIBRATOR_SERVICE);
                if (v == null || !v.hasVibrator()) return;
                if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
                    if ("double".equals(kind) || "notify".equals(kind)) {
                        long[] timings = {0, 45, 90, 45};
                        v.vibrate(VibrationEffect.createWaveform(timings, -1));
                    } else if ("strong".equals(kind)) {
                        v.vibrate(VibrationEffect.createOneShot(65, VibrationEffect.DEFAULT_AMPLITUDE));
                    } else {
                        v.vibrate(VibrationEffect.createOneShot(28, VibrationEffect.DEFAULT_AMPLITUDE));
                    }
                } else {
                    v.vibrate("strong".equals(kind) ? 60 : 28);
                }
            } catch (Exception ignored) {}
        }

        @JavascriptInterface
        public void requestPinWidget() {
            runOnUiThread(() -> {
                try {
                    if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
                        AppWidgetManager awm = getSystemService(AppWidgetManager.class);
                        ComponentName provider = new ComponentName(MainActivity.this, DigiviceWidgetProvider.class);
                        if (awm != null && awm.isRequestPinAppWidgetSupported()) {
                            awm.requestPinAppWidget(provider, null, null);
                            return;
                        }
                    }
                    Toast.makeText(MainActivity.this, "請長按手機桌面 → 小工具 → 暴龍機 DMC", Toast.LENGTH_LONG).show();
                } catch (Exception e) {
                    Toast.makeText(MainActivity.this, "請長按手機桌面 → 小工具 → 暴龍機 DMC", Toast.LENGTH_LONG).show();
                }
            });
        }

        @JavascriptInterface
        public void showToast(String msg) {
            runOnUiThread(() -> Toast.makeText(MainActivity.this, msg, Toast.LENGTH_SHORT).show());
        }

        @JavascriptInterface
        public String getAppVersion() {
            return "v2.2.0 (Android)";
        }
    }
}
