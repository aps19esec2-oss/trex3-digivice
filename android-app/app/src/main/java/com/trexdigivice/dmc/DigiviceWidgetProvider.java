package com.trexdigivice.dmc;

import android.app.AlarmManager;
import android.app.PendingIntent;
import android.appwidget.AppWidgetManager;
import android.appwidget.AppWidgetProvider;
import android.content.ComponentName;
import android.content.Context;
import android.content.Intent;
import android.graphics.Bitmap;
import android.graphics.BitmapFactory;
import android.graphics.Canvas;
import android.graphics.Color;
import android.graphics.Paint;
import android.graphics.Rect;
import android.graphics.RectF;
import android.os.Build;
import android.os.VibrationEffect;
import android.os.Vibrator;
import android.widget.RemoteViews;
import org.json.JSONObject;
import java.io.InputStream;

/**
 * Authentic Brick-Pattern Physical Digital Monster Home Screen Widget (Ver.1 Red / Ver.2 Blue-Gray):
 * Operated by the 3 vertical rubber buttons on the right side:
 *   - Button A (Top)    : Cycle menu icon (狀態/肉/蛋白/沖水/醫治/燈/冷凍/App)
 *   - Button B (Middle) : Confirm & execute selected action (or quick pet when idle)
 *   - Button C (Bottom) : Cancel back to live screen (or quick pet/refresh when idle)
 */
public class DigiviceWidgetProvider extends AppWidgetProvider {
    public static final String ACTION_WIDGET_CMD = "com.trexdigivice.dmc.WIDGET_ACTION";
    public static final String ACTION_WIDGET_REFRESH = "com.trexdigivice.dmc.WIDGET_REFRESH";
    public static final String EXTRA_CMD = "cmd";

    // Exact coordinates matching scripts/generate_widget_shell.py (760 x 440 canvas)
    private static final int W = 760;
    private static final int H = 440;
    private static final int LCD_L = 96;
    private static final int LCD_T = 82;
    private static final int LCD_R = 468;
    private static final int LCD_B = 358;
    private static final int BTN_CX = 654;
    private static final int[] BTN_CY = {96, 218, 340};

    @Override
    public void onUpdate(Context context, AppWidgetManager mgr, int[] appWidgetIds) {
        for (int id : appWidgetIds) {
            updateOne(context, mgr, id);
        }
        AlertAlarmReceiver.schedule(context);
    }

