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

import { STAGE_NAMES, ATTR_NAMES, ATTR_COLORS, SPECIES, SPECIES_ORDER } from '../shared/species.js';
import { ZONES } from '../shared/zones.js';
import { PALETTE, SPRITES, ICONS } from '../shared/sprites_data.js';

const engineCode = stripModuleKeywords(
  fs.readFileSync(path.join(root, 'shared', 'engine.js'), 'utf8')
);
const speciesHelpers = `
const STAGE_NAMES = ${JSON.stringify(STAGE_NAMES)};
const ATTR_NAMES = ${JSON.stringify(ATTR_NAMES)};
const ATTR_COLORS = ${JSON.stringify(ATTR_COLORS)};
const SPECIES = ${JSON.stringify(SPECIES)};
const SPECIES_ORDER = ${JSON.stringify(SPECIES_ORDER)};
function getSpecies(id) { return SPECIES[id] || SPECIES.egg_flame; }
function getAttrMultiplier(a, b) {
  if (!a || !b || a === 'FREE' || b === 'FREE') return 1.0;
  if ((a==='VACCINE'&&b==='VIRUS')||(a==='VIRUS'&&b==='DATA')||(a==='DATA'&&b==='VACCINE')) return 1.25;
  if ((a==='VIRUS'&&b==='VACCINE')||(a==='DATA'&&b==='VIRUS')||(a==='VACCINE'&&b==='DATA')) return 0.85;
  return 1.0;
}
const ZONES = ${JSON.stringify(ZONES)};
function getZone(i) { return ZONES[Math.max(0, Math.min(ZONES.length - 1, i || 0))]; }
const PALETTE = ${JSON.stringify(PALETTE)};
const SPRITES = ${JSON.stringify(SPRITES)};
const ICONS = ${JSON.stringify(ICONS)};
`;

