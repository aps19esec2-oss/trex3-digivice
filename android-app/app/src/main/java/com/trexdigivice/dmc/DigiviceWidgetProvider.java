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
import android.os.Build;
import android.os.VibrationEffect;
import android.os.Vibrator;
import android.widget.RemoteViews;
import org.json.JSONObject;
import java.io.InputStream;

/**
 * Interactive 4x2 Android Home Screen Widget:
 * Composites the real dynamic DMC background + crisp nearest-neighbor HD pixel-art
 * Digimon sprite + floating poop/sick/zzz/alert/heart badges onto a sharp Bitmap,
 * and supports instant 1-tap Meat, Protein, Clean, Heal, and Lights controls.
 */
public class DigiviceWidgetProvider extends AppWidgetProvider {
    public static final String ACTION_WIDGET_CMD = "com.trexdigivice.dmc.WIDGET_ACTION";
    public static final String ACTION_WIDGET_REFRESH = "com.trexdigivice.dmc.WIDGET_REFRESH";
    public static final String EXTRA_CMD = "cmd";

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
            if (cmd != null && !cmd.isEmpty()) {
                DigiviceStateStore.execWidgetAction(context, cmd);
                vibeLight(context);
                refreshAll(context);
                scheduleDelayedRefresh(context, 4200L);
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

    private static void scheduleDelayedRefresh(Context context, long delayMs) {
        try {
            AlarmManager am = (AlarmManager) context.getSystemService(Context.ALARM_SERVICE);
            if (am == null) return;
            Intent intent = new Intent(context, DigiviceWidgetProvider.class);
            intent.setAction(ACTION_WIDGET_REFRESH);
            PendingIntent pi = PendingIntent.getBroadcast(
                    context, 9001, intent,
                    PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);
            am.set(AlarmManager.RTC, System.currentTimeMillis() + delayMs, pi);
        } catch (Exception ignored) {}
    }

    private static void vibeLight(Context ctx) {
        try {
            Vibrator v = (Vibrator) ctx.getSystemService(Context.VIBRATOR_SERVICE);
            if (v == null || !v.hasVibrator()) return;
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
                v.vibrate(VibrationEffect.createOneShot(25, VibrationEffect.DEFAULT_AMPLITUDE));
            } else {
                v.vibrate(25);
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

    private static Bitmap renderStageBitmap(Context ctx, JSONObject state, long nowMs) {
        final int W = 356;
        final int H = 196;
        Bitmap out = Bitmap.createBitmap(W, H, Bitmap.Config.ARGB_8888);
        Canvas canvas = new Canvas(out);
        Paint crisp = new Paint();
        crisp.setFilterBitmap(false);
        crisp.setAntiAlias(false);

        JSONObject pet = state.optJSONObject("active");
        JSONObject settings = state.optJSONObject("settings");
        String bgId = settings != null ? settings.optString("selectedBg", "grasslands") : "grasslands";
        String bgAsset = DigiviceStateStore.resolveBgFile(bgId, nowMs);
        Bitmap bg = loadAsset(ctx, bgAsset);
        if (bg != null) {
            canvas.drawBitmap(bg, null, new Rect(0, 0, W, H), crisp);
            bg.recycle();
        } else {
            canvas.drawColor(Color.rgb(10, 18, 36));
        }

        boolean isDead = pet != null && pet.optBoolean("isDead", false);
        boolean isFrozen = pet != null && pet.optBoolean("isFrozen", false);
        boolean isSleeping = pet != null && pet.optBoolean("isSleeping", false);
        boolean lightsOff = pet != null && pet.optBoolean("lightsOff", false);
        boolean isInjured = pet != null && pet.optBoolean("isInjured", false);
        int poopCount = pet != null ? pet.optInt("poopCount", 0) : 0;
        String speciesId = pet != null ? pet.optString("speciesId", "egg_v1") : "egg_v1";
        DigiviceStateStore.SpMeta sp = DigiviceStateStore.getMeta(speciesId);
        boolean happy = !isDead && !isFrozen && DigiviceStateStore.isHappyBurstActive(ctx, nowMs);

        // Sleep / lights-off dim or Cold Mode frost tint
        if (isSleeping || lightsOff) {
            canvas.drawColor(Color.argb(150, 5, 9, 20));
        } else if (isFrozen) {
            canvas.drawColor(Color.argb(115, 30, 58, 138));
        }

        // Draw Digimon sprite crisp nearest-neighbor
        String spriteAsset;
        if (isDead) {
            spriteAsset = "icons/sick.png";
        } else if (sp.stage == 0) {
            spriteAsset = "sprites/" + speciesId + "_0.png";
        } else if (happy) {
            spriteAsset = "sprites/" + speciesId + "_hap.png";
        } else if (isSleeping) {
            spriteAsset = "sprites/" + speciesId + "_slp.png";
        } else {
            spriteAsset = "sprites/" + speciesId + "_0.png";
        }

        Bitmap petBmp = loadAsset(ctx, spriteAsset);
        if (petBmp != null) {
            int sz = 144;
            int px = (W - sz) / 2;
            int py = happy ? 16 : 30;
            canvas.drawBitmap(petBmp, null, new Rect(px, py, px + sz, py + sz), crisp);
            petBmp.recycle();
        }

        // Floating heart badge on happy feedback
        if (happy) {
            Bitmap hBmp = loadAsset(ctx, "icons/heart_on.png");
            if (hBmp != null) {
                canvas.drawBitmap(hBmp, null, new Rect(244, 18, 282, 56), crisp);
                hBmp.recycle();
            }
        }

        // State corner icons
        if (isFrozen) {
            Bitmap fBmp = loadAsset(ctx, "icons/freeze.png");
            if (fBmp != null) {
                canvas.drawBitmap(fBmp, null, new Rect(16, 16, 58, 58), crisp);
                fBmp.recycle();
            }
        } else if (isInjured) {
            Bitmap sBmp = loadAsset(ctx, "icons/sick.png");
            if (sBmp != null) {
                canvas.drawBitmap(sBmp, null, new Rect(16, 16, 58, 58), crisp);
                sBmp.recycle();
            }
        } else if (isSleeping) {
            Bitmap zBmp = loadAsset(ctx, "icons/zzz.png");
            if (zBmp != null) {
                canvas.drawBitmap(zBmp, null, new Rect(16, 16, 58, 58), crisp);
                zBmp.recycle();
            }
        }

        // Alert badge (top right)
        String alertMsg = DigiviceStateStore.getAlertSummary(state);
        if (!isDead && !isFrozen && !alertMsg.isEmpty() && !isSleeping) {
            Bitmap aBmp = loadAsset(ctx, "icons/alert.png");
            if (aBmp != null) {
                canvas.drawBitmap(aBmp, null, new Rect(W - 58, 16, W - 16, 58), crisp);
                aBmp.recycle();
            }
        }

        // Poop badge (bottom right)
        if (!isDead && poopCount > 0) {
            Bitmap pBmp = loadAsset(ctx, "icons/poop.png");
            if (pBmp != null) {
                canvas.drawBitmap(pBmp, null, new Rect(W - 58, H - 56, W - 16, H - 14), crisp);
                pBmp.recycle();
            }
        }

        return out;
    }

    private static PendingIntent cmdPendingIntent(Context ctx, String cmd, int reqCode) {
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

        JSONObject pet = state.optJSONObject("active");
        String speciesId = pet != null ? pet.optString("speciesId", "egg_v1") : "egg_v1";
        DigiviceStateStore.SpMeta sp = DigiviceStateStore.getMeta(speciesId);
        int ver = pet != null ? pet.optInt("version", 1) : 1;
        int hunger = pet != null ? pet.optInt("hunger", 0) : 0;
        int strength = pet != null ? pet.optInt("strength", 0) : 0;
        int dp = pet != null ? pet.optInt("dp", 0) : 0;
        int mistakes = pet != null ? pet.optInt("careMistakes", 0) : 0;
        boolean lightsOff = pet != null && pet.optBoolean("lightsOff", false);
        boolean isDead = pet != null && pet.optBoolean("isDead", false);

        RemoteViews rv = new RemoteViews(ctx.getPackageName(), R.layout.widget_digivice);
        rv.setImageViewBitmap(R.id.widget_stage, renderStageBitmap(ctx, state, nowMs));

        if (isDead) {
            rv.setTextViewText(R.id.widget_title, "V" + ver + " ✝ 數位生命已壽終");
        } else {
            rv.setTextViewText(R.id.widget_title, "V" + ver + " " + sp.nameZh + " · " + DigiviceStateStore.stageLabel(sp.stage));
        }

        String statsLine = sp.maxDp > 0
                ? ("飽 " + hunger + "/4 · 筋 " + strength + "/4 · DP " + dp + "/" + sp.maxDp + " · 誤" + mistakes)
                : ("數碼蛋／幼年 · 飽 " + hunger + "/4 · 筋 " + strength + "/4");
        rv.setTextViewText(R.id.widget_stats, statsLine);

        String fb = DigiviceStateStore.getActiveWidgetFeedback(ctx, nowMs);
        String alert = DigiviceStateStore.getAlertSummary(state);
        String statusLine = !fb.isEmpty() ? fb : (!alert.isEmpty() ? alert : "輕觸怪獸開啟完整 App");
        rv.setTextViewText(R.id.widget_status, statusLine);

        rv.setTextViewText(R.id.btn_lights, lightsOff ? "☀️開" : "💡燈");

        // Tap stage / info header to launch full Android App
        Intent launch = new Intent(ctx, MainActivity.class);
        launch.setFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_CLEAR_TOP);
        PendingIntent launchPi = PendingIntent.getActivity(
                ctx, 100, launch, PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);
        rv.setOnClickPendingIntent(R.id.widget_top_row, launchPi);

        // 5 instant control buttons directly on home screen
        rv.setOnClickPendingIntent(R.id.btn_meat, cmdPendingIntent(ctx, "meat", 101));
        rv.setOnClickPendingIntent(R.id.btn_protein, cmdPendingIntent(ctx, "protein", 102));
        rv.setOnClickPendingIntent(R.id.btn_clean, cmdPendingIntent(ctx, "clean", 103));
        rv.setOnClickPendingIntent(R.id.btn_heal, cmdPendingIntent(ctx, "heal", 104));
        rv.setOnClickPendingIntent(R.id.btn_lights, cmdPendingIntent(ctx, "lights", 105));

        mgr.updateAppWidget(widgetId, rv);
    }
}