    @Override
    public void onReceive(Context context, Intent intent) {
        super.onReceive(context, intent);
        String act = intent != null ? intent.getAction() : null;
        if (ACTION_WIDGET_CMD.equals(act)) {
            String cmd = intent.getStringExtra(EXTRA_CMD);
            if ("BTN_A".equals(cmd) || "BTN_B".equals(cmd) || "BTN_C".equals(cmd)) {
                String btn = cmd.substring(4); // "A", "B", "C"
                vibeLight(context);
                String result = DigiviceStateStore.handleWidgetButton(context, btn);
                refreshAll(context);
                scheduleDelayedRefresh(context, 9001, 800L);
                long fbDelay = "A".equals(btn) ? 10200L : 4200L;
                scheduleDelayedRefresh(context, 9002, fbDelay);
                if ("OPEN_APP".equals(result)) {
                    Intent launch = new Intent(context, MainActivity.class);
                    launch.setFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_CLEAR_TOP);
                    context.startActivity(launch);
                }
            }
        } else if (ACTION_WIDGET_REFRESH.equals(act)) {
            refreshAll(context);
        }
    }

    public static void refreshAll(Context context) {
        AppWidgetManager mgr = AppWidgetManager.getInstance(context);
        int[] ids = mgr.getAppWidgetIds(new ComponentName(context, DigiviceWidgetProvider.class));
        for (int id : ids) {
            updateOne(context, mgr, id);
        }
    }

    private static void scheduleDelayedRefresh(Context context, int reqCode, long delayMs) {
        try {
            AlarmManager am = (AlarmManager) context.getSystemService(Context.ALARM_SERVICE);
            if (am == null) return;
            Intent intent = new Intent(context, DigiviceWidgetProvider.class);
            intent.setAction(ACTION_WIDGET_REFRESH);
            PendingIntent pi = PendingIntent.getBroadcast(
                    context, reqCode, intent,
                    PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);
            am.set(AlarmManager.RTC, System.currentTimeMillis() + delayMs, pi);
        } catch (Exception ignored) {}
    }

    private static void vibeLight(Context ctx) {
        try {
            Vibrator v = (Vibrator) ctx.getSystemService(Context.VIBRATOR_SERVICE);
            if (v == null || !v.hasVibrator()) return;
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
                v.vibrate(VibrationEffect.createOneShot(22, VibrationEffect.DEFAULT_AMPLITUDE));
            } else {
                v.vibrate(22);
            }
        } catch (Exception ignored) {}
    }

    private static Bitmap loadAsset(Context ctx, String assetPath) {
        try (InputStream is = ctx.getAssets().open(assetPath)) {
            BitmapFactory.Options opts = new BitmapFactory.Options();
            opts.inScaled = false;
            return BitmapFactory.decodeStream(is, null, opts);
        } catch (Exception e) {
            return null;
        }
    }

    private static Bitmap renderBrickWidget(Context ctx, JSONObject state, long nowMs) {
        Bitmap out = Bitmap.createBitmap(W, H, Bitmap.Config.ARGB_8888);
        Canvas canvas = new Canvas(out);
        Paint crisp = new Paint();
        crisp.setFilterBitmap(false);
        crisp.setAntiAlias(false);

        Paint smooth = new Paint(Paint.ANTI_ALIAS_FLAG);

        JSONObject pet = state.optJSONObject("active");
        JSONObject settings = state.optJSONObject("settings");
        int ver = pet != null ? pet.optInt("version", 1) : 1;
        boolean isDead = pet != null && pet.optBoolean("isDead", false);
        boolean isFrozen = pet != null && pet.optBoolean("isFrozen", false);
        boolean isSleeping = pet != null && pet.optBoolean("isSleeping", false);
        boolean lightsOff = pet != null && pet.optBoolean("lightsOff", false);
        boolean isInjured = pet != null && pet.optBoolean("isInjured", false);
        int poopCount = pet != null ? pet.optInt("poopCount", 0) : 0;
        String speciesId = pet != null ? pet.optString("speciesId", "egg_v1") : "egg_v1";
        DigiviceStateStore.SpMeta sp = DigiviceStateStore.getMeta(speciesId);
        boolean happy = !isDead && !isFrozen && DigiviceStateStore.isHappyBurstActive(ctx, nowMs);
        int cursor = DigiviceStateStore.getWidgetCursor(ctx);
        String pressed = DigiviceStateStore.getPressedButton(ctx, nowMs);

        // 1. Draw authentic brick handheld shell (V1 Brick Red / V2 Slate Blue-Gray)
        String shellAsset = (ver == 2) ? "widget/shell_v2.png" : "widget/shell_v1.png";
        Bitmap shell = loadAsset(ctx, shellAsset);
        if (shell != null) {
            canvas.drawBitmap(shell, null, new Rect(0, 0, W, H), smooth);
            shell.recycle();
        } else {
            canvas.drawColor(ver == 2 ? Color.rgb(92, 116, 138) : Color.rgb(152, 46, 42));
        }

        // 2. Clip & render dynamic DMC background inside recessed LCD aperture
        canvas.save();
        canvas.clipRect(LCD_L, LCD_T, LCD_R, LCD_B);

        String bgId = settings != null ? settings.optString("selectedBg", "grasslands") : "grasslands";
        Bitmap bg = loadAsset(ctx, DigiviceStateStore.resolveBgFile(bgId, nowMs));
        if (bg != null) {
            canvas.drawBitmap(bg, null, new Rect(LCD_L, LCD_T, LCD_R, LCD_B), crisp);
            bg.recycle();
        } else {
            canvas.drawColor(Color.rgb(14, 24, 42));
        }

        // Sleep / lights-off dim or Cold Mode frost tint
        if (isSleeping || lightsOff) {
            smooth.setColor(Color.argb(150, 5, 9, 20));
            canvas.drawRect(LCD_L, LCD_T, LCD_R, LCD_B, smooth);
        } else if (isFrozen) {
            smooth.setColor(Color.argb(115, 30, 58, 138));
            canvas.drawRect(LCD_L, LCD_T, LCD_R, LCD_B, smooth);
        }

        // Top & Bottom translucent retro LCD icon bands
        smooth.setColor(Color.argb(175, 8, 14, 28));
        canvas.drawRect(LCD_L, LCD_T, LCD_R, 128, smooth);
        canvas.drawRect(LCD_L, 310, LCD_R, LCD_B, smooth);

        // 8 crisp menu icons (top 0..3, bottom 4..7) with golden/cyan selection frame
        Paint hiFill = new Paint(Paint.ANTI_ALIAS_FLAG);
        hiFill.setColor(Color.argb(72, 0, 229, 255));
        Paint hiStroke = new Paint(Paint.ANTI_ALIAS_FLAG);
        hiStroke.setStyle(Paint.Style.STROKE);
        hiStroke.setStrokeWidth(3f);
        hiStroke.setColor(Color.rgb(253, 224, 71));

        for (int i = 0; i < 8; i += 1) {
            int col = i % 4;
            int ix = 122 + col * 94;
            int iy = i < 4 ? 89 : 317;
            if (cursor == i) {
                RectF box = new RectF(ix - 7, iy - 4, ix + 41, iy + 38);
                canvas.drawRoundRect(box, 7f, 7f, hiFill);
                canvas.drawRoundRect(box, 7f, 7f, hiStroke);
            }
            Bitmap ico = loadAsset(ctx, DigiviceStateStore.WIDGET_ICON_FILES[i]);
            if (ico != null) {
                canvas.drawBitmap(ico, null, new Rect(ix, iy, ix + 34, iy + 34), crisp);
                ico.recycle();
            }
        }

        // 3. Draw Digimon sprite crisp nearest-neighbor
        String sprAsset;
        if (isDead) {
            sprAsset = "icons/sick.png";
        } else if (sp.stage == 0) {
            sprAsset = "sprites/" + speciesId + "_0.png";
        } else if (happy) {
            sprAsset = "sprites/" + speciesId + "_hap.png";
        } else if (isSleeping) {
            sprAsset = "sprites/" + speciesId + "_slp.png";
        } else {
            sprAsset = "sprites/" + speciesId + "_0.png";
        }
        Bitmap petBmp = loadAsset(ctx, sprAsset);
        if (petBmp != null) {
            int sz = 140;
            int px = 212;
            int py = happy ? 132 : 142;
            canvas.drawBitmap(petBmp, null, new Rect(px, py, px + sz, py + sz), crisp);
            petBmp.recycle();
        }

        // Floating heart badge on happy feedback
        if (happy) {
            Bitmap hBmp = loadAsset(ctx, "icons/heart_on.png");
            if (hBmp != null) {
                canvas.drawBitmap(hBmp, null, new Rect(342, 138, 376, 172), crisp);
                hBmp.recycle();
            }
        }

        // Corner status icons (freeze / sick / zzz / alert / poop)
        if (isFrozen) {
            Bitmap fBmp = loadAsset(ctx, "icons/freeze.png");
            if (fBmp != null) { canvas.drawBitmap(fBmp, null, new Rect(108, 138, 146, 176), crisp); fBmp.recycle(); }
        } else if (isInjured) {
            Bitmap sBmp = loadAsset(ctx, "icons/sick.png");
            if (sBmp != null) { canvas.drawBitmap(sBmp, null, new Rect(108, 138, 146, 176), crisp); sBmp.recycle(); }
        } else if (isSleeping) {
            Bitmap zBmp = loadAsset(ctx, "icons/zzz.png");
            if (zBmp != null) { canvas.drawBitmap(zBmp, null, new Rect(108, 138, 146, 176), crisp); zBmp.recycle(); }
        }

        String alertMsg = DigiviceStateStore.getAlertSummary(state);
        if (!isDead && !isFrozen && !alertMsg.isEmpty() && !isSleeping) {
            Bitmap aBmp = loadAsset(ctx, "icons/alert.png");
            if (aBmp != null) { canvas.drawBitmap(aBmp, null, new Rect(418, 138, 456, 176), crisp); aBmp.recycle(); }
        }
        if (!isDead && poopCount > 0) {
            Bitmap pBmp = loadAsset(ctx, "icons/poop.png");
            if (pBmp != null) { canvas.drawBitmap(pBmp, null, new Rect(418, 240, 456, 278), crisp); pBmp.recycle(); }
        }

        // 4. Compact status / menu prompt pill directly along LCD bottom grass line
        String fb = DigiviceStateStore.getActiveWidgetFeedback(ctx, nowMs);
        String line;
        if (!fb.isEmpty()) {
            line = fb;
        } else if (!alertMsg.isEmpty()) {
            line = alertMsg;
        } else if (isDead) {
            line = "✝ 已壽終 · 輕觸重生";
        } else {
            int h = pet != null ? pet.optInt("hunger", 0) : 0;
            int s = pet != null ? pet.optInt("strength", 0) : 0;
            int dp = pet != null ? pet.optInt("dp", 0) : 0;
            line = sp.nameZh + " · 飽" + h + " 筋" + s + (sp.maxDp > 0 ? " DP" + dp : "");
        }

        smooth.setColor(Color.argb(200, 5, 9, 20));
        canvas.drawRoundRect(new RectF(108, 280, 456, 307), 8f, 8f, smooth);
        Paint txtPaint = new Paint(Paint.ANTI_ALIAS_FLAG);
        txtPaint.setColor(cursor >= 0 ? Color.rgb(253, 224, 71) : Color.rgb(241, 245, 249));
        txtPaint.setTextSize(17.5f);
        txtPaint.setTextAlign(Paint.Align.CENTER);
        txtPaint.setFakeBoldText(true);
        canvas.drawText(line, (LCD_L + LCD_R) / 2f, 299.5f, txtPaint);

        canvas.restore();

        // 5. Subtle tactile labels / pressed ring on the 3 physical rubber buttons (A, B, C)
        String[] bNames = {"A", "B", "C"};
        Paint btnLbl = new Paint(Paint.ANTI_ALIAS_FLAG);
        btnLbl.setColor(Color.argb(115, 255, 245, 230));
        btnLbl.setTextSize(20f);
        btnLbl.setTextAlign(Paint.Align.CENTER);
        btnLbl.setFakeBoldText(true);
        Paint pressRing = new Paint(Paint.ANTI_ALIAS_FLAG);
        pressRing.setStyle(Paint.Style.STROKE);
        pressRing.setStrokeWidth(5f);
        pressRing.setColor(Color.argb(220, 253, 224, 71));

        for (int i = 0; i < 3; i += 1) {
            if (bNames[i].equals(pressed)) {
                canvas.drawCircle(BTN_CX, BTN_CY[i], 38f, pressRing);
            }
            canvas.drawText(bNames[i], BTN_CX, BTN_CY[i] + 7f, btnLbl);
        }

        return out;
    }

    private static PendingIntent btnPendingIntent(Context ctx, String cmd, int reqCode) {
        Intent intent = new Intent(ctx, DigiviceWidgetProvider.class);
        intent.setAction(ACTION_WIDGET_CMD);
        intent.putExtra(EXTRA_CMD, cmd);
        return PendingIntent.getBroadcast(
                ctx, reqCode, intent,
                PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);
    }

    private static void updateOne(Context ctx, AppWidgetManager mgr, int widgetId) {
        long nowMs = System.currentTimeMillis();
        JSONObject state = DigiviceStateStore.loadOrCreate(ctx);
        DigiviceStateStore.lightTick(state, nowMs);
        DigiviceStateStore.saveRaw(ctx, state.toString());

        RemoteViews rv = new RemoteViews(ctx.getPackageName(), R.layout.widget_digivice);
        rv.setImageViewBitmap(R.id.widget_shell_img, renderBrickWidget(ctx, state, nowMs));

        // Tap LCD screen -> launch full Android App
        Intent launch = new Intent(ctx, MainActivity.class);
        launch.setFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_CLEAR_TOP);
        PendingIntent launchPi = PendingIntent.getActivity(
                ctx, 100, launch, PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);
        rv.setOnClickPendingIntent(R.id.hit_lcd, launchPi);

        // Authentic 3 physical rubber buttons: A (Cycle), B (Confirm), C (Cancel / Quick Pet)
        rv.setOnClickPendingIntent(R.id.btn_a, btnPendingIntent(ctx, "BTN_A", 201));
        rv.setOnClickPendingIntent(R.id.btn_b, btnPendingIntent(ctx, "BTN_B", 202));
        rv.setOnClickPendingIntent(R.id.btn_c, btnPendingIntent(ctx, "BTN_C", 203));

        mgr.updateAppWidget(widgetId, rv);
    }
}
