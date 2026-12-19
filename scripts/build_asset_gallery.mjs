import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { BACKGROUNDS, BG_ORDER } from '../shared/quests.js';
import {
  SPECIES,
  SPECIES_ORDER,
  DEX_SPECIES,
  STAGE_NAMES,
  ATTR_NAMES,
} from '../shared/species.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(__dirname, '..');

function toDataUri(relPath) {
  const buf = fs.readFileSync(path.join(root, relPath));
  return `data:image/png;base64,${buf.toString('base64')}`;
}

function escapeHtml(str) {
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

const stageBgs = BG_ORDER.map((id) => {
  const meta = BACKGROUNDS[id];
  const relPath = `watch-app/assets/trex3/bgs/${id}.png`;
  return {
    id,
    kind: 'stage',
    nameZh: meta.nameZh,
    unlockDesc: meta.unlockDesc,
    sizeLabel: '300 × 176 px',
    relPath,
    filename: `${id}.png`,
    dataUri: toDataUri(relPath),
  };
});

const shellBgs = [
  {
    id: 'bg_app',
    kind: 'shell',
    nameZh: '手錶 App 圓形外殼背景',
    unlockDesc: 'App 主頁與各分頁通用底圖',
    sizeLabel: '480 × 480 px',
    relPath: 'watch-app/assets/trex3/bg_app.png',
    filename: 'bg_app.png',
    dataUri: toDataUri('watch-app/assets/trex3/bg_app.png'),
  },
  {
    id: 'bg_battle',
    kind: 'shell',
    nameZh: '對戰競技場背景',
    unlockDesc: '關卡戰鬥頁面專用底圖',
    sizeLabel: '480 × 480 px',
    relPath: 'watch-app/assets/trex3/bg_battle.png',
    filename: 'bg_battle.png',
    dataUri: toDataUri('watch-app/assets/trex3/bg_battle.png'),
  },
  {
    id: 'bg_wf',
    kind: 'shell',
    nameZh: '互動暴龍錶面背景',
    unlockDesc: 'Watchface 正常模式底圖',
    sizeLabel: '480 × 480 px',
    relPath: 'watchface/assets/trex3/bg_wf.png',
    filename: 'bg_wf.png',
    dataUri: toDataUri('watchface/assets/trex3/bg_wf.png'),
  },
];

const allBgs = [...stageBgs, ...shellBgs];

const speciesItems = SPECIES_ORDER.map((id) => {
  const sp = SPECIES[id];
  const dexIdx = DEX_SPECIES.indexOf(id);
  const f0Path = `watch-app/assets/trex3/sprites/${id}_0.png`;
  const f1Path = `watch-app/assets/trex3/sprites/${id}_1.png`;
  const aodPath = `watchface/assets/trex3/aod/${id}.png`;
  return {
    id,
    dexNo: dexIdx >= 0 ? `#${String(dexIdx + 1).padStart(2, '0')}` : 'EGG',
    ver: sp.ver,
    verLabel: sp.ver === 0 ? 'V1+V2 合體' : `Ver.${sp.ver}`,
    stage: sp.stage,
    stageLabel: STAGE_NAMES[sp.stage] || '',
    attrLabel: ATTR_NAMES[sp.attr] || sp.attr,
    nameZh: sp.nameZh,
    nameEn: sp.nameEn,
    basePower: sp.basePower,
    maxDp: sp.maxDp,
    f0Path,
    f1Path,
    aodPath,
    f0Uri: toDataUri(f0Path),
    f1Uri: toDataUri(f1Path),
    aodUri: toDataUri(aodPath),
  };
});

const countAll = speciesItems.length;
const countV1 = speciesItems.filter((s) => s.ver === 1).length;
const countV2 = speciesItems.filter((s) => s.ver === 2).length;
const countJogress = speciesItems.filter((s) => s.ver === 0).length;

const bgCardsHtml = allBgs
  .map((bg) => {
    const imgClass =
      bg.kind === 'shell'
        ? 'w-40 h-40 object-contain rounded-full border border-[var(--border)] bg-black'
        : 'w-full max-w-[300px] h-auto rounded-lg border border-[var(--border)] bg-black';
    const badge = bg.kind === 'shell' ? '外殼/底圖' : 'DMC 彩色舞台';
    return `
      <div class="bg-[var(--card)] border border-[var(--border)] rounded-2xl p-4 flex flex-col gap-3">
        <div class="flex items-start justify-between gap-2">
          <div class="min-w-0">
            <h3 class="font-bold text-sm truncate">${escapeHtml(bg.nameZh)}</h3>
            <p class="text-xs text-[var(--muted-foreground)] font-mono">${escapeHtml(bg.id)} • ${escapeHtml(bg.sizeLabel)}</p>
          </div>
          <span class="text-xs px-2 py-0.5 rounded-full border border-[var(--border)] text-[var(--muted-foreground)] whitespace-nowrap">${badge}</span>
        </div>
        <div class="flex items-center justify-center bg-black/80 rounded-xl p-3 border border-[var(--border)]">
          <img src="${bg.dataUri}" alt="${escapeHtml(bg.nameZh)}" class="${imgClass}" style="image-rendering:pixelated;" />
        </div>
        <div class="text-xs space-y-1 text-[var(--muted-foreground)]">
          <p>解鎖／用途：<span class="text-[var(--foreground)]">${escapeHtml(bg.unlockDesc)}</span></p>
          <p class="font-mono break-all">${escapeHtml(bg.relPath)}</p>
        </div>
        <a href="${bg.dataUri}" download="${escapeHtml(bg.filename)}" class="mt-auto block w-full text-center text-xs font-semibold py-2 rounded-xl border border-[var(--border)] bg-[var(--background)] text-[var(--foreground)] hover:opacity-80">⬇ 下載 ${escapeHtml(bg.filename)}</a>
      </div>`;
  })
  .join('\n');

const speciesCardsHtml = speciesItems
  .map((sp) => {
    const verBadgeClass =
      sp.ver === 0
        ? 'border-amber-500/50 text-amber-400'
        : sp.ver === 1
        ? 'border-red-500/50 text-red-400'
        : 'border-sky-500/50 text-sky-400';
    return `
      <div class="species-card bg-[var(--card)] border border-[var(--border)] rounded-2xl p-3.5 flex flex-col gap-2.5" data-ver="${sp.ver}">
        <div class="flex items-center justify-between gap-2">
          <span class="text-xs font-mono font-bold text-[var(--muted-foreground)]">${escapeHtml(sp.dexNo)}</span>
          <span class="text-xs px-2 py-0.5 rounded-full border ${verBadgeClass} whitespace-nowrap">${escapeHtml(sp.verLabel)}</span>
        </div>
        <div class="min-w-0">
          <h3 class="font-bold text-sm leading-tight truncate">${escapeHtml(sp.nameZh)}</h3>
          <p class="text-xs text-[var(--muted-foreground)] truncate">${escapeHtml(sp.nameEn)} • ${escapeHtml(sp.stageLabel)} [${escapeHtml(sp.attrLabel)}]</p>
        </div>
        <div class="static-frames grid grid-cols-3 gap-2">
          <div class="bg-[#0d1424] rounded-xl p-1.5 flex flex-col items-center border border-[var(--border)]">
            <img src="${sp.f0Uri}" alt="${escapeHtml(sp.nameZh)} Frame 0" class="w-16 h-16 object-contain" style="image-rendering:pixelated;" />
            <span class="text-[11px] font-mono text-slate-300 mt-1">_0</span>
          </div>
          <div class="bg-[#0d1424] rounded-xl p-1.5 flex flex-col items-center border border-[var(--border)]">
            <img src="${sp.f1Uri}" alt="${escapeHtml(sp.nameZh)} Frame 1" class="w-16 h-16 object-contain" style="image-rendering:pixelated;" />
            <span class="text-[11px] font-mono text-slate-300 mt-1">_1</span>
          </div>
          <div class="bg-black rounded-xl p-1.5 flex flex-col items-center border border-[var(--border)]">
            <img src="${sp.aodUri}" alt="${escapeHtml(sp.nameZh)} AOD" class="w-16 h-16 object-contain" style="image-rendering:pixelated;" />
            <span class="text-[11px] font-mono text-slate-300 mt-1">AOD</span>
          </div>
        </div>
        <div class="anim-frame hidden bg-[#0d1424] rounded-xl p-3 flex flex-col items-center border border-[var(--border)]">
          <img src="${sp.f0Uri}" data-f0="${sp.f0Uri}" data-f1="${sp.f1Uri}" alt="${escapeHtml(sp.nameZh)} Animation" class="anim-img w-24 h-24 object-contain" style="image-rendering:pixelated;" />
          <span class="text-xs font-mono text-slate-300 mt-1">128×128 動態預覽</span>
        </div>
        <p class="text-xs text-[var(--muted-foreground)] font-mono">戰力 ${sp.basePower} · 上限DP ${sp.maxDp}</p>
        <div class="text-[11px] font-mono text-[var(--muted-foreground)] space-y-0.5 break-all">
          <div>${escapeHtml(sp.f0Path)}</div>
          <div>${escapeHtml(sp.f1Path)}</div>
          <div>${escapeHtml(sp.aodPath)}</div>
        </div>
        <div class="grid grid-cols-3 gap-1.5 mt-auto pt-1">
          <a href="${sp.f0Uri}" download="${escapeHtml(sp.id)}_0.png" class="text-center text-xs py-1.5 rounded-lg border border-[var(--border)] bg-[var(--background)] hover:opacity-80">_0.png</a>
          <a href="${sp.f1Uri}" download="${escapeHtml(sp.id)}_1.png" class="text-center text-xs py-1.5 rounded-lg border border-[var(--border)] bg-[var(--background)] hover:opacity-80">_1.png</a>
          <a href="${sp.aodUri}" download="${escapeHtml(sp.id)}_aod.png" class="text-center text-xs py-1.5 rounded-lg border border-[var(--border)] bg-[var(--background)] hover:opacity-80">AOD</a>
        </div>
      </div>`;
  })
  .join('\n');

const html = `<!DOCTYPE html>
<html lang="zh-HK">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>Amazfit T-Rex 3 暴龍機 — 背景圖與全部 35 隻怪獸圖鑑圖像庫</title>
  <script src="https://www.gstatic.com/antigravity/web/dev/tailwindcss.min.js"></script>
</head>
<body class="bg-[var(--background)] text-[var(--foreground)] antialiased min-h-screen">
  <div class="max-w-6xl mx-auto px-4 py-6 space-y-8">
    <header class="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-[var(--border)]">
      <div>
        <h1 class="text-xl sm:text-2xl font-bold tracking-tight">🖼️ T-Rex 3 暴龍機圖像資源庫（DMC Ver.1 &amp; Ver.2）</h1>
        <p class="text-xs sm:text-sm text-[var(--muted-foreground)] mt-1">
          收錄全部 <strong>10 款背景圖</strong>（7 款彩色舞台＋3 款外殼／對戰／錶面底圖）及全部 <strong>37 款精靈圖像</strong>（2 隻數碼蛋＋35 隻圖鑑怪獸 #01–#35，含 _0 / _1 雙影格與 96×96 AOD 輪廓圖）。
        </p>
      </div>
      <div class="flex flex-wrap gap-2">
        <a href="./index.html" class="text-xs font-semibold px-3.5 py-2 rounded-xl bg-[var(--card)] border border-[var(--border)] text-[var(--foreground)] hover:opacity-90">📲 QR 安裝頁</a>
        <a href="./simulator.html" class="text-xs font-semibold px-3.5 py-2 rounded-xl bg-[var(--primary)] text-[var(--primary-foreground)] hover:opacity-90">🎮 模擬器</a>
      </div>
    </header>

    <!-- Backgrounds -->
    <section class="space-y-4">
      <div class="flex items-baseline justify-between gap-2">
        <h2 class="text-lg font-bold">一、全部背景圖（${allBgs.length} 款）</h2>
        <span class="text-xs text-[var(--muted-foreground)]">點擊下載可直接儲存 PNG</span>
      </div>
      <div class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
        ${bgCardsHtml}
      </div>
    </section>

    <!-- Digimon Dex Sprites -->
    <section class="space-y-4">
      <div class="flex flex-wrap items-center justify-between gap-3">
        <h2 class="text-lg font-bold">二、全部怪獸圖鑑精靈圖像（${countAll} 款 = 2 數碼蛋 + 35 圖鑑）</h2>
        <div class="flex flex-wrap items-center gap-2">
          <div class="flex items-center gap-1 bg-[var(--card)] border border-[var(--border)] rounded-xl p-1 text-xs">
            <button data-filter="all" class="filter-btn px-2.5 py-1 rounded-lg bg-[var(--primary)] text-[var(--primary-foreground)] font-semibold">全部 (${countAll})</button>
            <button data-filter="1" class="filter-btn px-2.5 py-1 rounded-lg text-[var(--muted-foreground)] font-semibold">Ver.1 (${countV1})</button>
            <button data-filter="2" class="filter-btn px-2.5 py-1 rounded-lg text-[var(--muted-foreground)] font-semibold">Ver.2 (${countV2})</button>
            <button data-filter="0" class="filter-btn px-2.5 py-1 rounded-lg text-[var(--muted-foreground)] font-semibold">合體究極 (${countJogress})</button>
          </div>
          <button id="toggleAnimBtn" class="text-xs font-semibold px-3 py-1.5 rounded-xl border border-[var(--border)] bg-[var(--card)] text-[var(--foreground)] hover:opacity-80">▶ 切換動態 2-Frame 播放</button>
        </div>
      </div>
      <div class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4" id="speciesGrid">
        ${speciesCardsHtml}
      </div>
    </section>

    <footer class="pt-4 border-t border-[var(--border)] text-xs text-[var(--muted-foreground)] flex flex-wrap justify-between gap-2">
      <span>所有圖像由 <code class="font-mono">scripts/generate_assets.py</code> 原創像素生成</span>
      <a href="https://github.com/aps19esec2-oss/trex3-digivice" class="text-[var(--link)] underline">aps19esec2-oss/trex3-digivice</a>
    </footer>
  </div>

  <script>
    const filterBtns = document.querySelectorAll('.filter-btn');
    const cards = document.querySelectorAll('.species-card');
    filterBtns.forEach((btn) => {
      btn.addEventListener('click', () => {
        const f = btn.dataset.filter;
        filterBtns.forEach((b) => {
          b.className = b === btn
            ? 'filter-btn px-2.5 py-1 rounded-lg bg-[var(--primary)] text-[var(--primary-foreground)] font-semibold'
            : 'filter-btn px-2.5 py-1 rounded-lg text-[var(--muted-foreground)] font-semibold';
        });
        cards.forEach((c) => {
          c.style.display = f === 'all' || c.dataset.ver === f ? '' : 'none';
        });
      });
    });

    let animating = false;
    let animTimer = null;
    let animFrame = 0;
    const toggleBtn = document.getElementById('toggleAnimBtn');
    toggleBtn.addEventListener('click', () => {
      animating = !animating;
      document.querySelectorAll('.static-frames').forEach((el) => el.classList.toggle('hidden', animating));
      document.querySelectorAll('.anim-frame').forEach((el) => el.classList.toggle('hidden', !animating));
      toggleBtn.textContent = animating ? '⏸ 切回靜態 Frame 0/1 + AOD' : '▶ 切換動態 2-Frame 播放';
      if (animating) {
        animTimer = setInterval(() => {
          animFrame = animFrame === 0 ? 1 : 0;
          document.querySelectorAll('.anim-img').forEach((img) => {
            img.src = animFrame === 0 ? img.dataset.f0 : img.dataset.f1;
          });
        }, 550);
      } else if (animTimer !== null) {
        clearInterval(animTimer);
        animTimer = null;
      }
    });
  </script>
</body>
</html>
`;

const outPath = path.join(root, 'docs', 'gallery.html');
fs.writeFileSync(outPath, html, 'utf8');
console.log(
  JSON.stringify({
    outPath,
    bytes: fs.statSync(outPath).size,
    backgrounds: allBgs.length,
    species: countAll,
    v1: countV1,
    v2: countV2,
    jogress: countJogress,
  }, null, 2)
);