const html = `<!DOCTYPE html>
<html lang="zh-HK">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>Amazfit T-Rex 3 彩屏暴龍機模擬器</title>
  <script src="https://www.gstatic.com/antigravity/web/dev/tailwindcss.min.js"></script>
  <style>
    @keyframes shakeWatch {
      0%, 100% { transform: translate(0, 0) rotate(0deg); }
      20% { transform: translate(-6px, 3px) rotate(-2.5deg); }
      40% { transform: translate(7px, -3px) rotate(2.5deg); }
      60% { transform: translate(-5px, -2px) rotate(-1.5deg); }
      80% { transform: translate(5px, 2px) rotate(1.5deg); }
    }
    .watch-shaking { animation: shakeWatch 0.28s ease-in-out; }
    .watch-shell {
      position: relative;
      width: 348px;
      height: 368px;
      display: flex;
      align-items: center;
      justify-content: center;
      user-select: none;
    }
    @media (min-width: 460px) {
      .watch-shell { width: 396px; height: 416px; }
    }
    .trex-bezel {
      position: relative;
      width: 312px;
      height: 312px;
      background: linear-gradient(145deg, #272b34 0%, #111318 65%, #1e222b 100%);
      clip-path: polygon(29% 0%, 71% 0%, 100% 29%, 100% 71%, 71% 100%, 29% 100%, 0% 71%, 0% 29%);
      box-shadow: 0 18px 40px rgba(0,0,0,0.65), inset 0 2px 4px rgba(255,255,255,0.14);
      display: flex;
      align-items: center;
      justify-content: center;
    }
    @media (min-width: 460px) {
      .trex-bezel { width: 356px; height: 356px; }
    }
    .trex-inner-ring {
      width: 280px;
      height: 280px;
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
      .trex-inner-ring { width: 320px; height: 320px; }
    }
    #amoled {
      width: 268px;
      height: 268px;
      border-radius: 9999px;
      background: #000000;
      cursor: pointer;
      touch-action: manipulation;
      image-rendering: pixelated;
    }
    @media (min-width: 460px) {
      #amoled { width: 308px; height: 308px; }
    }
    .hw-btn {
      position: absolute;
      z-index: 2;
      background: linear-gradient(145deg, #3b4250, #1f232b);
      border: 1px solid #4b5563;
      color: #e2e8f0;
      font-size: 11px;
      font-weight: 700;
      letter-spacing: 0.04em;
      padding: 6px 10px;
      border-radius: 8px;
      box-shadow: 0 3px 8px rgba(0,0,0,0.45);
      cursor: pointer;
      transition: transform 0.08s ease, background 0.1s ease;
    }
    .hw-btn:hover { background: linear-gradient(145deg, #4b5563, #272c36); }
    .hw-btn:active { transform: scale(0.92); background: #0284c7; border-color: #38bdf8; }
    .hw-btn-sel { border-color: #f97316; color: #ffedd5; }
    .hw-up { left: 0px; top: 68px; }
    .hw-down { left: 0px; bottom: 68px; }
    .hw-sel { right: 0px; top: 68px; }
    .hw-back { right: 0px; bottom: 68px; }
  </style>
</head>
<body class="bg-[var(--background)] text-[var(--foreground)] antialiased min-h-screen">
  <div class="max-w-5xl mx-auto px-3 sm:px-6 py-4 space-y-4">
    <!-- Top Header & Mode Switcher -->
    <div class="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-[var(--border)]">
      <div>
        <h1 class="text-lg sm:text-xl font-bold tracking-tight">🦖 Amazfit T-Rex 3 彩屏暴龍機模擬器</h1>
        <p class="text-xs text-[var(--muted-foreground)]">Zepp OS 實機同步邏輯 • DMC 彩屏育成 + D-2 計步冒險 • 支援觸控與實體 4 掣</p>
      </div>
      <div class="flex items-center gap-1.5 bg-[var(--card)] border border-[var(--border)] p-1 rounded-xl text-xs">
        <button data-mode="app" class="mode-tab px-3 py-1.5 rounded-lg font-semibold bg-[var(--primary)] text-[var(--primary-foreground)]">暴龍機 App</button>
        <button data-mode="watchface" class="mode-tab px-3 py-1.5 rounded-lg font-semibold text-[var(--muted-foreground)]">互動錶面</button>
        <button data-mode="aod" class="mode-tab px-3 py-1.5 rounded-lg font-semibold text-[var(--muted-foreground)]">熄屏 AOD</button>
      </div>
    </div>

    <!-- Main Responsive Grid -->
    <div class="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
      <!-- Watch Hardware Column -->
      <div class="lg:col-span-6 flex flex-col items-center gap-3">
        <div id="watchBox" class="watch-shell">
          <button id="btnUp" class="hw-btn hw-up" title="UP (W / ↑)">UP ↑</button>
          <button id="btnDown" class="hw-btn hw-down" title="DOWN (S / ↓)">DN ↓</button>
          <button id="btnSel" class="hw-btn hw-sel hw-btn-sel" title="SEL (Enter / Space)">SEL ●</button>
          <button id="btnBack" class="hw-btn hw-back" title="BACK (Esc / Backspace)">BCK ↩</button>
          <div class="trex-bezel">
            <div class="trex-inner-ring">
              <canvas id="amoled" width="480" height="480"></canvas>
            </div>
          </div>
        </div>
        <div class="flex flex-wrap items-center justify-center gap-2 text-xs text-[var(--muted-foreground)]">
          <span>鍵盤快捷鍵：<kbd class="px-1.5 py-0.5 rounded bg-[var(--card)] border border-[var(--border)]">↑</kbd> <kbd class="px-1.5 py-0.5 rounded bg-[var(--card)] border border-[var(--border)]">↓</kbd> <kbd class="px-1.5 py-0.5 rounded bg-[var(--card)] border border-[var(--border)]">Enter/Space</kbd> <kbd class="px-1.5 py-0.5 rounded bg-[var(--card)] border border-[var(--border)]">Esc</kbd></span>
        </div>
        <div id="liveBanner" class="w-full max-w-sm text-center text-xs px-3 py-2 rounded-xl bg-[var(--card)] border border-[var(--border)] font-medium">
          準備就緒 — 按 SEL 或輕觸畫面中間隻蛋孵蛋！
        </div>
      </div>

      <!-- Hardware Control Panel Column -->
      <div class="lg:col-span-6 space-y-3">
        <!-- Sensor & Action Sim -->
        <div class="bg-[var(--card)] border border-[var(--border)] rounded-2xl p-4 space-y-3">
          <div class="flex items-center justify-between">
            <h2 class="text-sm font-bold">⌚ T-Rex 3 硬件感應模擬器</h2>
            <button id="btnSfx" class="text-xs px-2.5 py-1 rounded-lg border border-[var(--border)] bg-[var(--background)] font-medium">🔇 音效：關</button>
          </div>

          <div class="grid grid-cols-3 gap-2 text-xs">
            <button id="walk100" class="py-2 rounded-xl bg-[var(--background)] border border-[var(--border)] font-semibold hover:opacity-80">+100 步</button>
            <button id="walk500" class="py-2 rounded-xl bg-[var(--background)] border border-[var(--border)] font-semibold hover:opacity-80">+500 步</button>
            <button id="walk1000" class="py-2 rounded-xl bg-[var(--background)] border border-[var(--border)] font-semibold hover:opacity-80">+1000 步</button>
          </div>

          <div class="grid grid-cols-2 gap-2 text-xs">
            <button id="btnShake" class="py-2.5 rounded-xl bg-[var(--primary)] text-[var(--primary-foreground)] font-bold hover:opacity-90">🫨 搖晃手錶 (Shake)</button>
            <button id="btnEncounter" class="py-2.5 rounded-xl bg-[var(--background)] border border-[var(--border)] font-semibold hover:opacity-80">⚔ 觸發隨機遇敵</button>
          </div>

          <div class="space-y-1">
            <div class="text-xs text-[var(--muted-foreground)]">離線時間流逝測試（模擬收起手錶後再打開）</div>
            <div class="grid grid-cols-3 gap-2 text-xs">
              <button id="time1h" class="py-1.5 rounded-lg bg-[var(--background)] border border-[var(--border)] font-medium">+1 小時</button>
              <button id="time6h" class="py-1.5 rounded-lg bg-[var(--background)] border border-[var(--border)] font-medium">+6 小時</button>
              <button id="time18h" class="py-1.5 rounded-lg bg-[var(--background)] border border-[var(--border)] font-medium">+18 小時</button>
            </div>
          </div>

          <div class="flex items-center gap-3 text-xs pt-1">
            <span class="text-[var(--muted-foreground)] whitespace-nowrap">心率模擬</span>
            <input id="hrSlider" type="range" min="55" max="185" value="72" class="flex-1 accent-[var(--primary)]" />
            <span id="hrReadout" class="font-mono font-bold tabular-nums w-16 text-right">72 BPM</span>
          </div>

          <div class="flex items-center justify-between pt-2 border-t border-[var(--border)] text-xs">
            <button id="btnReset" class="px-3 py-1.5 rounded-lg border border-[var(--border)] text-[var(--error)] font-semibold">重置存檔</button>
            <span id="dexBadge" class="text-[var(--muted-foreground)] font-mono">圖鑑 1/22</span>
          </div>
        </div>

        <!-- Status & Evolution Guide -->
        <details open class="bg-[var(--card)] border border-[var(--border)] rounded-2xl p-4 space-y-2.5">
          <summary class="text-sm font-bold cursor-pointer select-none">📊 狀態與進化路線攻略</summary>
          <div id="statsPanel" class="text-xs space-y-2 pt-2"></div>
        </details>
      </div>
    </div>
  </div>

<script>
// === Shared Modules (auto-embedded by scripts/build_simulator.mjs) ===
${speciesHelpers}
${engineCode}

// === Simulator Runtime ===
const SAVE_KEY = 'trex3_digivice_sim_v1';
const ACTIONS = [
  { id: 'status', label: '狀態', icon: 'icon_status', x: 102, y: 92 },
  { id: 'feed', label: '餵食', icon: 'icon_feed', x: 174, y: 78 },
  { id: 'train', label: '訓練', icon: 'icon_train', x: 258, y: 78 },
  { id: 'adventure', label: '冒險', icon: 'icon_battle', x: 330, y: 92 },
  { id: 'clean', label: '清理', icon: 'icon_clean', x: 102, y: 344 },
  { id: 'heal', label: '醫治', icon: 'icon_heal', x: 174, y: 358 },
  { id: 'light', label: '燈光', icon: 'icon_light', x: 258, y: 358 },
  { id: 'dex', label: '圖鑑', icon: 'icon_dex', x: 330, y: 344 },
];

const canvas = document.getElementById('amoled');
const ctx = canvas.getContext('2d');
const watchBox = document.getElementById('watchBox');
const liveBanner = document.getElementById('liveBanner');

let simMode = 'app'; // 'app' | 'watchface' | 'aod'
let page = 'home'; // 'home' | 'feed' | 'status' | 'rebirth' | 'train' | 'adventure' | 'battle' | 'dex'
let cursor = 1;
let subCursor = 0;
let viewZone = 0;
let dexIdx = 0;
let frame = 0;
let paceOffset = 0;
let paceDir = 1;
let sfxEnabled = false;
let audioCtx = null;

// Training / Battle transient state
let trainActive = false, trainDone = false, trainPower = 0, trainTime = 4.0, trainMsg = '搖錶或連撳集氣！';
let battle = null, bPhase = 'charge', bCharge = 0, bTime = 4.0, bMsg = '', bProjStep = 0;
let toastMsg = '', toastTicks = 0;
let watchBattery = 88;
let hitBoxes = [];

function loadSimState() {
  try {
    const raw = localStorage.getItem(SAVE_KEY);
    if (raw) return hydrateState(JSON.parse(raw), Date.now());
  } catch (e) {}
  return createInitialState('egg_flame', Date.now(), 0);
}

let st = loadSimState();
applyOfflineTime(st, Date.now());
viewZone = st.currentZone;

function saveSimState() {
  try { localStorage.setItem(SAVE_KEY, JSON.stringify(st)); } catch (e) {}
  renderStatsPanel();
}

function setBanner(msg) {
  liveBanner.textContent = msg;
}

function toast(msg) {
  toastMsg = msg;
  toastTicks = 6;
  setBanner(msg);
}

function beep(freq = 880, dur = 0.06, type = 'square') {
  if (!sfxEnabled) return;
  try {
    if (!audioCtx) audioCtx = new (window.AudioContext || window.webkitAudioContext)();
    const osc = audioCtx.createOscillator();
    const gain = audioCtx.createGain();
    osc.type = type;
    osc.frequency.value = freq;
    gain.gain.value = 0.06;
    osc.connect(gain);
    gain.connect(audioCtx.destination);
    osc.start();
    osc.stop(audioCtx.currentTime + dur);
  } catch (e) {}
}

function drawGrid(grid, x, y, scale, opts = {}) {
  const flipX = Boolean(opts.flipX);
  const aodColor = opts.aodColor || null;
  const h = grid.length;
  const w = grid[0].length;
  for (let r = 0; r < h; r++) {
    const row = grid[r];
    for (let c = 0; c < w; c++) {
      const ch = row[flipX ? w - 1 - c : c];
      if (ch === '.') continue;
      if (aodColor) {
        // Draw sparse outline only for AOD
        const edge =
          r === 0 || r === h - 1 || c === 0 || c === w - 1 ||
          grid[r - 1][c] === '.' || grid[r + 1][c] === '.' ||
          grid[r][c - 1] === '.' || grid[r][c + 1] === '.';
        if (!edge) continue;
        ctx.fillStyle = aodColor;
        ctx.strokeStyle = aodColor;
        ctx.lineWidth = 1.5;
        ctx.strokeRect(x + c * scale + 1, y + r * scale + 1, scale - 2, scale - 2);
      } else {
        const col = PALETTE[ch];
        if (!col) continue;
        ctx.fillStyle = col;
        ctx.fillRect(x + c * scale, y + r * scale, scale, scale);
      }
    }
  }
}

function addHit(x, y, w, h, fn) {
  hitBoxes.push({ x, y, w, h, fn });
}

function drawRoundRect(x, y, w, h, r, fill, stroke, lw = 2) {
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, r);
  if (fill) { ctx.fillStyle = fill; ctx.fill(); }
  if (stroke) { ctx.strokeStyle = stroke; ctx.lineWidth = lw; ctx.stroke(); }
}

function drawText(txt, x, y, size, color, align = 'center', maxW = 360) {
  ctx.fillStyle = color;
  ctx.font = 'bold ' + size + 'px "PingFang HK", "Noto Sans TC", system-ui, sans-serif';
  ctx.textAlign = align;
  ctx.textBaseline = 'middle';
  ctx.fillText(txt, x, y, maxW);
}

function drawArcZepp(cx, cy, radius, startDeg, endDeg, lineWidth, color, pct) {
  const sRad = ((startDeg - 90) * Math.PI) / 180;
  const eRad = ((endDeg - 90) * Math.PI) / 180;
  ctx.beginPath();
  ctx.lineWidth = lineWidth;
  ctx.strokeStyle = '#1f2937';
  ctx.lineCap = 'round';
  let span = endDeg - startDeg;
  const anticlockwise = span < 0;
  ctx.arc(cx, cy, radius, sRad, eRad, anticlockwise);
  ctx.stroke();

  if (pct > 0) {
    const pRad = sRad + ((eRad - sRad) * Math.min(100, pct)) / 100;
    ctx.beginPath();
    ctx.lineWidth = lineWidth;
    ctx.strokeStyle = color;
    ctx.lineCap = 'round';
    ctx.arc(cx, cy, radius, sRad, pRad, anticlockwise);
    ctx.stroke();
  }
}

function drawBgBezel(kind) {
  ctx.clearRect(0, 0, 480, 480);
  ctx.fillStyle = '#000000';
  ctx.fillRect(0, 0, 480, 480);
  if (kind === 'aod') return;

  ctx.strokeStyle = '#2a2a2a';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.arc(240, 240, 234, 0, Math.PI * 2);
  ctx.stroke();

  if (kind === 'app') {
    drawRoundRect(88, 144, 304, 180, 24, '#0c0c0c', '#2a2a2a', 2);
    ctx.strokeStyle = '#00b4d8';
    ctx.lineWidth = 2;
    [[102,158,1,1],[378,158,-1,1],[102,310,1,-1],[378,310,-1,-1]].forEach(([bx,by,sx,sy]) => {
      ctx.beginPath();
      ctx.moveTo(bx + sx * 14, by); ctx.lineTo(bx, by); ctx.lineTo(bx, by + sy * 14);
      ctx.stroke();
    });
    ctx.strokeStyle = '#202020';
    ctx.beginPath(); ctx.moveTo(112, 294); ctx.lineTo(368, 294); ctx.stroke();
  } else if (kind === 'battle') {
    drawRoundRect(46, 134, 388, 164, 20, '#0a0a0a', '#383838', 2);
    ctx.strokeStyle = '#303030';
    ctx.beginPath(); ctx.moveTo(62, 266); ctx.lineTo(418, 266); ctx.stroke();
  } else if (kind === 'wf') {
    drawRoundRect(120, 152, 240, 162, 28, '#0a0a0a', '#2a2a2a', 2);
    ctx.strokeStyle = '#222222';
    ctx.beginPath(); ctx.moveTo(144, 292); ctx.lineTo(336, 292); ctx.stroke();
  }
}

function getProjIcon(attr) {
  if (attr === 'VACCINE') return 'proj_fire';
  if (attr === 'DATA') return 'proj_ice';
  if (attr === 'VIRUS') return 'proj_dark';
  return 'proj_holy';
}

function renderWatchface(isAod) {
  drawBgBezel(isAod ? 'aod' : 'wf');
  const now = new Date();
  const hh = String(now.getHours()).padStart(2, '0');
  const mm = String(now.getMinutes()).padStart(2, '0');
  const sp = getSpecies(st.speciesId);
  const zone = getZone(st.currentZone);

  if (isAod) {
    ctx.fillStyle = '#bcbcbc';
    ctx.font = 'bold 58px monospace';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.strokeStyle = '#bcbcbc';
    ctx.lineWidth = 2;
    ctx.strokeText(hh + ':' + mm, 240, 88);
    drawGrid(SPRITES[st.speciesId][0], 192, 178, 6, { aodColor: '#9e9e9e' });
    drawText('AOD 低功耗 (<3% OPR)', 240, 344, 15, '#525252');
    return;
  }

  const stepPct = Math.min(100, Math.round((st.zoneSteps / zone.stepsRequired) * 100));
  drawArcZepp(240, 240, 224, 222, 318, 8, '#00e5ff', stepPct);
  drawArcZepp(240, 240, 224, 138, 42, 8, watchBattery <= 20 ? '#f43f5e' : '#4ade80', watchBattery);

  ctx.fillStyle = '#f8fafc';
  ctx.font = 'bold 60px monospace';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(hh + ':' + mm, 240, 86);
  drawText((now.getMonth() + 1) + '月' + now.getDate() + '日', 240, 128, 19, '#94a3b8');

  drawGrid(SPRITES[st.speciesId][frame], 176, 164, 8);
  addHit(138, 152, 204, 162, () => {
    setSimMode('app');
    page = 'home';
    toast('已從錶面直接啟動暴龍機！');
    render();
  });

  if (st.isSick) drawGrid(ICONS.sick, 318, 162, 2);
  else if (st.isSleeping) drawGrid(ICONS.zzz, 318, 162, 2);
  else if (st.careAlert || st.evoReadyTarget) drawGrid(ICONS.alert, 318, 162, 2);
  if (st.poopCount > 0) drawGrid(ICONS.poop, 130, 256, 2);

  drawText(sp.nameZh + ' · ' + STAGE_NAMES[sp.stage] + '  飽' + st.hunger + ' 力' + st.strength, 240, 336, 20, '#fde047');
  drawText('步 ' + st.totalSteps + '   ♥ ' + st.heartRate + '   電 ' + watchBattery + '%', 240, 372, 19, '#e2e8f0');
  const ztxt = st.evoReadyTarget
    ? '★ 可進化！點擊暴龍開啟 ★'
    : st.pendingEncounter
    ? '! 發現敵人・點擊對戰 !'
    : zone.nameZh + ' ' + st.zoneSteps + '/' + zone.stepsRequired + ' (點擊啟動)';
  drawText(ztxt, 240, 408, 17, '#38bdf8');
}

function renderHome() {
  drawBgBezel('app');
  const sp = getSpecies(st.speciesId);
  const zone = getZone(st.currentZone);
  const now = new Date();
  const hh = String(now.getHours()).padStart(2, '0');
  const mm = String(now.getMinutes()).padStart(2, '0');
  drawText(hh + ':' + mm + '   ' + st.totalSteps + '步   ♥' + st.heartRate, 240, 46, 18, '#94a3b8');

  const act = ACTIONS[cursor];
  drawRoundRect(act.x - 4, act.y - 4, 56, 56, 12, 'rgba(0,229,255,0.12)', '#00e5ff', 3);

  ACTIONS.forEach((a, idx) => {
    drawGrid(ICONS[a.icon], a.x, a.y, 3);
    addHit(a.x - 4, a.y - 4, 56, 56, () => {
      cursor = idx;
      beep(660, 0.04);
      executeAction(a.id);
    });
  });

  if (!st.alive) {
    drawRoundRect(118, 144, 244, 32, 14, '#dc2626', null);
    drawText('已返回數碼界・點此重生', 240, 160, 17, '#ffffff');
    addHit(118, 144, 244, 32, () => { page = 'rebirth'; render(); });
  } else if (st.evoReadyTarget) {
    drawRoundRect(118, 144, 244, 32, 14, '#eab308', null);
    drawText('★ 可進化！點擊進化 ★', 240, 160, 18, '#000000');
    addHit(118, 144, 244, 32, () => {
      const r = triggerEvolution(st, Date.now());
      saveSimState();
      beep(1175, 0.14);
      toast(r.msgZh);
      render();
    });
  } else if (st.pendingEncounter) {
    drawRoundRect(118, 144, 244, 32, 14, '#d97706', null);
    const bt = st.pendingEncounter.type === 'boss' ? '! ' + zone.nameZh + ' BOSS !' : '! 遇敵訊號・點擊對戰 !';
    drawText(bt, 240, 160, 18, '#000000');
    addHit(118, 144, 244, 32, () => startBattle(st.pendingEncounter.type, st.pendingEncounter.enemyId));
  } else {
    drawText(sp.nameZh + ' · ' + STAGE_NAMES[sp.stage], 240, 160, 21, '#f8fafc');
  }

  drawGrid(SPRITES[st.speciesId][frame], 176 + paceOffset, 176, 8);
  addHit(140, 176, 200, 128, () => onCenterTap());

  if (st.isSick) drawGrid(ICONS.sick, 312, 184, 3);
  else if (st.isSleeping) drawGrid(ICONS.zzz, 312, 184, 3);
  else if (st.careAlert) drawGrid(ICONS.alert, 312, 184, 3);

  const poopPos = [[104, 258], [340, 258], [104, 222], [340, 222]];
  for (let i = 0; i < st.poopCount && i < 4; i++) {
    drawGrid(ICONS.poop, poopPos[i][0], poopPos[i][1], 2);
  }

  const hBar = '●'.repeat(st.hunger) + '○'.repeat(4 - st.hunger);
  const sBar = '◆'.repeat(st.strength) + '◇'.repeat(4 - st.strength);
  drawText('飽食 ' + hBar + '   活力 ' + sBar, 240, 308, 17, '#38bdf8');
  drawText(toastMsg || ('[ ' + act.label + ' ]  SEL 確定'), 240, 428, 18, '#fde047', 'center', 290);
}

function renderFeed() {
  drawBgBezel('app');
  drawText('餵食選擇', 240, 62, 26, '#fde047');
  drawText('飽食 ' + st.hunger + '/4   活力 ' + st.strength + '/4   體重 ' + st.weight + 'G', 240, 102, 18, '#94a3b8');

  drawGrid(ICONS.meat, 106, 158, 3);
  drawRoundRect(164, 148, 220, 66, 16, subCursor === 0 ? '#d97706' : '#92400e', subCursor === 0 ? '#fde047' : null, 3);
  drawText('烤肉 (飽食+1)', 274, 181, 21, '#ffffff');
  addHit(164, 148, 220, 66, () => { subCursor = 0; doFeed(0); });

  drawGrid(ICONS.protein, 106, 248, 3);
  drawRoundRect(164, 238, 220, 66, 16, subCursor === 1 ? '#2563eb' : '#1e3a8a', subCursor === 1 ? '#fde047' : null, 3);
  drawText('維他命 (活力+1)', 274, 271, 21, '#ffffff');
  addHit(164, 238, 220, 66, () => { subCursor = 1; doFeed(1); });

  drawText(toastMsg || 'UP/DN 選擇・SEL 確定', 240, 342, 18, '#4ade80');
  drawRoundRect(165, 378, 150, 46, 14, '#334155', null);
  drawText('返回', 240, 401, 19, '#ffffff');
  addHit(165, 378, 150, 46, () => { page = 'home'; toastMsg = ''; render(); });
}

function renderStatus() {
  drawBgBezel('app');
  const sp = getSpecies(st.speciesId);
  const rate = st.totalBattles > 0 ? Math.round((st.totalWins / st.totalBattles) * 100) : 0;
  const hint = sp.evolutions.length > 0 ? sp.evolutions[0].hintZh : '已達究極體！';
  drawGrid(SPRITES[sp.id][0], 192, 34, 6);
  drawText(sp.nameZh + ' (' + ATTR_NAMES[sp.attr] + ')', 240, 148, 24, '#f8fafc');
  const lines = [
    '階段：' + STAGE_NAMES[sp.stage] + '   年齡：' + formatAgeText(st.ageMinutes),
    '飽食：' + st.hunger + '/4   活力：' + st.strength + '/4   體重：' + st.weight + 'G',
    'DP：' + st.dp + '/' + st.maxDp + '   努力：' + st.effort + '   本階失誤：' + st.stageMistakes,
    '戰績：' + st.totalWins + '勝/' + st.totalBattles + '戰 (' + rate + '%)',
    '總步數：' + st.totalSteps + ' 步',
    '進化：' + hint,
  ];
  lines.forEach((l, i) => drawText(l, 240, 186 + i * 28, 17, '#e2e8f0', 'center', 360));

  drawRoundRect(92, 374, 140, 48, 14, '#991b1b', null);
  drawText('重生換蛋', 162, 398, 18, '#ffffff');
  addHit(92, 374, 140, 48, () => { page = 'rebirth'; render(); });

  drawRoundRect(248, 374, 140, 48, 14, '#334155', null);
  drawText('返回', 318, 398, 18, '#ffffff');
  addHit(248, 374, 140, 48, () => { page = 'home'; render(); });
}

function renderRebirth() {
  drawBgBezel('app');
  drawText('選擇新數碼蛋', 240, 66, 25, '#fde047');
  drawText('將保留圖鑑與區域解鎖進度', 240, 102, 17, '#94a3b8');

  drawGrid(SPRITES.egg_flame[0], 86, 150, 8);
  drawRoundRect(78, 284, 144, 50, 14, '#c2410c', null);
  drawText('烈焰蛋', 150, 309, 20, '#ffffff');
  addHit(78, 150, 144, 184, () => {
    st = rebirth(st, 'egg_flame', Date.now()).state;
    saveSimState(); beep(880, 0.1); page = 'home'; toast('已換上烈焰數碼蛋！'); render();
  });

  drawGrid(SPRITES.egg_frost[0], 266, 150, 8);
  drawRoundRect(258, 284, 144, 50, 14, '#0284c7', null);
  drawText('冰晶蛋', 330, 309, 20, '#ffffff');
  addHit(258, 150, 144, 184, () => {
    st = rebirth(st, 'egg_frost', Date.now()).state;
    saveSimState(); beep(880, 0.1); page = 'home'; toast('已換上冰晶數碼蛋！'); render();
  });

  drawRoundRect(165, 374, 150, 46, 14, '#334155', null);
  drawText('取消', 240, 397, 19, '#ffffff');
  addHit(165, 374, 150, 46, () => { page = 'home'; render(); });
}

function renderTrain() {
  drawBgBezel('app');
  drawText('搖錶 / 連撳訓練', 240, 58, 24, '#38bdf8');
  drawGrid(SPRITES[st.speciesId][trainActive ? (Math.floor(trainTime * 10) % 2) : frame], 176, 118, 8);
  drawText(trainPower + '%', 240, 274, 34, '#fde047');

  drawRoundRect(80, 302, 320, 22, 11, '#1e293b', null);
  const col = trainPower >= 85 ? '#fde047' : trainPower >= 40 ? '#4ade80' : '#00e5ff';
  drawRoundRect(80, 302, Math.max(6, (trainPower / 100) * 320), 22, 11, col, null);

  drawText(trainMsg, 240, 348, 18, '#e2e8f0', 'center', 340);

  drawRoundRect(120, 374, 240, 54, 16, trainDone ? '#334155' : '#0284c7', null);
  drawText(trainDone ? '返回主畫面' : (trainActive ? '用力集氣！' : '開始訓練 / 集氣!'), 240, 401, 21, '#ffffff');
  addHit(120, 374, 240, 54, () => onTrainBoost(12));
}

function renderAdventure() {
  drawBgBezel('app');
  const zone = getZone(viewZone);
  const boss = getSpecies(zone.bossId);
  const unlocked = viewZone <= st.unlockedZone;
  const cleared = st.clearedBosses.includes(zone.id);
  const isCurrent = st.currentZone === zone.id;

  drawText('D-2 計步冒險地圖', 240, 52, 22, '#00e5ff');
  drawText((zone.id + 1) + '. ' + zone.nameZh + (cleared ? ' ★' : ''), 240, 96, 26, '#f8fafc');
  drawGrid(SPRITES[boss.id][0], 200, 120, 5, { flipX: true });

  drawRoundRect(62, 128, 56, 56, 28, '#1e293b', null);
  drawText('‹', 90, 156, 28, '#ffffff');
  addHit(62, 128, 56, 56, () => { viewZone = (viewZone + ZONES.length - 1) % ZONES.length; render(); });

  drawRoundRect(362, 128, 56, 56, 28, '#1e293b', null);
  drawText('›', 390, 156, 28, '#ffffff');
  addHit(362, 128, 56, 56, () => { viewZone = (viewZone + 1) % ZONES.length; render(); });

  if (!unlocked) {
    drawText('未解鎖・需擊敗上一區 BOSS', 240, 218, 18, '#94a3b8');
    drawRoundRect(90, 240, 300, 18, 9, '#1e293b', null);
    drawRoundRect(96, 274, 288, 52, 16, '#334155', null);
    drawText('尚未解鎖', 240, 300, 20, '#94a3b8');
  } else {
    const steps = isCurrent ? st.zoneSteps : 0;
    const pct = Math.min(100, Math.round((steps / zone.stepsRequired) * 100));
    drawText('步數 ' + steps + '/' + zone.stepsRequired + ' (' + pct + '%)  BOSS:' + boss.nameZh, 240, 218, 17, '#e2e8f0');
    drawRoundRect(90, 240, 300, 18, 9, '#1e293b', null);
    drawRoundRect(90, 240, Math.max(8, (pct / 100) * 300), 18, 9, '#' + zone.accentColor.toString(16).padStart(6, '0'), null);

    let btnTxt = '前往此區域';
    if (isCurrent && st.pendingEncounter) btnTxt = st.pendingEncounter.type === 'boss' ? '挑戰區域 BOSS!' : '迎接野生敵人!';
    else if (isCurrent && st.zoneSteps >= zone.stepsRequired) btnTxt = '立即挑戰 BOSS!';
    else if (isCurrent) btnTxt = '出發遇敵探索';

    drawRoundRect(96, 274, 288, 52, 16, '#d97706', null);
    drawText(btnTxt, 240, 300, 20, '#000000');
    addHit(96, 274, 288, 52, () => onAdvPrimary());
  }

  drawRoundRect(84, 340, 150, 48, 14, '#be123c', null);
  drawText('自由對戰', 159, 364, 18, '#ffffff');
  addHit(84, 340, 150, 48, () => {
    const sp = getSpecies(st.speciesId);
    if (!st.alive || sp.stage < 1) return toast('先孵化數碼蛋！');
    startBattle(sp.stage >= 5 ? 'arena_hard' : sp.stage >= 4 ? 'arena_normal' : 'arena_easy');
  });

  drawRoundRect(246, 340, 150, 48, 14, '#334155', null);
  drawText('返回', 321, 364, 18, '#ffffff');
  addHit(246, 340, 150, 48, () => { page = 'home'; render(); });
}

function renderBattle() {
  drawBgBezel('battle');
  if (!battle) { page = 'home'; return renderHome(); }
  drawText(battle.player.nameZh + ' ' + ATTR_NAMES[battle.player.attr], 56, 64, 17, '#38bdf8', 'left', 180);
  drawText(ATTR_NAMES[battle.enemy.attr] + ' ' + battle.enemy.nameZh, 424, 64, 17, '#fb7185', 'right', 180);

  drawRoundRect(56, 82, 164, 16, 8, '#1e293b', null);
  drawRoundRect(56, 82, Math.max(0, (battle.playerHp / battle.playerMaxHp) * 164), 16, 8, battle.playerHp / battle.playerMaxHp < 0.3 ? '#f97316' : '#4ade80', null);

  drawRoundRect(260, 82, 164, 16, 8, '#1e293b', null);
  drawRoundRect(260, 82, Math.max(0, (battle.enemyHp / battle.enemyMaxHp) * 164), 16, 8, '#f43f5e', null);

  drawText(bPhase === 'end' ? (battle.won ? '★ 勝利！ ★' : '戰敗…') : ('第 ' + battle.round + ' 回合'), 240, 114, 18, '#fde047');

  drawGrid(SPRITES[battle.player.id][frame], 88, 174, 5);
  drawGrid(SPRITES[battle.enemy.id][frame], 312, 174, 5, { flipX: true });
  if (bPhase === 'clash') {
    drawGrid(ICONS[getProjIcon(battle.player.attr)], 160 + bProjStep * 30, 190, 3);
  }

  drawText(bMsg, 240, 318, 18, '#f8fafc', 'center', 340);

  drawRoundRect(80, 342, 320, 18, 9, '#1e293b', null);
  const cCol = bCharge >= 100 ? '#fde047' : bCharge >= 60 ? '#f97316' : '#00e5ff';
  drawRoundRect(80, 342, Math.max(4, (bCharge / 100) * 320), 18, 9, cCol, null);

  drawRoundRect(118, 372, 244, 54, 16, bPhase === 'end' ? '#334155' : '#ea580c', null);
  drawText(bPhase === 'end' ? '返回' : (bCharge >= 100 ? '★ 爆氣發射! ★' : '集氣! (' + bCharge + '%)'), 240, 399, 21, '#ffffff');
  addHit(118, 372, 244, 54, () => onBattleBtn());
}

function renderDex() {
  drawBgBezel('app');
  const id = SPECIES_ORDER[dexIdx];
  const sp = getSpecies(id);
  const found = st.discovered.includes(id);

  drawText('圖鑑 ' + (dexIdx + 1) + '/' + SPECIES_ORDER.length + ' (已發現 ' + st.discovered.length + ')', 240, 48, 20, '#fde047');
  if (found) {
    drawGrid(SPRITES[sp.id][frame], 176, 74, 8);
    drawText(sp.nameZh + ' · ' + STAGE_NAMES[sp.stage], 240, 224, 24, '#f8fafc');
    const hint = sp.evolutions.length > 0 ? sp.evolutions[0].hintZh : '究極體終點';
    drawText('屬性：' + ATTR_NAMES[sp.attr] + '  必殺：' + sp.skillZh, 240, 260, 17, '#38bdf8');
    drawText('HP ' + sp.hp + '  攻 ' + sp.atk + '  防 ' + sp.def + '  速 ' + sp.spd, 240, 286, 17, '#e2e8f0');
    drawText(sp.descZh, 240, 316, 15, '#cbd5e1', 'center', 340);
    drawText('進化：' + hint, 240, 344, 15, '#fde047', 'center', 340);
  } else {
    drawText('?', 240, 140, 64, '#475569');
    drawText('??? · ' + STAGE_NAMES[sp.stage], 240, 224, 24, '#94a3b8');
    drawText('尚未遇見或培育出此數碼獸', 240, 276, 17, '#64748b');
    drawText('多行路冒險或試唔同失誤次數解鎖！', 240, 306, 16, '#64748b');
  }

  drawRoundRect(78, 374, 96, 46, 14, '#1e293b', null);
  drawText('上一隻', 126, 397, 17, '#ffffff');
  addHit(78, 374, 96, 46, () => { dexIdx = (dexIdx + SPECIES_ORDER.length - 1) % SPECIES_ORDER.length; render(); });

  drawRoundRect(192, 374, 96, 46, 14, '#334155', null);
  drawText('返回', 240, 397, 17, '#ffffff');
  addHit(192, 374, 96, 46, () => { page = 'home'; render(); });

  drawRoundRect(306, 374, 96, 46, 14, '#1e293b', null);
  drawText('下一隻', 354, 397, 17, '#ffffff');
  addHit(306, 374, 96, 46, () => { dexIdx = (dexIdx + 1) % SPECIES_ORDER.length; render(); });
}

function render() {
  hitBoxes = [];
  if (simMode === 'watchface') renderWatchface(false);
  else if (simMode === 'aod') renderWatchface(true);
  else if (page === 'feed') renderFeed();
  else if (page === 'status') renderStatus();
  else if (page === 'rebirth') renderRebirth();
  else if (page === 'train') renderTrain();
  else if (page === 'adventure') renderAdventure();
  else if (page === 'battle') renderBattle();
  else if (page === 'dex') renderDex();
  else renderHome();
}

function renderStatsPanel() {
  const sp = getSpecies(st.speciesId);
  const zone = getZone(st.currentZone);
  document.getElementById('dexBadge').textContent = '圖鑑 ' + st.discovered.length + '/' + SPECIES_ORDER.length;
  const evoRows = sp.evolutions.length
    ? sp.evolutions.map((e) => {
        const t = getSpecies(e.targetId);
        return '<li class="flex justify-between gap-2"><span>→ <strong>' + t.nameZh + '</strong></span><span class="text-[var(--muted-foreground)] text-right">' + e.hintZh + '</span></li>';
      }).join('')
    : '<li class="text-[var(--muted-foreground)]">已達最終究極體！可自由挑戰終極聖殿或換蛋重玩。</li>';

  document.getElementById('statsPanel').innerHTML =
    '<div class="grid grid-cols-2 gap-2">' +
      '<div class="p-2 rounded-lg bg-[var(--background)] border border-[var(--border)]">夥伴：<strong>' + sp.nameZh + '</strong> (' + STAGE_NAMES[sp.stage] + ')</div>' +
      '<div class="p-2 rounded-lg bg-[var(--background)] border border-[var(--border)]">屬性：<strong>' + ATTR_NAMES[sp.attr] + '</strong></div>' +
      '<div class="p-2 rounded-lg bg-[var(--background)] border border-[var(--border)]">飽食 <strong>' + st.hunger + '/4</strong> • 活力 <strong>' + st.strength + '/4</strong></div>' +
      '<div class="p-2 rounded-lg bg-[var(--background)] border border-[var(--border)]">本階訓練 <strong>' + st.stageTrain + '</strong> • 失誤 <strong>' + st.stageMistakes + '</strong></div>' +
      '<div class="p-2 rounded-lg bg-[var(--background)] border border-[var(--border)]">戰績 <strong>' + st.totalWins + '/' + st.totalBattles + '</strong> • 努力 <strong>' + st.effort + '</strong></div>' +
      '<div class="p-2 rounded-lg bg-[var(--background)] border border-[var(--border)]">' + zone.nameZh + ' <strong>' + st.zoneSteps + '/' + zone.stepsRequired + '</strong></div>' +
    '</div>' +
    '<div class="pt-1 border-t border-[var(--border)]"><div class="font-semibold mb-1">進化分支條件（還需進化時間 ' + Math.max(0, sp.evoMinutes - st.stageMinutes) + ' 分，每 500 步加速 15 分）：</div><ul class="space-y-1">' + evoRows + '</ul></div>';
}

// === Actions ===
function onCenterTap() {
  const sp = getSpecies(st.speciesId);
  if (!st.alive) { page = 'rebirth'; return render(); }
  if (sp.stage === 0) {
    const r = hatchEgg(st, Date.now());
    saveSimState(); beep(1046, 0.12); toast(r.msgZh); return render();
  }
  if (st.evoReadyTarget) {
    const r = triggerEvolution(st, Date.now());
    saveSimState(); beep(1175, 0.15); toast(r.msgZh); return render();
  }
  if (st.pendingEncounter) {
    return startBattle(st.pendingEncounter.type, st.pendingEncounter.enemyId);
  }
  beep(784, 0.05); toast(sp.nameZh + ' 開心搖尾！'); render();
}

function executeAction(id) {
  toastMsg = '';
  if (id === 'status') { page = 'status'; return render(); }
  if (id === 'feed') { subCursor = 0; page = 'feed'; return render(); }
  if (id === 'train') {
    trainActive = false; trainDone = false; trainPower = 0; trainTime = 4.0;
    trainMsg = '搖晃手錶或連撳集氣！';
    page = 'train'; return render();
  }
  if (id === 'adventure') { viewZone = st.currentZone; page = 'adventure'; return render(); }
  if (id === 'dex') { dexIdx = Math.max(0, SPECIES_ORDER.indexOf(st.speciesId)); page = 'dex'; return render(); }
  if (id === 'clean') {
    const r = cleanPoop(st); saveSimState(); beep(r.ok ? 988 : 330, 0.07); toast(r.msgZh); return render();
  }
  if (id === 'heal') {
    const r = healPet(st); saveSimState(); beep(r.ok ? 1046 : 330, 0.07); toast(r.msgZh); return render();
  }
  if (id === 'light') {
    const r = toggleLights(st, Date.now()); saveSimState(); beep(523, 0.06); toast(r.msgZh); return render();
  }
}

function doFeed(idx) {
  const r = idx === 0 ? feedMeat(st) : feedProtein(st);
  saveSimState(); beep(r.ok ? 880 : 300, 0.07); toast(r.msgZh); render();
}

function onTrainBoost(amount) {
  if (trainDone) { page = 'home'; toastMsg = ''; return render(); }
  if (!trainActive) { trainActive = true; trainTime = 4.0; trainPower = 0; }
  trainPower = Math.min(100, trainPower + amount);
  beep(500 + trainPower * 6, 0.04);
  if (trainPower >= 100) finishTrain();
  render();
}

function finishTrain() {
  if (trainDone) return;
  trainDone = true;
  trainActive = false;
  const r = completeTraining(st, trainPower);
  saveSimState();
  beep(r.success ? 1175 : 280, 0.14);
  trainMsg = r.msgZh;
  setBanner(r.msgZh);
  render();
}

function onAdvPrimary() {
  const zone = getZone(viewZone);
  if (viewZone > st.unlockedZone) return toast('未解鎖！');
  if (st.currentZone !== viewZone) {
    const r = selectZone(st, viewZone);
    saveSimState(); toast(r.msgZh); return render();
  }
  const sp = getSpecies(st.speciesId);
  if (!st.alive || sp.stage < 1) return toast('先孵化數碼蛋！');
  if (st.pendingEncounter) return startBattle(st.pendingEncounter.type, st.pendingEncounter.enemyId);
  if (st.zoneSteps >= zone.stepsRequired) return startBattle('boss', zone.bossId);
  return startBattle('wild');
}

function startBattle(mode, enemyId = null) {
  battle = createBattle(st, mode, enemyId);
  bPhase = 'charge';
  bCharge = 0;
  bTime = 4.0;
  bMsg = '搖錶或連撳集氣！(4.0s)';
  bProjStep = 0;
  page = 'battle';
  beep(700, 0.1);
  render();
}

function onBattleBtn() {
  if (bPhase === 'end') { page = 'home'; toastMsg = ''; return render(); }
  if (bPhase === 'charge') boostBattleCharge(14);
}

function boostBattleCharge(amt) {
  if (bPhase !== 'charge') return;
  bCharge = Math.min(100, bCharge + amt);
  beep(480 + bCharge * 7, 0.04);
  if (bCharge >= 100) triggerClash();
  render();
}

function triggerClash() {
  if (bPhase !== 'charge') return;
  bPhase = 'clash';
  bProjStep = 0;
  resolveBattleRound(battle, bCharge);
  bMsg = battle.log[battle.log.length - 1].note;
  beep(1046, 0.1, 'sawtooth');
  render();
}

// === Hardware Keys ===
function handleKey(key) {
  if (simMode !== 'app') {
    if (key === 'SEL') { setSimMode('app'); }
    return;
  }
  if (key === 'BACK') {
    if (page !== 'home') { page = 'home'; toastMsg = ''; beep(440, 0.05); render(); }
    return;
  }
  if (page === 'home') {
    if (key === 'UP') { cursor = (cursor + ACTIONS.length - 1) % ACTIONS.length; toastMsg = ''; beep(587, 0.04); }
    else if (key === 'DOWN') { cursor = (cursor + 1) % ACTIONS.length; toastMsg = ''; beep(587, 0.04); }
    else if (key === 'SEL') {
      const sp = getSpecies(st.speciesId);
      if (!st.alive || sp.stage === 0 || st.evoReadyTarget) onCenterTap();
      else executeAction(ACTIONS[cursor].id);
    }
  } else if (page === 'feed') {
    if (key === 'UP' || key === 'DOWN') { subCursor = subCursor === 0 ? 1 : 0; beep(587, 0.04); }
    else if (key === 'SEL') doFeed(subCursor);
  } else if (page === 'status') {
    if (key === 'SEL') { page = 'home'; render(); }
  } else if (page === 'train') {
    if (key === 'SEL') onTrainBoost(12);
  } else if (page === 'adventure') {
    if (key === 'UP') { viewZone = (viewZone + ZONES.length - 1) % ZONES.length; beep(587, 0.04); }
    else if (key === 'DOWN') { viewZone = (viewZone + 1) % ZONES.length; beep(587, 0.04); }
    else if (key === 'SEL') onAdvPrimary();
  } else if (page === 'battle') {
    if (key === 'SEL') onBattleBtn();
  } else if (page === 'dex') {
    if (key === 'UP') { dexIdx = (dexIdx + SPECIES_ORDER.length - 1) % SPECIES_ORDER.length; beep(587, 0.04); }
    else if (key === 'DOWN') { dexIdx = (dexIdx + 1) % SPECIES_ORDER.length; beep(587, 0.04); }
    else if (key === 'SEL') { page = 'home'; }
  } else if (page === 'rebirth') {
    if (key === 'UP') { st = rebirth(st, 'egg_flame', Date.now()).state; saveSimState(); page = 'home'; }
    else if (key === 'DOWN') { st = rebirth(st, 'egg_frost', Date.now()).state; saveSimState(); page = 'home'; }
  }
  render();
}

function setSimMode(next) {
  simMode = next;
  document.querySelectorAll('.mode-tab').forEach((btn) => {
    const active = btn.dataset.mode === next;
    btn.className = active
      ? 'mode-tab px-3 py-1.5 rounded-lg font-semibold bg-[var(--primary)] text-[var(--primary-foreground)]'
      : 'mode-tab px-3 py-1.5 rounded-lg font-semibold text-[var(--muted-foreground)]';
  });
  render();
}

// === Event Wiring ===
document.querySelectorAll('.mode-tab').forEach((b) => b.addEventListener('click', () => setSimMode(b.dataset.mode)));
document.getElementById('btnUp').addEventListener('click', () => handleKey('UP'));
document.getElementById('btnDown').addEventListener('click', () => handleKey('DOWN'));
document.getElementById('btnSel').addEventListener('click', () => handleKey('SEL'));
document.getElementById('btnBack').addEventListener('click', () => handleKey('BACK'));

canvas.addEventListener('click', (e) => {
  const rect = canvas.getBoundingClientRect();
  const x = ((e.clientX - rect.left) / rect.width) * 480;
  const y = ((e.clientY - rect.top) / rect.height) * 480;
  for (let i = hitBoxes.length - 1; i >= 0; i--) {
    const hb = hitBoxes[i];
    if (x >= hb.x && x <= hb.x + hb.w && y >= hb.y && y <= hb.y + hb.h) {
      hb.fn();
      return;
    }
  }
});

window.addEventListener('keydown', (e) => {
  if (e.target.tagName === 'INPUT') return;
  if (e.key === 'ArrowUp' || e.key === 'w' || e.key === 'W') { e.preventDefault(); handleKey('UP'); }
  else if (e.key === 'ArrowDown' || e.key === 's' || e.key === 'S') { e.preventDefault(); handleKey('DOWN'); }
  else if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); handleKey('SEL'); }
  else if (e.key === 'Escape' || e.key === 'Backspace') { e.preventDefault(); handleKey('BACK'); }
});

function walk(steps) {
  const r = addSteps(st, steps);
  saveSimState();
  beep(r.triggered ? 988 : 520, 0.08);
  toast(r.msgZh);
  render();
}
document.getElementById('walk100').addEventListener('click', () => walk(100));
document.getElementById('walk500').addEventListener('click', () => walk(500));
document.getElementById('walk1000').addEventListener('click', () => walk(1000));

document.getElementById('btnShake').addEventListener('click', () => {
  watchBox.classList.remove('watch-shaking');
  void watchBox.offsetWidth;
  watchBox.classList.add('watch-shaking');
  if (simMode === 'app' && page === 'train') onTrainBoost(22);
  else if (simMode === 'app' && page === 'battle') boostBattleCharge(24);
  else { walk(25); toast('搖晃手錶！(+25 步模擬 / 訓練與對戰中可加速集氣)'); }
});

document.getElementById('btnEncounter').addEventListener('click', () => {
  const sp = getSpecies(st.speciesId);
  if (!st.alive || sp.stage < 1) return toast('先按 SEL 孵化數碼蛋啦！');
  const zone = getZone(st.currentZone);
  const pick = zone.wildPool[Math.floor(Math.random() * zone.wildPool.length)];
  st.pendingEncounter = { type: 'wild', zoneId: zone.id, enemyId: pick };
  saveSimState();
  setSimMode('app');
  page = 'home';
  beep(932, 0.14);
  toast('遭遇野生 ' + getSpecies(pick).nameZh + '！');
  render();
});

function skipHours(h) {
  st.lastTickMs -= h * 3600000;
  applyOfflineTime(st, Date.now());
  saveSimState();
  toast('已模擬離線 ' + h + ' 小時 — ' + (st.evoReadyTarget ? '★ 可進化啦！' : st.lastEventMsg));
  render();
}
document.getElementById('time1h').addEventListener('click', () => skipHours(1));
document.getElementById('time6h').addEventListener('click', () => skipHours(6));
document.getElementById('time18h').addEventListener('click', () => skipHours(18));

document.getElementById('hrSlider').addEventListener('input', (e) => {
  st.heartRate = Number(e.target.value);
  document.getElementById('hrReadout').textContent = st.heartRate + ' BPM';
  render();
});

document.getElementById('btnSfx').addEventListener('click', (e) => {
  sfxEnabled = !sfxEnabled;
  e.target.textContent = sfxEnabled ? '🔊 音效：開' : '🔇 音效：關';
  if (sfxEnabled) beep(880, 0.08);
});

document.getElementById('btnReset').addEventListener('click', () => {
  st = createInitialState('egg_flame', Date.now(), 0);
  viewZone = 0; page = 'home'; toastMsg = '';
  saveSimState(); setBanner('已重置全新烈焰數碼蛋！'); render();
});

// === Timers ===
setInterval(() => {
  frame = frame === 0 ? 1 : 0;
  const sp = getSpecies(st.speciesId);
  if (st.alive && sp.stage >= 1 && !st.isSleeping) {
    paceOffset += paceDir * 6;
    if (paceOffset >= 24) paceDir = -1;
    if (paceOffset <= -24) paceDir = 1;
  } else {
    paceOffset = 0;
  }
  if (toastTicks > 0) {
    toastTicks -= 1;
    if (toastTicks === 0) toastMsg = '';
  }
  render();
}, 550);

setInterval(() => {
  if (simMode === 'app' && page === 'train' && trainActive && !trainDone) {
    trainTime = Math.max(0, trainTime - 0.1);
    trainMsg = '剩餘 ' + trainTime.toFixed(1) + 's・繼續搖錶/連撳！';
    if (trainTime <= 0) finishTrain();
    else render();
  }
  if (simMode === 'app' && page === 'battle' && battle) {
    if (bPhase === 'charge') {
      bTime = Math.max(0, bTime - 0.1);
      bMsg = '搖錶或連撳集氣 (' + bTime.toFixed(1) + 's)';
      if (bTime <= 0) triggerClash();
      else render();
    } else if (bPhase === 'clash') {
      bProjStep += 1;
      if (bProjStep >= 5) {
        if (battle.finished) {
          const fin = finalizeBattle(st, battle);
          saveSimState();
          bPhase = 'end';
          bMsg = fin.msgZh;
          beep(fin.won ? 1175 : 220, 0.2);
        } else {
          bPhase = 'charge';
          bCharge = 0;
          bTime = 4.0;
          bMsg = '下一回合・搖錶集氣！';
        }
      }
      render();
    }
  }
}, 100);

renderStatsPanel();
render();
</script>
</body>
</html>
`;

const simDir = path.join(root, 'simulator');
fs.mkdirSync(simDir, { recursive: true });
const outFile = path.join(simDir, 'index.html');
fs.writeFileSync(outFile, html, 'utf8');
console.log(`Built interactive web simulator -> ${outFile} (${Math.round(html.length / 1024)} KB)`);
