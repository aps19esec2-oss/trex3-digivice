package com.trexdigivice.dmc;

import android.content.Context;
import android.content.SharedPreferences;
import org.json.JSONArray;
import org.json.JSONObject;
import java.util.Calendar;
import java.util.HashMap;
import java.util.Map;

/**
 * Single-source-of-truth SharedPreferences JSON store shared between MainActivity (WebView
 * running exact shared/{species,quests,engine}.js) and DigiviceWidgetProvider (native
 * Home Screen Widget controls without needing to boot a WebView).
 */
public final class DigiviceStateStore {
    public static final String PREFS_NAME = "digivice_prefs";
    public static final String KEY_STATE = "digivice_state_v2";
    public static final String KEY_LAST_MSG = "widget_last_msg";
    public static final String KEY_LAST_MSG_UNTIL = "widget_last_msg_until";
    public static final String KEY_HAPPY_UNTIL = "widget_happy_until";
    public static final String KEY_LAST_ALERT_NOTIF = "last_alert_notif_key";
    public static final String KEY_WIDGET_CURSOR = "widget_cursor";
    public static final String KEY_LAST_BTN = "widget_last_btn";
    public static final String KEY_LAST_BTN_UNTIL = "widget_last_btn_until";

    public static final String[] WIDGET_ICON_FILES = {
        "icons/icon_status.png",
        "icons/meat.png",
        "icons/protein.png",
        "icons/icon_clean.png",
        "icons/icon_heal.png",
        "icons/icon_light.png",
        "icons/freeze.png",
        "icons/icon_battle.png",
    };

    public static final String[] WIDGET_ICON_LABELS = {
        "狀態 · 按B開啟",
        "肉塊 · 按B餵食",
        "蛋白 · 按B餵食",
        "沖水 · 按B沖洗",
        "醫治 · 按B治療",
        "燈光 · 按B切換",
        "冷凍 · 按B切換",
        "App · 按B進入",
    };

    private static final String[] STAGE_NAMES = {"蛋", "幼I", "幼II", "成長", "成熟", "完全", "究極", "超究"};
    private static final long CALL_MS = 10L * 60L * 1000L;

    public static final class SpMeta {
        public final String nameZh;
        public final int stage;
        public final int maxDp;
        public final int minWeight;
        public final int bedHour;

        SpMeta(String nameZh, int stage, int maxDp, int minWeight, int bedHour) {
            this.nameZh = nameZh;
            this.stage = stage;
            this.maxDp = maxDp;
            this.minWeight = minWeight;
            this.bedHour = bedHour;
        }
    }

