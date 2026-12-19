import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(__dirname, '..');

function stripModuleKeywords(code) {
  return code
    .replace(/^\s*import\s+[\s\S]*?from\s+['"][^'"]+['"];?\s*$/gm, '')
    .replace(/\bexport\s+(?=(const|let|var|function|class)\b)/g, '');
}

const speciesCode = stripModuleKeywords(fs.readFileSync(path.join(root, 'shared', 'species.js'), 'utf8'));
const questsCode = stripModuleKeywords(fs.readFileSync(path.join(root, 'shared', 'quests.js'), 'utf8'));
const engineCode = stripModuleKeywords(fs.readFileSync(path.join(root, 'shared', 'engine.js'), 'utf8'));
const spritesCode = stripModuleKeywords(fs.readFileSync(path.join(root, 'shared', 'sprites_data.js'), 'utf8'));

const html = `<!DOCTYPE html>
<html lang="zh-HK">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>Amazfit T-Rex 3 彩屏暴龍機 — DMC Ver.1 & Ver.2 模擬器</title>
  <script src="https://www.gstatic.com/antigravity/web/dev/tailwindcss.min.js"></script>
  <style>
    .watch-shell {
      position: relative;
      width: 356px;
      height: 376px;
      display: flex;
      align-items: center;
      justify-content: center;
      user-select: none;
    }
    @media (min-width: 460px) {
      .watch-shell { width: 404px; height: 424px; }
    }
    .trex-bezel {
      position: relative;
      width: 316px;
      height: 316px;
      background: linear-gradient(145deg, #272b34 0%, #111318 65%, #1e222b 100%);
      clip-path: polygon(29% 0%, 71% 0%, 100% 29%, 100% 71%, 71% 100%, 29% 100%, 0% 71%, 0% 29%);
      box-shadow: 0 18px 40px rgba(0,0,0,0.65), inset 0 2px 4px rgba(255,255,255,0.14);
      display: flex;
      align-items: center;
      justify-content: center;
    }
    @media (min-width: 460px) {
      .trex-bezel { width: 360px; height: 360px; }
    }
    .trex-inner-ring {
      width: 284px;
      height: 284px;
      border-radius: 9999px;
      background: #060709;
      border: 4px solid #303642;
      box-shadow: inset 0 0 16px rgba(0,0,0,0.95);
      display: flex;
      align-items: center;
      justify-content: center;
      overflow: hidden;
    }
    @media (min-width: 460px) {
      .trex-inner-ring { width: 324px; height: 324px; }
    }
    #amoled {
      width: 272px;
      height: 272px;
      border-radius: 9999px;
      background: #000000;
      cursor: pointer;
      touch-action: manipulation;
      image-rendering: pixelated;
    }
    @media (min-width: 460px) {
      #amoled { width: 312px; height: 312px; }
    }
    .hw-btn {
      position: absolute;
      z-index: 2;
      background: linear-gradient(145deg, #3b4250, #1f232b);
      border: 1px solid #4b5563;
      color: #e2e8f0;
      font-size: 11px;
      font-weight: 700;
      padding: 6px 10px;
      border-radius: 8px;
      cursor: pointer;
      transition: transform 0.08s ease;
      box-shadow: 0 4px 10px rgba(0,0,0,0.4);
    }
    .hw-btn:active { transform: scale(0.93); }
    .hw-up { left: 0; top: 82px; }
    .hw-down { left: 0; bottom: 82px; }
    .hw-sel { right: 0; top: 82px; border-color: #f97316; color: #fdba74; }
    .hw-back { right: 0; bottom: 82px; }
  </style>
</head>
<body class="bg-[var(--background)] text-[var(--foreground)] antialiased min-h-screen">
  <div class="max-w-5xl mx-auto px-4 py-5 space-y-5">
    <div class="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-[var(--border)]">
      <div>
        <h1 class="text-xl sm:text-2xl font-bold tracking-tight">🦖 Amazfit T-Rex 3 — DMC Ver.1 & Ver.2 彩屏暴龍機</h1>
        <p class="text-xs sm:text-sm text-[var(--muted-foreground)] mt-0.5">
          完整 35 隻數碼獸・V1 高低攻 / V2 力量條訓練・8 關 Quest・冰箱冷凍・單機備份合體（奧米加獸 Alter-S）
        </p>
      </div>
      <div class="flex items-center gap-1.5 bg-[var(--card)] p-1 rounded-xl border border-[var(--border)]">
        <button id="modeApp" class="px-3 py-1.5 text-xs font-bold rounded-lg bg-[var(--primary)] text-[var(--primary-foreground)]">手錶 App</button>
        <button id="modeWf" class="px-3 py-1.5 text-xs font-bold rounded-lg text-[var(--muted-foreground)]">互動錶面</button>
        <button id="modeAod" class="px-3 py-1.5 text-xs font-bold rounded-lg text-[var(--muted-foreground)]">AOD (2.38%)</button>
      </div>
    </div>

    <div class="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
      <!-- Watch Bezel -->
      <div class="lg:col-span-6 flex flex-col items-center space-y-3">
        <div class="watch-shell">
          <button class="hw-btn hw-up" id="btnUp">▲ UP</button>
          <button class="hw-btn hw-down" id="btnDown">▼ DN</button>
          <button class="hw-btn hw-sel" id="btnSel">● SEL</button>
          <button class="hw-btn hw-back" id="btnBack">↩ BK</button>
          <div class="trex-bezel">
            <div class="trex-inner-ring">
              <canvas id="amoled" width="480" height="480"></canvas>
            </div>
          </div>
        </div>
        <div id="toastBar" class="w-full max-w-md text-center text-xs font-mono px-3 py-2 rounded-xl bg-[var(--card)] border border-[var(--border)] text-[var(--foreground)]">
          點擊錶面圖示或使用實體 4 掣（鍵盤 ↑ ↓ Enter Esc）操作！
        </div>
      </div>

      <!-- Control & Telemetry Panel -->
      <div class="lg:col-span-6 space-y-4">
        <!-- Quick Status Summary -->
        <div class="bg-[var(--card)] border border-[var(--border)] rounded-2xl p-4 space-y-2">
          <div class="flex items-center justify-between">
            <h2 class="text-sm font-bold" id="panelTitle">Ver.1 數碼蛋</h2>
            <span class="text-xs font-mono px-2 py-0.5 rounded-full border border-[var(--border)] text-[var(--muted-foreground)]" id="panelBadge">V1 • Fr</span>
          </div>
          <div class="grid grid-cols-3 gap-2 text-xs font-mono" id="panelStats"></div>
          <div class="text-xs text-[var(--muted-foreground)] pt-1 border-t border-[var(--border)]" id="panelBackup">
            備份槽：空（可喺「燈光/冷凍/備份」存入目前數碼獸並同時養另一版本！）
          </div>
        </div>

        <!-- Hardware & Time Simulation -->
        <div class="bg-[var(--card)] border border-[var(--border)] rounded-2xl p-4 space-y-3">
          <h3 class="text-xs font-bold uppercase tracking-wider text-[var(--muted-foreground)]">⏱ T-Rex 3 硬件與時間模擬</h3>
          <div class="grid grid-cols-3 gap-2">
            <button onclick="simSteps(1000)" class="text-xs font-semibold py-2 px-2 rounded-xl border border-[var(--border)] bg-[var(--background)] hover:opacity-80">👟 +1000 步</button>
            <button onclick="simTime(10*60*1000)" class="text-xs font-semibold py-2 px-2 rounded-xl border border-[var(--border)] bg-[var(--background)] hover:opacity-80">⏩ +10 分鐘</button>
            <button onclick="simTime(12*3600*1000)" class="text-xs font-semibold py-2 px-2 rounded-xl border border-[var(--border)] bg-[var(--background)] hover:opacity-80">⏩ +12 小時</button>
            <button onclick="simTime(24*3600*1000)" class="text-xs font-semibold py-2 px-2 rounded-xl border border-[var(--border)] bg-[var(--background)] hover:opacity-80">⏩ +24 小時</button>
            <button onclick="simToggleSpeed()" id="btnSpeed" class="text-xs font-semibold py-2 px-2 rounded-xl border border-[var(--border)] bg-[var(--background)] hover:opacity-80">⚡ 節奏: 1x</button>
            <button onclick="simCycleBg()" class="text-xs font-semibold py-2 px-2 rounded-xl border border-[var(--border)] bg-[var(--background)] hover:opacity-80">🖼 切換背景</button>
          </div>
          <div class="grid grid-cols-2 gap-2 pt-2 border-t border-[var(--border)]">
            <button onclick="simNewEgg(1)" class="text-xs font-bold py-2 px-2 rounded-xl bg-[var(--primary)] text-[var(--primary-foreground)] hover:opacity-90">🥚 新孵 Ver.1 蛋</button>
            <button onclick="simNewEgg(2)" class="text-xs font-bold py-2 px-2 rounded-xl bg-[var(--primary)] text-[var(--primary-foreground)] hover:opacity-90">🥚 新孵 Ver.2 蛋</button>
            <button onclick="simSetupJogress()" class="col-span-2 text-xs font-bold py-2 px-2 rounded-xl border border-[var(--border)] bg-[var(--background)] hover:opacity-80">✨ 一鍵配置「電光暴龍獸 × 偃月加魯魯獸」測試合體 Alter-S</button>
          </div>
        </div>

        <!-- Shortcuts / Dex Progress -->
        <div class="bg-[var(--card)] border border-[var(--border)] rounded-2xl p-4 space-y-2 text-xs">
          <div class="flex items-center justify-between">
            <span class="font-bold">📖 圖鑑與關卡進度</span>
            <span class="font-mono text-[var(--muted-foreground)]" id="panelProgress">圖鑑 0/35</span>
          </div>
          <p class="text-[var(--muted-foreground)] leading-relaxed">
            <strong>操作說明：</strong><code class="font-mono">UP/DN</code> 切換 8 大圖示或選單，
            <code class="font-mono">SEL</code> 確認／V2 跑條停格，
            <code class="font-mono">BK</code> 返回（主畫面按 <code class="font-mono">BK</code> 開圖鑑／背景設定）。
            亦可直接點擊手錶圓屏上嘅按鈕！
          </p>
        </div>
      </div>
    </div>
  </div>

  <script>
${speciesCode}
${questsCode}
${engineCode}
${spritesCode}

const SAVE_KEY = 'trex3_dmc_v1v2_sim_v2';
let simNow = Date.now();
let state = (() => {
  try {
    const raw = JSON.parse(localStorage.getItem(SAVE_KEY) || 'null');
    return hydrateState(raw, simNow);
  } catch (e) {
    return createInitialState(1, simNow);
  }
})();

let viewMode = 'app'; // 'app' | 'wf' | 'aod'
let screen = 'home';  // 'home' | 'status' | 'feed' | 'train' | 'quest' | 'battle' | 'lights' | 'dex' | 'death'
let cursor = 1;       // 0..7 on home
let subCursor = 0;
let statusPage = 0;
let dexPage = 0;
let questVer = 1;
let frameTick = 0;
let paceX = 0;
let paceDir = 1;

// Active training session state
let trainState = null; // V1: { mode:'v1', round:0, choices:'', hits:0, lastRes:'' } | V2: { mode:'v2', pct:0, dir:1, done:false, msg:'' }
// Active battle session state
let battleState = null; // { questVer, areaNum, roundIdx, area, enemy, pHits, eHits, turn, phase, msg, cleared }

const HOME_ICONS = [
  { id: 'status', label: '狀態', icon: 'icon_status', x: 96,  y: 88 },
  { id: 'feed',   label: '餵食', icon: 'icon_feed',   x: 176, y: 74 },
  { id: 'train',  label: '訓練', icon: 'icon_train',  x: 256, y: 74 },
  { id: 'quest',  label: '對戰', icon: 'icon_battle', x: 336, y: 88 },
  { id: 'clean',  label: '沖水', icon: 'icon_clean',  x: 96,  y: 344 },
  { id: 'lights', label: '燈/凍', icon: 'icon_light', x: 176, y: 358 },
  { id: 'heal',   label: '治療', icon: 'icon_heal',   x: 256, y: 358 },
  { id: 'dex',    label: '圖鑑', icon: 'icon_dex',    x: 336, y: 344 },
];

const canvas = document.getElementById('amoled');
const ctx = canvas.getContext('2d');
ctx.imageSmoothingEnabled = false;

function save() {
  try { localStorage.setItem(SAVE_KEY, JSON.stringify(state)); } catch (e) {}
}

function showToast(msg) {
  document.getElementById('toastBar').textContent = msg;
}

function drawGrid(grid, x, y, scale, flipX = false, tint = null) {
  if (!grid) return;
  for (let r = 0; r < 16; r++) {
    const row = grid[r];
    for (let c = 0; c < 16; c++) {
      const ch = flipX ? row[15 - c] : row[c];
      const col = PALETTE[ch];
      if (!col) continue;
      ctx.fillStyle = tint || col;
      ctx.fillRect(x + c * scale, y + r * scale, scale, scale);
    }
  }
}

function drawStageBackdrop(bgId, x, y, w, h, phase) {
  ctx.save();
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, 20);
  ctx.clip();

  if (bgId === 'grasslands') {
    ctx.fillStyle = phase === 'night' ? '#0b1830' : phase === 'dusk' ? '#4a2538' : '#143e70';
    ctx.fillRect(x, y, w, h);
    ctx.fillStyle = phase === 'night' ? '#0e3322' : '#1a6c3e';
    ctx.fillRect(x, y + 126, w, h - 126);
    ctx.fillStyle = '#4ade80';
    ctx.fillRect(x, y + 126, w, 2);
  } else if (bgId === 'desert') {
    ctx.fillStyle = phase === 'night' ? '#1c1428' : '#6c3418';
    ctx.fillRect(x, y, w, h);
    ctx.fillStyle = '#facc15';
    ctx.beginPath(); ctx.arc(x + 235, y + 36, 18, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#8a4c20';
    ctx.fillRect(x, y + 126, w, h - 126);
    ctx.fillStyle = '#fdba74';
    ctx.fillRect(x, y + 126, w, 2);
  } else if (bgId === 'grid') {
    ctx.fillStyle = '#06120e';
    ctx.fillRect(x, y, w, h);
    ctx.strokeStyle = '#105438';
    ctx.lineWidth = 1;
    for (let gx = x; gx <= x + w; gx += 20) { ctx.beginPath(); ctx.moveTo(gx, y); ctx.lineTo(gx, y + h); ctx.stroke(); }
    for (let gy = y; gy <= y + h; gy += 20) { ctx.beginPath(); ctx.moveTo(x, gy); ctx.lineTo(x + w, gy); ctx.stroke(); }
  } else if (bgId === 'dmc_logo') {
    ctx.fillStyle = '#10162c';
    ctx.fillRect(x, y, w, h);
    ctx.strokeStyle = '#38bdf8';
    ctx.lineWidth = 2;
    ctx.strokeRect(x + 8, y + 8, w - 16, h - 16);
  } else if (bgId === 'box_art') {
    ctx.fillStyle = '#2c0e10';
    ctx.fillRect(x, y, w, h);
    ctx.strokeStyle = '#b43018';
    ctx.lineWidth = 2;
    for (let rad = 24; rad < 160; rad += 24) {
      ctx.beginPath(); ctx.arc(x + w / 2, y + h / 2, rad, 0, Math.PI * 2); ctx.stroke();
    }
  } else if (bgId === 'anniv_25') {
    ctx.fillStyle = '#161026';
    ctx.fillRect(x, y, w, h);
    ctx.strokeStyle = '#facc15';
    ctx.lineWidth = 3;
    ctx.strokeRect(x + 6, y + 6, w - 12, h - 12);
  } else {
    ctx.fillStyle = '#121822';
    ctx.fillRect(x, y, w, h);
    ctx.fillStyle = '#1e293b';
    ctx.fillRect(x, y + 126, w, h - 126);
  }

  ctx.restore();
  ctx.strokeStyle = '#2a2a2a';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, 20);
  ctx.stroke();
}

function drawCircleBase() {
  ctx.clearRect(0, 0, 480, 480);
  ctx.fillStyle = '#000000';
  ctx.beginPath(); ctx.arc(240, 240, 238, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = '#2a2a2a';
  ctx.lineWidth = 3;
  ctx.beginPath(); ctx.arc(240, 240, 234, 0, Math.PI * 2); ctx.stroke();
}

function renderWatchface(isAod) {
  drawCircleBase();
  const snap = getWatchfaceSnapshot(state, simNow);
  const d = new Date(simNow);
  const hh = String(d.getHours()).padStart(2, '0');
  const mm = String(d.getMinutes()).padStart(2, '0');

  if (!isAod) {
    // Top Steps & Heart Rate HUD above clock
    ctx.font = 'bold 20px monospace';
    ctx.textAlign = 'right';
    ctx.fillStyle = '#38bdf8';
    ctx.fillText('步 ' + (state.meta.lastStepTotal || 0), 236, 56);
    ctx.textAlign = 'left';
    ctx.fillStyle = '#fb7185';
    ctx.fillText('♥ ' + (72 + (frameTick % 5)), 252, 56);
  }

  // Clock
  ctx.textAlign = 'center';
  ctx.font = 'bold 54px monospace';
  if (isAod) {
    ctx.strokeStyle = '#9ca3af';
    ctx.lineWidth = 2;
    ctx.strokeText(hh + ':' + mm, 240, 122);
  } else {
    ctx.fillStyle = '#f8fafc';
    ctx.fillText(hh + ':' + mm, 240, 122);
  }

  if (!isAod) {
    // Left DP/step arc & right battery arc
    ctx.lineWidth = 8;
    ctx.strokeStyle = '#1e293b';
    ctx.beginPath(); ctx.arc(240, 240, 222, Math.PI * 0.75, Math.PI * 1.25); ctx.stroke();
    ctx.strokeStyle = snap.isFrozen ? '#60a5fa' : '#00e5ff';
    const dpPct = snap.maxDp > 0 ? snap.dp / snap.maxDp : Math.min(1, (state.meta.lastStepTotal % 10000) / 10000 || 0.4);
    ctx.beginPath(); ctx.arc(240, 240, 222, Math.PI * 0.75, Math.PI * (0.75 + 0.5 * dpPct)); ctx.stroke();

    ctx.strokeStyle = '#1e293b';
    ctx.beginPath(); ctx.arc(240, 240, 222, -Math.PI * 0.25, Math.PI * 0.25); ctx.stroke();
    ctx.strokeStyle = '#4ade80';
    ctx.beginPath(); ctx.arc(240, 240, 222, -Math.PI * 0.25, -Math.PI * 0.25 + Math.PI * 0.44); ctx.stroke();

    drawStageBackdrop(snap.selectedBg, 84, 158, 312, 164, snap.timePhase);
  }

  const spFrames = SPRITES[snap.speciesId] || SPRITES.egg_v1;
  if (isAod) {
    drawGrid(spFrames[0], 192, 186, 6, false, '#6b7280');
  } else {
    const walkX = (!snap.isFrozen && !snap.isSleeping && snap.stage > 0) ? paceX : 0;
    const hopY = (!snap.isFrozen && !snap.isSleeping && snap.stage > 0 && frameTick % 2 === 1) ? -6 : 0;
    drawGrid(spFrames[snap.isFrozen ? 0 : (frameTick % 2)], 176 + walkX, 174 + hopY, 8, false);
    if (snap.isFrozen) drawGrid(ICONS.freeze, 352, 168, 2);
    else if (snap.isSick) drawGrid(ICONS.sick, 352, 168, 2);
    else if (snap.isSleeping) drawGrid(ICONS.zzz, 352, 168, 2);
    else if (snap.hasAlert) drawGrid(ICONS.alert, 352, 168, 2);

    ctx.fillStyle = '#fde047';
    ctx.font = 'bold 20px sans-serif';
    ctx.fillText('V' + snap.version + ' ' + snap.nameZh + ' 飽' + snap.hunger + '筋' + snap.strength, 240, 350);
    ctx.fillStyle = '#38bdf8';
    ctx.font = 'bold 17px monospace';
    ctx.fillText(snap.zoneName + ' • DP ' + snap.dp + '/' + snap.maxDp + ' • 勝' + snap.winRate + '%', 240, 380);
    ctx.fillStyle = '#94a3b8';
    ctx.font = '15px sans-serif';
    ctx.fillText('電 88% · 輕觸暴龍進入育成', 240, 410);
  }
}

function renderApp() {
  drawCircleBase();
  const pet = state.active;
  const sp = getSpecies(pet.speciesId);

  if (pet.isDead && screen === 'home') {
    ctx.textAlign = 'center';
    ctx.fillStyle = '#ef4444';
    ctx.font = 'bold 28px sans-serif';
    ctx.fillText('數碼獸已回歸數據…', 240, 150);
    ctx.fillStyle = '#cbd5e1';
    ctx.font = '18px sans-serif';
    ctx.fillText(pet.deathReason || '壽命終結', 240, 190);
    if (pet.traitedEggDrop) {
      ctx.fillStyle = '#facc15';
      ctx.fillText('✨ 留下發光特徵蛋！(+PW)', 240, 232);
    }
    ctx.fillStyle = '#38bdf8';
    ctx.fillRect(96, 278, 132, 54);
    ctx.fillStyle = '#0f172a';
    ctx.font = 'bold 18px sans-serif';
    ctx.fillText('孵 Ver.1 蛋', 162, 312);

    ctx.fillStyle = '#a855f7';
    ctx.fillRect(252, 278, 132, 54);
    ctx.fillStyle = '#f8fafc';
    ctx.fillText('孵 Ver.2 蛋', 318, 312);
    return;
  }

  if (screen === 'home') {
    const d = new Date(simNow);
    ctx.textAlign = 'center';
    ctx.fillStyle = '#94a3b8';
    ctx.font = 'bold 18px monospace';
    ctx.fillText(
      'DMC V' + pet.version + ' • ' + String(d.getHours()).padStart(2, '0') + ':' + String(d.getMinutes()).padStart(2, '0') + ' • DP ' + pet.dp + '/' + sp.maxDp,
      240, 50
    );

    // Stage backdrop
    drawStageBackdrop(state.settings.selectedBg, 90, 146, 300, 176, getTimeOfDayPhase(simNow));
    if (pet.lightsOff && pet.isSleeping) {
      ctx.fillStyle = 'rgba(0,0,0,0.72)';
      ctx.beginPath(); ctx.roundRect(90, 146, 300, 176, 20); ctx.fill();
    }

    // Sprite
    const frames = SPRITES[pet.speciesId] || SPRITES.egg_v1;
    const drawX = Math.round(176 + (pet.isFrozen || pet.isSleeping || pet.stage === 0 ? 0 : paceX));
    drawGrid(frames[pet.isFrozen ? 0 : (frameTick % 2)], drawX, 172, 8, paceDir < 0);

    // Overlays (poops, freeze, skull, zzz, call)
    for (let i = 0; i < Math.min(4, pet.poopCount); i++) {
      drawGrid(ICONS.poop, 102 + i * 28, 282, 2);
    }
    if (pet.isFrozen) drawGrid(ICONS.freeze, 344, 158, 2);
    else if (pet.isInjured) drawGrid(ICONS.sick, 344, 158, 2);
    else if (pet.isSleeping) drawGrid(ICONS.zzz, 344, 158, 2);
    else if (hasActiveCall(pet)) drawGrid(ICONS.alert, 344, 158, 2);

    // Pet nameplate inside bottom of stage
    ctx.fillStyle = 'rgba(0,0,0,0.68)';
    ctx.fillRect(108, 296, 264, 22);
    ctx.fillStyle = '#f8fafc';
    ctx.font = 'bold 15px sans-serif';
    ctx.fillText(sp.nameZh + ' [' + ATTR_NAMES[sp.attr] + '] PW:' + getEffectivePower(pet) + (pet.traitedEgg ? ' ★' : ''), 240, 312);

    // 8 DMC Icons + Cursor Ring
    const activeIcon = HOME_ICONS[cursor];
    ctx.strokeStyle = '#00e5ff';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.roundRect(activeIcon.x - 4, activeIcon.y - 4, 56, 56, 12);
    ctx.stroke();

    HOME_ICONS.forEach((ic) => {
      drawGrid(ICONS[ic.icon], ic.x, ic.y, 3);
    });

    ctx.fillStyle = '#38bdf8';
    ctx.font = 'bold 16px sans-serif';
    ctx.fillText('▶ ' + activeIcon.label + (canJogress(state) ? ' • ✨可合體!' : ''), 240, 434);
    return;
  }

  // === STATUS SCREEN ===
  if (screen === 'status') {
    ctx.textAlign = 'center';
    ctx.fillStyle = '#38bdf8';
    ctx.font = 'bold 22px sans-serif';
    ctx.fillText('📊 狀態 (' + (statusPage + 1) + '/4)', 240, 76);
    ctx.fillStyle = '#f8fafc';
    ctx.font = 'bold 20px sans-serif';
    ctx.fillText('V' + pet.version + ' ' + sp.nameZh + ' (' + STAGE_NAMES[sp.stage] + ')', 240, 120);

    ctx.textAlign = 'left';
    ctx.font = '18px monospace';
    ctx.fillStyle = '#e2e8f0';
    if (statusPage === 0) {
      ctx.fillText('屬性: ' + ATTR_NAMES[sp.attr] + ' (' + sp.attr + ')', 106, 174);
      ctx.fillText('戰鬥力 PW: ' + getEffectivePower(pet) + ' (基礎 ' + sp.basePower + ')', 106, 210);
      ctx.fillText('年齡: ' + pet.ageDays + ' 天   體重: ' + pet.weight + ' GB', 106, 246);
      ctx.fillText('特徵蛋: ' + (pet.traitedEgg ? '有 (+PW)' : '無'), 106, 282);
    } else if (statusPage === 1) {
      ctx.fillText('飢餓: ' + '♥'.repeat(pet.hunger) + '♡'.repeat(4 - pet.hunger), 106, 174);
      ctx.fillText('筋力: ' + '♥'.repeat(pet.strength) + '♡'.repeat(4 - pet.strength), 106, 214);
      const eff = getEffortHearts(pet);
      ctx.fillText('努力: ' + '♥'.repeat(eff) + '♡'.repeat(4 - eff) + ' (' + pet.trainCount + '次)', 106, 254);
      ctx.fillText('體力 DP: ' + pet.dp + ' / ' + sp.maxDp, 106, 294);
    } else if (statusPage === 2) {
      ctx.fillText('勝率: ' + getWinRatio(pet) + '% (' + pet.totalWins + '/' + pet.totalBattles + ')', 106, 174);
      ctx.fillText('本階戰數: ' + pet.stageBattles + ' / 15', 106, 214);
      ctx.fillText('照顧失誤 M: ' + pet.careMistakes, 106, 254);
      ctx.fillText('滿腹 O: ' + pet.overfeedCount + '  妨礙 Z: ' + pet.sleepDisturbances, 106, 294);
    } else {
      ctx.fillText('蛋白質過量: ' + pet.proteinOverdose + ' / 7', 106, 174);
      ctx.fillText('受傷累計: ' + pet.injuryCount + ' / 15', 106, 214);
      ctx.fillText('冷凍狀態: ' + (pet.isFrozen ? '❄️ 冷凍中' : '正常'), 106, 254);
      ctx.fillText('備份槽: ' + (state.backup ? getSpecies(state.backup.speciesId).nameZh : '空'), 106, 294);
    }
    ctx.textAlign = 'center';
    ctx.fillStyle = '#94a3b8';
    ctx.font = '15px sans-serif';
    ctx.fillText('UP/DN 翻頁 • BACK 返回', 240, 396);
    return;
  }

  // === FEED SCREEN ===
  if (screen === 'feed') {
    ctx.textAlign = 'center';
    ctx.fillStyle = '#fb923c';
    ctx.font = 'bold 22px sans-serif';
    ctx.fillText('🍖 餵食系統', 240, 76);

    const opts = [
      { title: '🍖 餵肉 (Meat)', sub: '飢餓 +1 • +1g (滿心再餵10次=滿腹O)' },
      { title: '💊 蛋白質 (Protein)', sub: '筋力 +1 • +2g (每4粒 DP+1 / 過量+1)' },
    ];
    opts.forEach((o, idx) => {
      const y = 148 + idx * 96;
      ctx.fillStyle = subCursor === idx ? '#1e293b' : '#0f172a';
      ctx.strokeStyle = subCursor === idx ? '#00e5ff' : '#334155';
      ctx.lineWidth = 2;
      ctx.beginPath(); ctx.roundRect(74, y, 332, 76, 14); ctx.fill(); ctx.stroke();
      ctx.fillStyle = '#f8fafc';
      ctx.font = 'bold 20px sans-serif';
      ctx.fillText(o.title, 240, y + 32);
      ctx.fillStyle = '#94a3b8';
      ctx.font = '13px sans-serif';
      ctx.fillText(o.sub, 240, y + 58);
    });
    ctx.fillStyle = '#cbd5e1';
    ctx.font = '16px monospace';
    ctx.fillText('飢餓 ' + pet.hunger + '/4 • 筋力 ' + pet.strength + '/4 • 過量 ' + pet.proteinOverdose + '/7', 240, 376);
    return;
  }

  // === TRAIN SCREEN (V1 High/Low & V2 Power Meter) ===
  if (screen === 'train' && trainState) {
    ctx.textAlign = 'center';
    ctx.fillStyle = '#facc15';
    ctx.font = 'bold 22px sans-serif';
    ctx.fillText(trainState.mode === 'v1' ? '🏋️ Ver.1 高/低攻訓練' : '🏋️ Ver.2 力量條訓練', 240, 76);

    const frames = SPRITES[pet.speciesId] || SPRITES.agumon;
    drawGrid(frames[frameTick % 2], 184, 114, 7);

    if (trainState.mode === 'v1') {
      ctx.fillStyle = '#e2e8f0';
      ctx.font = 'bold 18px monospace';
      ctx.fillText('回合 ' + (trainState.round + 1) + '/5 • 命中 ' + trainState.hits, 240, 250);
      ctx.fillStyle = '#38bdf8';
      ctx.fillRect(88, 280, 140, 56);
      ctx.fillStyle = '#0f172a';
      ctx.font = 'bold 18px sans-serif';
      ctx.fillText('▲ UP 高攻', 158, 315);

      ctx.fillStyle = '#f97316';
      ctx.fillRect(252, 280, 140, 56);
      ctx.fillStyle = '#0f172a';
      ctx.fillText('▼ DN 低攻', 322, 315);

      ctx.fillStyle = '#94a3b8';
      ctx.font = '14px sans-serif';
      ctx.fillText(trainState.lastRes || '命中 3/5 次即成功！', 240, 376);
    } else {
      // V2 power meter
      ctx.fillStyle = '#1e293b';
      ctx.fillRect(80, 256, 320, 34);
      ctx.fillStyle = trainState.pct >= 88 ? '#4ade80' : '#facc15';
      ctx.fillRect(80, 256, Math.round(320 * trainState.pct / 100), 34);
      ctx.strokeStyle = '#f8fafc';
      ctx.lineWidth = 2;
      ctx.strokeRect(80, 256, 320, 34);

      ctx.fillStyle = '#f8fafc';
      ctx.font = 'bold 20px monospace';
      ctx.fillText(Math.round(trainState.pct) + '%', 240, 324);
      ctx.fillStyle = '#38bdf8';
      ctx.font = 'bold 16px sans-serif';
      ctx.fillText(trainState.done ? trainState.msg : '滿格 (≥88%) 按 SEL / 點擊擊破沙包！', 240, 366);
    }
    return;
  }

  // === QUEST & JOGRESS SCREEN ===
  if (screen === 'quest') {
    ctx.textAlign = 'center';
    ctx.fillStyle = '#f43f5e';
    ctx.font = 'bold 22px sans-serif';
    ctx.fillText('⚔️ DMC Ver.' + questVer + ' 關卡 (Quest)', 240, 72);

    const cleared = questVer === 2 ? state.quests.v2Cleared : state.quests.v1Cleared;
    const areaNum = Math.min(8, Math.max(1, subCursor + 1));
    const area = getQuestArea(questVer, areaNum);
    const locked = areaNum > cleared + 1;

    ctx.fillStyle = '#1e293b';
    ctx.strokeStyle = locked ? '#475569' : '#f43f5e';
    ctx.lineWidth = 2;
    ctx.beginPath(); ctx.roundRect(74, 114, 332, 162, 16); ctx.fill(); ctx.stroke();

    ctx.fillStyle = locked ? '#64748b' : '#f8fafc';
    ctx.font = 'bold 22px sans-serif';
    ctx.fillText(area.label + ' — ' + area.nameZh + (areaNum <= cleared ? ' ✓' : locked ? ' 🔒' : ''), 240, 152);
    ctx.font = '15px monospace';
    ctx.fillStyle = '#cbd5e1';
    ctx.fillText('共 ' + area.rounds.length + ' 連戰 • 尾王 PW ' + area.rounds[area.rounds.length - 1].power, 240, 188);
    const boss = getSpecies(area.rounds[area.rounds.length - 1].enemyId);
    ctx.fillText('BOSS: ' + boss.nameZh + ' [' + ATTR_NAMES[area.rounds[area.rounds.length - 1].attr] + ']', 240, 218);
    if (area.unlockBg) {
      ctx.fillStyle = '#facc15';
      ctx.fillText('首通解鎖背景: ' + BACKGROUNDS[area.unlockBg].nameZh, 240, 250);
    }

    // Buttons: Switch V1/V2, Jogress
    ctx.fillStyle = canJogress(state) ? '#eab308' : '#1e293b';
    ctx.fillRect(88, 296, 144, 44);
    ctx.fillStyle = canJogress(state) ? '#0f172a' : '#64748b';
    ctx.font = 'bold 15px sans-serif';
    ctx.fillText(canJogress(state) ? '✨ 執行合體!' : '合體未就緒', 160, 324);

    ctx.fillStyle = '#0284c7';
    ctx.fillRect(248, 296, 144, 44);
    ctx.fillStyle = '#f8fafc';
    ctx.fillText('切換 V1 / V2', 320, 324);

    ctx.fillStyle = '#94a3b8';
    ctx.font = '14px sans-serif';
    ctx.fillText('UP/DN 選關 • SEL 開戰 • DP ' + pet.dp + '/' + sp.maxDp, 240, 386);
    return;
  }

  // === BATTLE LIVE ANIMATION ===
  if (screen === 'battle' && battleState) {
    ctx.textAlign = 'center';
    ctx.fillStyle = '#f43f5e';
    ctx.font = 'bold 20px sans-serif';
    ctx.fillText(battleState.area.label + ' 第 ' + (battleState.roundIdx + 1) + '/' + battleState.area.rounds.length + ' 戰', 240, 68);

    const enemySp = getSpecies(battleState.enemy.enemyId);
    ctx.fillStyle = '#38bdf8';
    ctx.font = 'bold 15px sans-serif';
    ctx.fillText(sp.nameZh + ' (' + battleState.pHits + '/3)', 140, 114);
    ctx.fillStyle = '#fb7185';
    ctx.fillText(enemySp.nameZh + ' (' + battleState.eHits + '/3)', 340, 114);

    drawGrid((SPRITES[pet.speciesId] || SPRITES.agumon)[frameTick % 2], 76, 146, 7);
    drawGrid((SPRITES[enemySp.id] || SPRITES.betamon)[frameTick % 2], 292, 146, 7, true);

    if (battleState.phase === 'clash') {
      drawGrid(ICONS.proj_fire, 208, 178, 4);
    }

    ctx.fillStyle = '#facc15';
    ctx.font = 'bold 18px sans-serif';
    ctx.fillText(battleState.msg, 240, 320);
    ctx.fillStyle = '#94a3b8';
    ctx.font = '15px sans-serif';
    ctx.fillText('按 SEL 繼續 / BACK 退出', 240, 370);
    return;
  }

  // === LIGHTS / COLD MODE / BACKUP ===
  if (screen === 'lights') {
    ctx.textAlign = 'center';
    ctx.fillStyle = '#facc15';
    ctx.font = 'bold 22px sans-serif';
    ctx.fillText('💡 燈光 / 冷凍 / 備份', 240, 74);

    const bName = state.backup ? getSpecies(state.backup.speciesId).nameZh : '空';
    const nextEggV = pet.version === 1 ? 2 : 1;
    const opts = [
      { title: pet.lightsOff ? '💡 開燈 (Lights ON)' : '🌙 關燈蓋被 (Lights OFF)', sub: '睡覺時關燈避免失誤；8h 回復全滿 DP' },
      { title: pet.isFrozen ? '☀️ 解除冷凍 (Unfreeze)' : '❄️ 冰箱冷凍 (Cold Mode)', sub: '完全暫停成長、飢餓、大便與呼叫' },
      { title: state.backup ? '🔄 切換備份 (' + bName + ')' : '💾 存入備份並孵 V' + nextEggV + ' 蛋', sub: '單機同時養 V1+V2 必備！（換出飢餓/筋力歸零）' },
    ];
    opts.forEach((o, idx) => {
      const y = 116 + idx * 88;
      ctx.fillStyle = subCursor === idx ? '#1e293b' : '#0f172a';
      ctx.strokeStyle = subCursor === idx ? '#00e5ff' : '#334155';
      ctx.lineWidth = 2;
      ctx.beginPath(); ctx.roundRect(66, y, 348, 72, 14); ctx.fill(); ctx.stroke();
      ctx.fillStyle = '#f8fafc';
      ctx.font = 'bold 18px sans-serif';
      ctx.fillText(o.title, 240, y + 30);
      ctx.fillStyle = '#94a3b8';
      ctx.font = '13px sans-serif';
      ctx.fillText(o.sub, 240, y + 54);
    });
    return;
  }

  // === DEX & BACKGROUNDS ===
  if (screen === 'dex') {
    ctx.textAlign = 'center';
    ctx.fillStyle = '#c084fc';
    ctx.font = 'bold 20px sans-serif';
    ctx.fillText('📖 DMC 圖鑑 (' + state.meta.discovered.length + '/35)', 240, 72);

    const id = DEX_SPECIES[dexPage % DEX_SPECIES.length];
    const dsp = getSpecies(id);
    const known = state.meta.discovered.includes(id);
    drawGrid((SPRITES[id] || SPRITES.botamon)[frameTick % 2], 176, 108, 8, false, known ? null : '#334155');
    ctx.fillStyle = known ? '#f8fafc' : '#64748b';
    ctx.font = 'bold 20px sans-serif';
    ctx.fillText((dexPage + 1) + '. ' + (known ? dsp.nameZh : '???') + ' (V' + (dsp.ver || '1+2') + ')', 240, 278);
    ctx.fillStyle = '#38bdf8';
    ctx.font = '15px monospace';
    ctx.fillText(STAGE_NAMES[dsp.stage] + ' • ' + ATTR_NAMES[dsp.attr] + ' • PW ' + dsp.basePower + ' • DP ' + dsp.maxDp, 240, 314);
    ctx.fillStyle = '#facc15';
    ctx.font = '14px sans-serif';
    ctx.fillText('背景: ' + BACKGROUNDS[state.settings.selectedBg].nameZh + ' (SEL 切換)', 240, 354);
    ctx.fillStyle = '#94a3b8';
    ctx.fillText('UP/DN 瀏覽 • BACK 返回', 240, 392);
  }
}

function updateSidePanel() {
  const pet = state.active;
  const sp = getSpecies(pet.speciesId);
  document.getElementById('panelTitle').textContent = sp.nameZh + (pet.isDead ? ' 💀' : pet.isFrozen ? ' ❄️' : '');
  document.getElementById('panelBadge').textContent = 'V' + pet.version + ' • ' + STAGE_NAMES[sp.stage] + ' • ' + ATTR_NAMES[sp.attr];
  document.getElementById('panelStats').innerHTML = [
    'PW ' + getEffectivePower(pet),
    'DP ' + pet.dp + '/' + sp.maxDp,
    'WIN ' + getWinRatio(pet) + '%',
    '飢餓 ' + pet.hunger + '/4',
    '筋力 ' + pet.strength + '/4',
    '努力 ' + getEffortHearts(pet) + '/4 (' + pet.trainCount + ')',
    '失誤 M:' + pet.careMistakes,
    '滿腹 O:' + pet.overfeedCount,
    '妨礙 Z:' + pet.sleepDisturbances,
  ].map((s) => '<div class="px-2 py-1 rounded-lg bg-[var(--background)] border border-[var(--border)] text-center">' + s + '</div>').join('');

  document.getElementById('panelBackup').textContent = state.backup
    ? '備份槽：V' + state.backup.version + ' ' + getSpecies(state.backup.speciesId).nameZh + ' (❄️冷凍中)' + (canJogress(state) ? ' — ✨ 可立即合體奧米加獸 Alter-S！' : '')
    : '備份槽：空（可於「燈/凍」存入目前數碼獸並同時養另一版本）';
  document.getElementById('panelProgress').textContent =
    '圖鑑 ' + state.meta.discovered.length + '/35 • V1:' + state.quests.v1Cleared + '/8 • V2:' + state.quests.v2Cleared + '/8';
  document.getElementById('btnSpeed').textContent = '⚡ 節奏: ' + state.settings.speedMultiplier + 'x';
}

function startQuestRound(qVer, areaNum) {
  const area = getQuestArea(qVer, areaNum);
  const res = resolveSingleBattle(state, area.rounds[0], simNow);
  if (!res.ok) { showToast(res.msg); return; }
  battleState = {
    questVer: qVer,
    areaNum,
    area,
    roundIdx: 0,
    enemy: area.rounds[0],
    pHits: res.pHits,
    eHits: res.eHits,
    lastWin: res.win,
    phase: 'result',
    msg: res.msg + (res.injuredNow ? ' ⚠️受傷!' : ''),
  };
  screen = 'battle';
  save();
  showToast(battleState.msg);
}

function advanceBattle() {
  if (!battleState) { screen = 'home'; return; }
  if (!battleState.lastWin || state.active.isInjured || state.active.isDead) {
    battleState = null;
    screen = 'quest';
    return;
  }
  const nextIdx = battleState.roundIdx + 1;
  if (nextIdx >= battleState.area.rounds.length) {
    const key = battleState.questVer === 2 ? 'v2Cleared' : 'v1Cleared';
    if (battleState.areaNum > (state.quests[key] || 0)) {
      state.quests[key] = battleState.areaNum;
      if (battleState.area.unlockBg) unlockBackground(state, battleState.area.unlockBg);
    }
    showToast('🎉 ' + battleState.area.label + ' 通關！');
    battleState = null;
    screen = 'quest';
    save();
    return;
  }
  const enemy = battleState.area.rounds[nextIdx];
  const res = resolveSingleBattle(state, enemy, simNow);
  if (!res.ok) {
    showToast(res.msg);
    battleState = null;
    screen = 'quest';
    return;
  }
  battleState.roundIdx = nextIdx;
  battleState.enemy = enemy;
  battleState.pHits = res.pHits;
  battleState.eHits = res.eHits;
  battleState.lastWin = res.win;
  battleState.msg = res.msg + (res.injuredNow ? ' ⚠️受傷!' : '');
  save();
  showToast(battleState.msg);
}

function onButton(btn) {
  if (viewMode !== 'app') {
    if (btn === 'SELECT') setViewMode('app');
    return;
  }
  const pet = state.active;

  if (pet.isDead && screen === 'home') {
    if (btn === 'UP' || btn === 'SELECT') simNewEgg(1);
    else if (btn === 'DOWN') simNewEgg(2);
    return;
  }

  if (screen === 'home') {
    if (btn === 'UP') cursor = (cursor + 7) % 8;
    else if (btn === 'DOWN') cursor = (cursor + 1) % 8;
    else if (btn === 'BACK') { screen = 'dex'; }
    else if (btn === 'SELECT') {
      const id = HOME_ICONS[cursor].id;
      if (id === 'clean') { showToast(cleanPoop(state).msg); save(); }
      else if (id === 'heal') { showToast(healPet(state).msg); save(); }
      else if (id === 'status') { statusPage = 0; screen = 'status'; }
      else if (id === 'feed') { subCursor = 0; screen = 'feed'; }
      else if (id === 'train') {
        if (pet.stage === 0 || pet.isFrozen) { showToast('目前無法訓練'); return; }
        trainState = pet.version === 2
          ? { mode: 'v2', pct: 0, dir: 1, done: false, msg: '' }
          : { mode: 'v1', round: 0, choices: '', hits: 0, lastRes: '' };
        screen = 'train';
      } else if (id === 'quest') {
        questVer = pet.version;
        subCursor = Math.min(7, questVer === 2 ? state.quests.v2Cleared : state.quests.v1Cleared);
        screen = 'quest';
      } else if (id === 'lights') { subCursor = 0; screen = 'lights'; }
      else if (id === 'dex') { screen = 'dex'; }
    }
  } else if (screen === 'status') {
    if (btn === 'UP') statusPage = (statusPage + 3) % 4;
    else if (btn === 'DOWN' || btn === 'SELECT') statusPage = (statusPage + 1) % 4;
    else if (btn === 'BACK') screen = 'home';
  } else if (screen === 'feed') {
    if (btn === 'UP' || btn === 'DOWN') subCursor = (subCursor + 1) % 2;
    else if (btn === 'SELECT') {
      const r = subCursor === 0 ? feedMeat(state, simNow) : feedProtein(state, simNow);
      showToast(r.msg); save();
    } else if (btn === 'BACK') screen = 'home';
  } else if (screen === 'train' && trainState) {
    if (btn === 'BACK') { trainState = null; screen = 'home'; return; }
    if (trainState.mode === 'v1') {
      if (btn === 'UP' || btn === 'DOWN') {
        const mv = btn === 'UP' ? 'H' : 'L';
        const { pattern } = getNextV1TrainPattern(state);
        const hit = pattern[trainState.round] === mv;
        trainState.choices += mv;
        if (hit) trainState.hits += 1;
        trainState.lastRes = hit ? '💥 命中！' : '🛡 被格擋！';
        trainState.round += 1;
        if (trainState.round >= 5) {
          const r = finishV1Training(state, trainState.choices, simNow);
          showToast(r.msg); save();
          trainState = { mode: 'v1', round: 0, choices: '', hits: 0, lastRes: r.msg };
        }
      }
    } else {
      if (btn === 'SELECT') {
        if (trainState.done) {
          trainState = { mode: 'v2', pct: 0, dir: 1, done: false, msg: '' };
        } else {
          const r = finishV2Training(state, Math.round(trainState.pct), simNow);
          trainState.done = true;
          trainState.msg = r.msg;
          showToast(r.msg); save();
        }
      }
    }
  } else if (screen === 'quest') {
    if (btn === 'UP') subCursor = (subCursor + 7) % 8;
    else if (btn === 'DOWN') subCursor = (subCursor + 1) % 8;
    else if (btn === 'BACK') screen = 'home';
    else if (btn === 'SELECT') {
      const cleared = questVer === 2 ? state.quests.v2Cleared : state.quests.v1Cleared;
      if (subCursor + 1 > cleared + 1) showToast('請先通關前一個區域！');
      else startQuestRound(questVer, subCursor + 1);
    }
  } else if (screen === 'battle') {
    if (btn === 'SELECT') advanceBattle();
    else if (btn === 'BACK') { battleState = null; screen = 'quest'; }
  } else if (screen === 'lights') {
    if (btn === 'UP') subCursor = (subCursor + 2) % 3;
    else if (btn === 'DOWN') subCursor = (subCursor + 1) % 3;
    else if (btn === 'BACK') screen = 'home';
    else if (btn === 'SELECT') {
      if (subCursor === 0) showToast(toggleLights(state, simNow).msg);
      else if (subCursor === 1) showToast(toggleColdMode(state, simNow).msg);
      else {
        const nextVer = pet.version === 1 ? 2 : 1;
        showToast(backupAndSwap(state, nextVer, simNow).msg);
        screen = 'home';
      }
      save();
    }
  } else if (screen === 'dex') {
    if (btn === 'UP') dexPage = (dexPage + DEX_SPECIES.length - 1) % DEX_SPECIES.length;
    else if (btn === 'DOWN') dexPage = (dexPage + 1) % DEX_SPECIES.length;
    else if (btn === 'SELECT') simCycleBg();
    else if (btn === 'BACK') screen = 'home';
  }
  updateSidePanel();
}

canvas.addEventListener('click', (e) => {
  const rect = canvas.getBoundingClientRect();
  const x = ((e.clientX - rect.left) / rect.width) * 480;
  const y = ((e.clientY - rect.top) / rect.height) * 480;

  if (viewMode !== 'app') { setViewMode('app'); return; }
  if (state.active.isDead && screen === 'home') {
    if (y >= 270 && y <= 340) {
      if (x < 240) simNewEgg(1); else simNewEgg(2);
    }
    return;
  }
  if (screen === 'home') {
    for (let i = 0; i < HOME_ICONS.length; i++) {
      const ic = HOME_ICONS[i];
      if (x >= ic.x - 10 && x <= ic.x + 58 && y >= ic.y - 10 && y <= ic.y + 58) {
        cursor = i;
        onButton('SELECT');
        return;
      }
    }
    return;
  }
  if (screen === 'feed') {
    if (y >= 140 && y <= 230) { subCursor = 0; onButton('SELECT'); }
    else if (y >= 235 && y <= 325) { subCursor = 1; onButton('SELECT'); }
    return;
  }
  if (screen === 'train' && trainState) {
    if (trainState.mode === 'v1' && y >= 270) onButton(x < 240 ? 'UP' : 'DOWN');
    else if (trainState.mode === 'v2') onButton('SELECT');
    return;
  }
  if (screen === 'quest') {
    if (y >= 290 && y <= 345) {
      if (x < 240) {
        const r = triggerJogress(state, simNow);
        showToast(r.msg);
        if (r.ok) { screen = 'home'; save(); }
        updateSidePanel();
      } else {
        questVer = questVer === 1 ? 2 : 1;
        subCursor = Math.min(7, questVer === 2 ? state.quests.v2Cleared : state.quests.v1Cleared);
        showToast('切換至 DMC Ver.' + questVer + ' 關卡');
      }
      return;
    }
    if (y >= 110 && y <= 276) onButton('SELECT');
    return;
  }
  if (screen === 'lights') {
    if (y >= 116 && y < 204) { subCursor = 0; onButton('SELECT'); }
    else if (y >= 204 && y < 292) { subCursor = 1; onButton('SELECT'); }
    else if (y >= 292 && y < 380) { subCursor = 2; onButton('SELECT'); }
    return;
  }
  if (screen === 'battle') onButton('SELECT');
  else if (screen === 'status' || screen === 'dex') onButton('DOWN');
});

function setViewMode(m) {
  viewMode = m;
  ['App', 'Wf', 'Aod'].forEach((k) => {
    const el = document.getElementById('mode' + k);
    const active = m === k.toLowerCase();
    el.className = active
      ? 'px-3 py-1.5 text-xs font-bold rounded-lg bg-[var(--primary)] text-[var(--primary-foreground)]'
      : 'px-3 py-1.5 text-xs font-bold rounded-lg text-[var(--muted-foreground)]';
  });
}

document.getElementById('modeApp').onclick = () => setViewMode('app');
document.getElementById('modeWf').onclick = () => setViewMode('wf');
document.getElementById('modeAod').onclick = () => setViewMode('aod');
document.getElementById('btnUp').onclick = () => onButton('UP');
document.getElementById('btnDown').onclick = () => onButton('DOWN');
document.getElementById('btnSel').onclick = () => onButton('SELECT');
document.getElementById('btnBack').onclick = () => onButton('BACK');
window.addEventListener('keydown', (e) => {
  if (e.key === 'ArrowUp') { e.preventDefault(); onButton('UP'); }
  else if (e.key === 'ArrowDown') { e.preventDefault(); onButton('DOWN'); }
  else if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); onButton('SELECT'); }
  else if (e.key === 'Escape' || e.key === 'Backspace') { e.preventDefault(); onButton('BACK'); }
});

window.simSteps = (n) => {
  syncWatchSteps(state, (state.meta.lastStepTotal || 0) + n, simNow);
  save(); updateSidePanel();
  showToast('👟 模擬行路 +' + n + ' 步（目前 DP ' + state.active.dp + '）');
};
window.simTime = (ms) => {
  simNow += ms;
  const ev = tickTime(state, simNow);
  save(); updateSidePanel();
  if (ev.length) showToast('⏱ 事件: ' + ev.map((x) => x.type + (x.speciesId ? '→' + getSpecies(x.speciesId).nameZh : '')).join(', '));
  else showToast('⏱ 已快進 ' + Math.round(ms / 60000) + ' 分鐘');
};
window.simToggleSpeed = () => {
  state.settings.speedMultiplier = state.settings.speedMultiplier === 1 ? 2 : 1;
  save(); updateSidePanel();
  showToast('⚡ 成長速度切換為 ' + state.settings.speedMultiplier + 'x');
};
window.simCycleBg = () => {
  const list = state.meta.unlockedBgs || ['grasslands'];
  const idx = list.indexOf(state.settings.selectedBg);
  state.settings.selectedBg = list[(idx + 1) % list.length];
  save(); updateSidePanel();
  showToast('🖼 已切換背景：' + BACKGROUNDS[state.settings.selectedBg].nameZh);
};
window.simNewEgg = (v) => {
  rebirth(state, v, simNow);
  screen = 'home';
  save(); updateSidePanel();
  showToast('🥚 孵化 DMC Ver.' + v + ' 數碼蛋（8 秒後破蛋！）');
};
window.simSetupJogress = () => {
  state.active = createPetSlot(1, simNow, true);
  state.active.speciesId = 'blitzgreymon';
  state.active.stage = STAGE.ULTIMATE;
  state.active.dp = 50;
  markDiscovered(state, 'blitzgreymon');
  state.backup = createPetSlot(2, simNow, false);
  state.backup.speciesId = 'cresgarurumon';
  state.backup.stage = STAGE.ULTIMATE;
  state.backup.isFrozen = true;
  markDiscovered(state, 'cresgarurumon');
  screen = 'quest';
  questVer = 1;
  save(); updateSidePanel();
  showToast('✨ 已就緒！點擊手錶螢幕左下「✨ 執行合體!」即可合體奧米加獸 Alter-S！');
};

// Main animation + 1s real-time tick loop
setInterval(() => {
  frameTick += 1;
  if (!state.active.isFrozen && !state.active.isSleeping && state.active.stage > 0) {
    paceX += paceDir * 6;
    if (paceX > 36) paceDir = -1;
    if (paceX < -36) paceDir = 1;
  }
  simNow += 500;
  const ev = tickTime(state, simNow);
  if (ev.length) {
    save();
    showToast('✨ ' + ev.map((x) => x.speciesId ? getSpecies(x.speciesId).nameZh + ' 進化/孵化！' : x.reason || x.type).join(' '));
  }
  updateSidePanel();
}, 500);

function rafLoop() {
  if (screen === 'train' && trainState && trainState.mode === 'v2' && !trainState.done) {
    trainState.pct += trainState.dir * 2.6;
    if (trainState.pct >= 100) { trainState.pct = 100; trainState.dir = -1; }
    if (trainState.pct <= 0) { trainState.pct = 0; trainState.dir = 1; }
  }
  if (viewMode === 'app') renderApp();
  else renderWatchface(viewMode === 'aod');
  requestAnimationFrame(rafLoop);
}

updateSidePanel();
rafLoop();
  </script>
</body>
</html>
`;

const simDir = path.join(root, 'simulator');
const docsDir = path.join(root, 'docs');
fs.mkdirSync(simDir, { recursive: true });
fs.mkdirSync(docsDir, { recursive: true });
fs.writeFileSync(path.join(simDir, 'index.html'), html, 'utf8');
fs.writeFileSync(path.join(docsDir, 'simulator.html'), html, 'utf8');
console.log(`Built DMC Ver.1 & Ver.2 simulator (${(html.length / 1024).toFixed(1)} KB) -> simulator/index.html & docs/simulator.html`);