    private static final Map<String, SpMeta> SPECIES_MAP = new HashMap<>();
    static {
        SPECIES_MAP.put("egg_v1", new SpMeta("Ver.1 數碼蛋", 0, 0, 5, 24));
        SPECIES_MAP.put("egg_v2", new SpMeta("Ver.2 數碼蛋", 0, 0, 5, 24));
        SPECIES_MAP.put("botamon", new SpMeta("黑球獸", 1, 0, 5, 24));
        SPECIES_MAP.put("koromon", new SpMeta("滾球獸", 2, 0, 10, 20));
        SPECIES_MAP.put("agumon", new SpMeta("亞古獸", 3, 15, 20, 20));
        SPECIES_MAP.put("betamon", new SpMeta("比特獸", 3, 15, 20, 21));
        SPECIES_MAP.put("greymon", new SpMeta("暴龍獸", 4, 30, 30, 21));
        SPECIES_MAP.put("tyranomon", new SpMeta("巨龍獸", 4, 30, 30, 21));
        SPECIES_MAP.put("devimon", new SpMeta("惡魔獸", 4, 30, 30, 22));
        SPECIES_MAP.put("meramon", new SpMeta("火焰獸", 4, 30, 30, 21));
        SPECIES_MAP.put("airdramon", new SpMeta("飛龍獸", 4, 30, 30, 21));
        SPECIES_MAP.put("seadramon", new SpMeta("海龍獸", 4, 30, 30, 21));
        SPECIES_MAP.put("numemon", new SpMeta("鼻涕獸", 4, 25, 20, 22));
        SPECIES_MAP.put("metalgreymon_vi", new SpMeta("機械暴龍獸", 5, 40, 40, 22));
        SPECIES_MAP.put("mamemon", new SpMeta("豆豆獸", 5, 40, 20, 22));
        SPECIES_MAP.put("monzaemon", new SpMeta("熊仔獸", 5, 40, 40, 21));
        SPECIES_MAP.put("blitzgreymon", new SpMeta("電光暴龍獸", 6, 50, 45, 23));
        SPECIES_MAP.put("banchomamemon", new SpMeta("番長豆豆獸", 6, 50, 25, 23));
        SPECIES_MAP.put("shinmonzaemon", new SpMeta("真熊仔獸", 6, 50, 45, 22));
        SPECIES_MAP.put("punimon", new SpMeta("布尼獸", 1, 0, 5, 24));
        SPECIES_MAP.put("tsunomon", new SpMeta("獨角獸", 2, 0, 10, 20));
        SPECIES_MAP.put("gabumon", new SpMeta("加布獸", 3, 15, 20, 20));
        SPECIES_MAP.put("elecmon", new SpMeta("艾力獸", 3, 15, 20, 21));
        SPECIES_MAP.put("kabuterimon", new SpMeta("比多獸", 4, 30, 30, 21));
        SPECIES_MAP.put("garurumon", new SpMeta("加魯魯獸", 4, 30, 30, 21));
        SPECIES_MAP.put("angemon", new SpMeta("天使獸", 4, 30, 30, 21));
        SPECIES_MAP.put("yukidarumon", new SpMeta("雪人獸", 4, 30, 30, 21));
        SPECIES_MAP.put("birdramon", new SpMeta("巴多拉獸", 4, 30, 30, 21));
        SPECIES_MAP.put("whamon", new SpMeta("巨鯨獸", 4, 30, 30, 21));
        SPECIES_MAP.put("vegimon", new SpMeta("鼻屎獸", 4, 25, 20, 22));
        SPECIES_MAP.put("skullgreymon", new SpMeta("喪屍暴龍獸", 5, 40, 40, 22));
        SPECIES_MAP.put("metalmamemon", new SpMeta("金屬豆豆獸", 5, 40, 20, 22));
        SPECIES_MAP.put("vademon", new SpMeta("宇宙腦魔獸", 5, 40, 20, 23));
        SPECIES_MAP.put("skullmammon", new SpMeta("喪屍長毛象獸", 6, 50, 45, 23));
        SPECIES_MAP.put("cresgarurumon", new SpMeta("偃月加魯魯獸", 6, 50, 45, 23));
        SPECIES_MAP.put("ebemon", new SpMeta("外星獸", 6, 50, 35, 23));
        SPECIES_MAP.put("omegamon_alters", new SpMeta("奧米加獸 Alter-S", 7, 60, 50, 23));
    }

    public static SpMeta getMeta(String id) {
        SpMeta m = SPECIES_MAP.get(id);
        return m != null ? m : new SpMeta("亞古獸", 3, 15, 20, 20);
    }

    public static String stageLabel(int stage) {
        if (stage >= 0 && stage < STAGE_NAMES.length) return STAGE_NAMES[stage];
        return "";
    }

    public static String resolveBgFile(String bgId, long nowMs) {
        String id = (bgId == null || bgId.isEmpty()) ? "grasslands" : bgId;
        boolean timeBased = id.equals("grasslands") || id.equals("desert")
                || id.equals("box_art_v1") || id.equals("box_art_v2");
        if (timeBased) {
            Calendar cal = Calendar.getInstance();
            cal.setTimeInMillis(nowMs);
            int hr = cal.get(Calendar.HOUR_OF_DAY);
            String phase = (hr >= 6 && hr < 16) ? "day" : (hr >= 16 && hr < 19) ? "dusk" : "night";
            return "bgs/" + id + "_" + phase + ".png";
        }
        return "bgs/" + id + ".png";
    }

    public static SharedPreferences prefs(Context ctx) {
        return ctx.getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE);
    }

    public static String loadRaw(Context ctx) {
        return prefs(ctx).getString(KEY_STATE, "");
    }

    public static void saveRaw(Context ctx, String json) {
        prefs(ctx).edit().putString(KEY_STATE, json).apply();
    }

    public static JSONObject loadOrCreate(Context ctx) {
        String raw = loadRaw(ctx);
        if (raw != null && !raw.isEmpty()) {
            try {
                JSONObject obj = new JSONObject(raw);
                if (obj.has("active") && obj.getJSONObject("active").has("speciesId")) {
                    return obj;
                }
            } catch (Exception ignored) {}
        }
        return createDefaultState(System.currentTimeMillis());
    }

    public static JSONObject createDefaultState(long nowMs) {
        try {
            JSONObject active = new JSONObject();
            active.put("version", 1);
            active.put("speciesId", "egg_v1");
            active.put("stage", 0);
            active.put("bornAtMs", nowMs);
            active.put("stageStartMs", nowMs);
            active.put("stageElapsedMs", 0);
            active.put("ageDays", 0);
            active.put("hunger", 0);
            active.put("strength", 0);
            active.put("dp", 0);
            active.put("weight", 5);
            active.put("poopCount", 0);
            active.put("trainCount", 0);
            active.put("stageBattles", 0);
            active.put("stageWins", 0);
            active.put("totalBattles", 0);
            active.put("totalWins", 0);
            active.put("careMistakes", 0);
            active.put("sleepDisturbances", 0);
            active.put("overfeedCount", 0);
            active.put("proteinOverdose", 0);
            active.put("proteinFeedCounter", 0);
            active.put("hungerTimerMs", 0);
            active.put("strengthTimerMs", 0);
            active.put("poopTimerMs", 0);
            active.put("callHungerAtMs", 0);
            active.put("callStrengthAtMs", 0);
            active.put("callSleepAtMs", 0);
            active.put("hungerMissedThisEmpty", false);
            active.put("strengthMissedThisEmpty", false);
            active.put("sleepMissedThisNight", false);
            active.put("isInjured", false);
            active.put("injuryDoseCount", 0);
            active.put("injuryDoseRequired", 1);
            active.put("injuryAtMs", 0);
            active.put("lightsOff", false);
            active.put("isSleeping", false);
            active.put("isFrozen", false);
            active.put("isDead", false);
            active.put("deathReason", "");
            active.put("traitedEgg", false);
            active.put("traitedEggDrop", false);

            JSONObject settings = new JSONObject();
            settings.put("speedMultiplier", 1);
            settings.put("stepDpEnabled", true);
            settings.put("selectedBg", "grasslands");
            settings.put("sleepOffsetHours", 0);

            JSONObject quests = new JSONObject();
            quests.put("v1Cleared", 0);
            quests.put("v2Cleared", 0);

            JSONObject meta = new JSONObject();
            meta.put("discovered", new JSONArray());
            JSONArray unlockedBgs = new JSONArray();
            unlockedBgs.put("grasslands");
            unlockedBgs.put("desert");
            unlockedBgs.put("office");
            meta.put("unlockedBgs", unlockedBgs);
            meta.put("totalBattles", 0);
            meta.put("totalWins", 0);
            meta.put("v1TrainIdx", 0);
            meta.put("lastStepTotal", 0);
            meta.put("stepDpRemainder", 0);
            meta.put("lastStepDateKey", "");

            JSONObject root = new JSONObject();
            root.put("schemaVersion", 2);
            root.put("lastTickMs", nowMs);
            root.put("active", active);
            root.put("backup", JSONObject.NULL);
            root.put("settings", settings);
            root.put("quests", quests);
            root.put("meta", meta);
            return root;
        } catch (Exception e) {
            return new JSONObject();
        }
    }

    public static void setWidgetFeedback(Context ctx, String msg, boolean happy) {
        long now = System.currentTimeMillis();
        SharedPreferences.Editor ed = prefs(ctx).edit();
        ed.putString(KEY_LAST_MSG, msg);
        ed.putLong(KEY_LAST_MSG_UNTIL, now + 4000L);
        if (happy) {
            ed.putLong(KEY_HAPPY_UNTIL, now + 3500L);
        }
        ed.apply();
    }

    public static String getActiveWidgetFeedback(Context ctx, long nowMs) {
        SharedPreferences p = prefs(ctx);
        if (nowMs <= p.getLong(KEY_LAST_MSG_UNTIL, 0L)) {
            return p.getString(KEY_LAST_MSG, "");
        }
        return "";
    }

    public static boolean isHappyBurstActive(Context ctx, long nowMs) {
        return nowMs <= prefs(ctx).getLong(KEY_HAPPY_UNTIL, 0L);
    }

    public static String getAlertSummary(JSONObject state) {
        try {
            JSONObject pet = state.getJSONObject("active");
            if (pet.optBoolean("isDead", false)) {
                String reason = pet.optString("deathReason", "");
                return reason.isEmpty() ? "✝ 已壽終 · 點擊重生" : "✝ " + reason;
            }
            if (pet.optBoolean("isFrozen", false)) {
                return "❄️ 冰箱冷凍中";
            }
            if (pet.optBoolean("isInjured", false)) {
                return "⚠️ 受傷了！快醫治";
            }
            if (pet.optLong("callHungerAtMs", 0L) > 0L) {
                return "🔔 肚餓呼叫中！";
            }
            if (pet.optLong("callStrengthAtMs", 0L) > 0L) {
                return "🔔 筋力空呼叫中！";
            }
            if (pet.optBoolean("isSleeping", false) && !pet.optBoolean("lightsOff", false)) {
                return "🔔 瞓覺未關燈！";
            }
            int poop = pet.optInt("poopCount", 0);
            if (poop >= 4) {
                return "💩 便便 x" + poop + " 快沖水！";
            }
            if (pet.optBoolean("isSleeping", false)) {
                return "🌙 熟睡休息中…";
            }
            return "";
        } catch (Exception e) {
            return "";
        }
    }

    /**
     * Lightweight offline tick matching egg hatch (8s) and basic sleep/call flags so
     * widget stays responsive between full WebView sessions.
     */
    public static void lightTick(JSONObject state, long nowMs) {
        try {
            JSONObject pet = state.getJSONObject("active");
            if (pet.optBoolean("isDead", false) || pet.optBoolean("isFrozen", false)) {
                state.put("lastTickMs", nowMs);
                return;
            }
            long lastMs = state.optLong("lastTickMs", nowMs);
            long rawDt = Math.max(0L, nowMs - lastMs);
            if (rawDt == 0L) return;

            JSONObject settings = state.optJSONObject("settings");
            int spd = (settings != null && settings.optInt("speedMultiplier", 1) == 2) ? 2 : 1;
            int sleepOffset = (settings != null) ? settings.optInt("sleepOffsetHours", 0) : 0;
            String speciesId = pet.optString("speciesId", "egg_v1");
            SpMeta sp = getMeta(speciesId);

            // Egg auto-hatch after 8s
            if (sp.stage == 0) {
                long elapsed = pet.optLong("stageElapsedMs", 0L) + rawDt * spd;
                pet.put("stageElapsedMs", elapsed);
                if (elapsed >= 8000L) {
                    int ver = pet.optInt("version", 1);
                    String nextId = ver == 2 ? "punimon" : "botamon";
                    pet.put("speciesId", nextId);
                    pet.put("stage", 1);
                    pet.put("stageStartMs", nowMs);
                    pet.put("stageElapsedMs", 0);
                    pet.put("hunger", 4);
                    pet.put("strength", 4);
                    pet.put("weight", 5);
                }
            } else {
                // Keep sleep status aligned with current hour + user sleep offset (-4..+4h)
                if (sp.bedHour < 24) {
                    Calendar cal = Calendar.getInstance();
                    cal.setTimeInMillis(nowMs);
                    int hr = cal.get(Calendar.HOUR_OF_DAY);
                    int bedH = (((sp.bedHour + sleepOffset) % 24) + 24) % 24;
                    int wakeH = (((8 + sleepOffset) % 24) + 24) % 24;
                    boolean sleeping = (bedH > wakeH) ? (hr >= bedH || hr < wakeH) : (hr >= bedH && hr < wakeH);
                    pet.put("isSleeping", sleeping);
                }
            }
            state.put("lastTickMs", nowMs);
        } catch (Exception ignored) {}
    }

    public static String execWidgetAction(Context ctx, String action) {
        long nowMs = System.currentTimeMillis();
        JSONObject state = loadOrCreate(ctx);
        lightTick(state, nowMs);
        String msg;
        boolean happy = false;

        try {
            JSONObject pet = state.getJSONObject("active");
            String speciesId = pet.optString("speciesId", "egg_v1");
            SpMeta sp = getMeta(speciesId);

            if (pet.optBoolean("isDead", false)) {
                msg = "已壽終，請輕觸畫面重生";
            } else if (pet.optBoolean("isFrozen", false)) {
                msg = "冷凍中，按A選❄️或開App解凍";
            } else if ("meat".equals(action)) {
                if (sp.stage == 0) {
                    msg = "孵化後先可餵食";
                } else {
                    int h = pet.optInt("hunger", 0);
                    int ov = pet.optInt("overfeedCount", 0);
                    if (h < 4) {
                        pet.put("hunger", h + 1);
                        pet.put("weight", Math.min(99, pet.optInt("weight", 5) + 1));
                        pet.put("callHungerAtMs", 0L);
                        pet.put("hungerMissedThisEmpty", false);
                        msg = "🍖 餵食肉塊！飽足 " + (h + 1) + "/4";
                        happy = true;
                    } else if (ov < 10) {
                        pet.put("overfeedCount", ov + 1);
                        pet.put("weight", Math.min(99, pet.optInt("weight", 5) + 1));
                        msg = "🍖 加餐 (" + (ov + 1) + "/10)";
                        happy = true;
                    } else {
                        msg = "已經太飽，唔食得啦！";
                    }
                }
            } else if ("protein".equals(action)) {
                if (sp.stage == 0) {
                    msg = "孵化後先可餵食";
                } else {
                    int s = pet.optInt("strength", 0);
                    int ov = pet.optInt("proteinOverdose", 0);
                    int cnt = pet.optInt("proteinFeedCounter", 0) + 1;
                    pet.put("proteinFeedCounter", cnt);
                    if (s < 4) {
                        pet.put("strength", s + 1);
                        pet.put("callStrengthAtMs", 0L);
                        pet.put("strengthMissedThisEmpty", false);
                    } else if (ov < 7) {
                        pet.put("proteinOverdose", ov + 1);
                    }
                    pet.put("weight", Math.min(99, pet.optInt("weight", 5) + 2));
                    boolean dpGain = false;
                    if (cnt % 4 == 0 && sp.maxDp > 0) {
                        int dp = pet.optInt("dp", 0);
                        if (dp < sp.maxDp) {
                            pet.put("dp", dp + 1);
                            dpGain = true;
                        }
                    }
                    msg = dpGain ? "💊 蛋白質！DP +1" : "💊 餵食蛋白質！筋力 " + pet.optInt("strength", 0) + "/4";
                    happy = true;
                }
            } else if ("clean".equals(action)) {
                int poop = pet.optInt("poopCount", 0);
                if (poop <= 0) {
                    msg = "✨ 已經乾乾淨淨！";
                } else {
                    pet.put("poopCount", 0);
                    pet.put("poopTimerMs", 0L);
                    msg = "🚿 沖走 " + poop + " 舊便便！";
                    happy = true;
                }
            } else if ("heal".equals(action)) {
                if (!pet.optBoolean("isInjured", false)) {
                    msg = "💚 狀態健康，無需醫治";
                } else {
                    int done = pet.optInt("injuryDoseCount", 0) + 1;
                    int req = Math.max(1, pet.optInt("injuryDoseRequired", 1));
                    if (done >= req) {
                        pet.put("isInjured", false);
                        pet.put("injuryDoseCount", 0);
                        pet.put("injuryAtMs", 0L);
                        msg = "❤️ 治療完成！回復健康";
                        happy = true;
                    } else {
                        pet.put("injuryDoseCount", done);
                        msg = "❤️ 繼續治療 (" + done + "/" + req + ")";
                    }
                }
            } else if ("freeze".equals(action)) {
                boolean nextFreeze = !pet.optBoolean("isFrozen", false);
                pet.put("isFrozen", nextFreeze);
                msg = nextFreeze ? "❄️ 已放入冰箱冷凍" : "☀️ 已解除冰箱冷凍";
            } else if ("lights".equals(action)) {
                boolean nextOff = !pet.optBoolean("lightsOff", false);
                pet.put("lightsOff", nextOff);
                if (nextOff) {
                    pet.put("callSleepAtMs", 0L);
                }
                msg = nextOff ? "🌙 已關燈" : "💡 已開燈";
            } else {
                msg = "";
            }
        } catch (Exception e) {
            msg = "操作失敗";
        }

        saveRaw(ctx, state.toString());
        if (!msg.isEmpty()) {
            setWidgetFeedback(ctx, msg, happy);
        }
        return msg;
    }

    public static int getWidgetCursor(Context ctx) {
        return prefs(ctx).getInt(KEY_WIDGET_CURSOR, -1);
    }

    public static String getPressedButton(Context ctx, long nowMs) {
        SharedPreferences p = prefs(ctx);
        if (nowMs <= p.getLong(KEY_LAST_BTN_UNTIL, 0L)) {
            return p.getString(KEY_LAST_BTN, "");
        }
        return "";
    }

    /**
     * Authentic 3-button physical Digivice control:
     *   A (Top)    : Cycle menu icon (-1 -> 0..7 -> 0)
     *   B (Middle) : Confirm selected icon (0/7 opens App, 1..6 runs action, -1 quick pet)
     *   C (Bottom) : Cancel selection back to live screen (or quick pet/refresh if idle)
     * Returns "OPEN_APP" when caller should launch MainActivity.
     */
    public static String handleWidgetButton(Context ctx, String btn) {
        long nowMs = System.currentTimeMillis();
        SharedPreferences p = prefs(ctx);
        p.edit()
                .putString(KEY_LAST_BTN, btn)
                .putLong(KEY_LAST_BTN_UNTIL, nowMs + 700L)
                .apply();

        int cur = p.getInt(KEY_WIDGET_CURSOR, -1);
        if ("A".equals(btn)) {
            int next = (cur < 0 || cur >= 7) ? 0 : (cur + 1);
            p.edit()
                    .putInt(KEY_WIDGET_CURSOR, next)
                    .putString(KEY_LAST_MSG, WIDGET_ICON_LABELS[next])
                    .putLong(KEY_LAST_MSG_UNTIL, nowMs + 10000L)
                    .apply();
            return "REFRESH";
        }

        if ("C".equals(btn)) {
            if (cur >= 0) {
                p.edit()
                        .putInt(KEY_WIDGET_CURSOR, -1)
                        .putString(KEY_LAST_MSG, "")
                        .putLong(KEY_LAST_MSG_UNTIL, 0L)
                        .apply();
            } else {
                JSONObject st = loadOrCreate(ctx);
                lightTick(st, nowMs);
                saveRaw(ctx, st.toString());
                JSONObject pet = st.optJSONObject("active");
                if (pet != null && pet.optBoolean("isDead", false)) {
                    setWidgetFeedback(ctx, "✝ 已壽終 · 輕觸畫面重生", false);
                } else if (pet != null && pet.optBoolean("isFrozen", false)) {
                    setWidgetFeedback(ctx, "❄️ 冷凍中 · 按A選❄️解凍", false);
                } else if (pet != null && pet.optBoolean("isSleeping", false)) {
                    setWidgetFeedback(ctx, "🌙 熟睡中，噓…", false);
                } else {
                    setWidgetFeedback(ctx, "💕 好開心！", true);
                }
            }
            return "REFRESH";
        }

        if ("B".equals(btn)) {
            if (cur == -1) {
                JSONObject st = loadOrCreate(ctx);
                lightTick(st, nowMs);
                saveRaw(ctx, st.toString());
                JSONObject pet = st.optJSONObject("active");
                if (pet != null && pet.optBoolean("isDead", false)) {
                    setWidgetFeedback(ctx, "✝ 已壽終 · 輕觸畫面重生", false);
                } else if (pet != null && pet.optBoolean("isFrozen", false)) {
                    setWidgetFeedback(ctx, "❄️ 冷凍中 · 按A選❄️解凍", false);
                } else if (pet != null && pet.optBoolean("isSleeping", false)) {
                    setWidgetFeedback(ctx, "🌙 瞓緊覺 · 按A選燈光", false);
                } else {
                    setWidgetFeedback(ctx, "💕 摸摸頭 · 按A揀選功能", true);
                }
                return "REFRESH";
            }
            if (cur == 0 || cur == 7) {
                p.edit().putInt(KEY_WIDGET_CURSOR, -1).apply();
                return "OPEN_APP";
            }
            String[] cmds = {"", "meat", "protein", "clean", "heal", "lights", "freeze", ""};
            String cmd = cmds[cur];
            if (!cmd.isEmpty()) {
                // Allow toggling freeze off even while frozen!
                if ("freeze".equals(cmd)) {
                    try {
                        JSONObject st = loadOrCreate(ctx);
                        JSONObject pet = st.getJSONObject("active");
                        if (!pet.optBoolean("isDead", false)) {
                            boolean nf = !pet.optBoolean("isFrozen", false);
                            pet.put("isFrozen", nf);
                            saveRaw(ctx, st.toString());
                            setWidgetFeedback(ctx, nf ? "❄️ 已放入冰箱冷凍" : "☀️ 已解除冰箱冷凍", false);
                            return "REFRESH";
                        }
                    } catch (Exception ignored) {}
                }
                execWidgetAction(ctx, cmd);
            }
            return "REFRESH";
        }
        return "REFRESH";
    }
}
