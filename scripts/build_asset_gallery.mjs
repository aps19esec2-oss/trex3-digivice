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

function existsRel(relPath) {
  return fs.existsSync(path.join(root, relPath));
}

function escapeHtml(str) {
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

// 1. All dynamic DMC stage backgrounds (including Day/Dusk/Night variants!)
const stageBgs = [];
for (const id of BG_ORDER) {
  const meta = BACKGROUNDS[id];
  if (meta.timeBased) {
    const phases = [
      { key: 'day', label: '日間 06:00' },
      { key: 'dusk', label: '黃昏 16:00' },
      { key: 'night', label: '夜晚 19:00' },
    ];
    for (const p of phases) {
      const relPath = `watch-app/assets/trex3/bgs/${id}_${p.key}.png`;
      if (existsRel(relPath)) {
        stageBgs.push({
          id: `${id}_${p.key}`,
          kind: 'stage',
          group: 'dynamic',
          nameZh: `${meta.nameZh}（${p.label}）`,
          unlockDesc: meta.unlockDesc,
          sizeLabel: '356 × 196 px',
          relPath,
          filename: `${id}_${p.key}.png`,
          dataUri: toDataUri(relPath),
        });
      }
    }
  } else {
    const relPath = `watch-app/assets/trex3/bgs/${id}.png`;
    if (existsRel(relPath)) {
      stageBgs.push({
        id,
        kind: 'stage',
        group: 'static',
        nameZh: meta.nameZh,
        unlockDesc: meta.unlockDesc,
        sizeLabel: '356 × 196 px',
        relPath,
        filename: `${id}.png`,
        dataUri: toDataUri(relPath),
      });
    }
  }
}

const shellBgs = [
  {
    id: 'bg_app',
    kind: 'shell',
    nameZh: '手錶 App 圓形外殼背景',
    unlockDesc: 'App 主頁與全分頁通用外殼底圖',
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
    unlockDesc: 'Watchface 正常模式底圖（內框同步動態背景）',
    sizeLabel: '480 × 480 px',
    relPath: 'watchface/assets/trex3/bg_wf.png',
    filename: 'bg_wf.png',
    dataUri: toDataUri('watchface/assets/trex3/bg_wf.png'),
  },
];

const allBgs = [...stageBgs, ...shellBgs];

// 2. All 37 sprites (2 eggs + 35 Digimon) with 48x48->144x144 poses, silhouettes & AOD
const speciesItems = SPECIES_ORDER.map((id) => {
  const sp = SPECIES[id];
  const dexIdx = DEX_SPECIES.indexOf(id);
  const f0Path = `watch-app/assets/trex3/sprites/${id}_0.png`;
  const f1Path = `watch-app/assets/trex3/sprites/${id}_1.png`;
  const l0Path = `watch-app/assets/trex3/sprites/${id}_l0.png`;
  const atkPath = `watch-app/assets/trex3/sprites/${id}_atk.png`;
  const hapPath = `watch-app/assets/trex3/sprites/${id}_hap.png`;
  const slpPath = `watch-app/assets/trex3/sprites/${id}_slp.png`;
  const silPath = `watch-app/assets/trex3/sprites_sil/${id}.png`;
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
    f0Uri: toDataUri(f0Path),
    f1Uri: toDataUri(f1Path),
    l0Uri: existsRel(l0Path) ? toDataUri(l0Path) : null,
    atkUri: existsRel(atkPath) ? toDataUri(atkPath) : null,
    hapUri: existsRel(hapPath) ? toDataUri(hapPath) : null,
    slpUri: existsRel(slpPath) ? toDataUri(slpPath) : null,
    silUri: existsRel(silPath) ? toDataUri(silPath) : null,
    aodUri: existsRel(aodPath) ? toDataUri(aodPath) : null,
  };
});

// 3. Icons, training punching bag, battle FX & projectiles
const ICON_META = [
  { file: 'bag_idle.png', label: '沙包待機', group: '訓練沙包 (v2.0.16)' },
  { file: 'bag_hit.png', label: '沙包受擊', group: '訓練沙包 (v2.0.16)' },
  { file: 'bag_burst.png', label: '沙包爆破', group: '訓練沙包 (v2.0.16)' },
  { file: 'fx_hit.png', label: '命中火花', group: '戰鬥特效與彈道' },
  { file: 'fx_clash.png', label: '互擊爆發', group: '戰鬥特效與彈道' },
  { file: 'fx_guard.png', label: '格擋／閃避', group: '戰鬥特效與彈道' },
  { file: 'proj_fire.png', label: '火焰彈', group: '戰鬥特效與彈道' },
  { file: 'proj_ice.png', label: '冰霜彈', group: '戰鬥特效與彈道' },
  { file: 'proj_volt.png', label: '雷電彈', group: '戰鬥特效與彈道' },
  { file: 'proj_dark.png', label: '暗黑彈', group: '戰鬥特效與彈道' },
  { file: 'proj_holy.png', label: '聖光彈', group: '戰鬥特效與彈道' },
  { file: 'meat.png', label: '肉塊', group: '食物與狀態圖示' },
  { file: 'protein.png', label: '蛋白質', group: '食物與狀態圖示' },
  { file: 'heart_on.png', label: '心心 (實)', group: '食物與狀態圖示' },
  { file: 'heart_off.png', label: '心心 (空)', group: '食物與狀態圖示' },
  { file: 'poop.png', label: '便便', group: '食物與狀態圖示' },
  { file: 'sick.png', label: '受傷', group: '食物與狀態圖示' },
  { file: 'zzz.png', label: '睡覺 Zzz', group: '食物與狀態圖示' },
  { file: 'freeze.png', label: '冷凍', group: '食物與狀態圖示' },
  { file: 'alert.png', label: '呼叫警示', group: '食物與狀態圖示' },
  { file: 'crown.png', label: '皇冠', group: '食物與狀態圖示' },
  { file: 'icon_status.png', label: '狀態', group: '主選單 8 大按鈕' },
  { file: 'icon_feed.png', label: '餵食', group: '主選單 8 大按鈕' },
  { file: 'icon_train.png', label: '訓練', group: '主選單 8 大按鈕' },
  { file: 'icon_battle.png', label: '關卡／戰鬥', group: '主選單 8 大按鈕' },
  { file: 'icon_clean.png', label: '沖水', group: '主選單 8 大按鈕' },
  { file: 'icon_light.png', label: '燈凍備', group: '主選單 8 大按鈕' },
  { file: 'icon_heal.png', label: '醫治', group: '主選單 8 大按鈕' },
  { file: 'icon_dex.png', label: '圖鑑', group: '主選單 8 大按鈕' },
];

const iconGroups = {};
for (const item of ICON_META) {
  const rel = `watch-app/assets/trex3/icons/${item.file}`;
  if (!existsRel(rel)) continue;
  if (!iconGroups[item.group]) iconGroups[item.group] = [];
  iconGroups[item.group].push({ ...item, rel, dataUri: toDataUri(rel) });
}

const countAll = speciesItems.length;
const countV1 = speciesItems.filter((s) => s.ver === 1).length;
const countV2 = speciesItems.filter((s) => s.ver === 2).length;
const countJogress = speciesItems.filter((s) => s.ver === 0).length;

const bgCardsHtml = allBgs
  .map((bg) => {
    const imgClass =
      bg.kind === 'shell'
        ? 'w-40 h-40 object-contain rounded-full border border-[var(--border)] bg-black'
        : 'w-full max-w-[320px] h-auto rounded-lg border border-[var(--border)] bg-black';
    const badge = bg.kind === 'shell' ? '外殼/底圖' : bg.group === 'dynamic' ? '日/昏/夜動態' : 'DMC 舞台';
    return `
      <div class="bg-[var(--card)] border border-[var(--border)] rounded-2xl p-3.5 flex flex-col gap-2.5">
        <div class="flex items-start justify-between gap-2">
          <div class="min-w-0">
            <h3 class="font-bold text-sm truncate">${escapeHtml(bg.nameZh)}</h3>
            <p class="text-[11px] text-[var(--muted-foreground)] font-mono">${escapeHtml(bg.id)} • ${escapeHtml(bg.sizeLabel)}</p>
          </div>
          <span class="text-[11px] px-2 py-0.5 rounded-full border border-[var(--border)] text-[var(--muted-foreground)] whitespace-nowrap">${badge}</span>
        </div>
        <div class="flex items-center justify-center bg-black/80 rounded-xl p-2.5 border border-[var(--border)]">
          <img src="${bg.dataUri}" alt="${escapeHtml(bg.nameZh)}" class="${imgClass}" style="image-rendering:pixelated;" />
        </div>
        <p class="text-xs text-[var(--muted-foreground)]">${escapeHtml(bg.unlockDesc)}</p>
        <a href="${bg.dataUri}" download="${escapeHtml(bg.filename)}" class="mt-auto block w-full text-center text-xs font-semibold py-1.5 rounded-xl border border-[var(--border)] bg-[var(--background)] text-[var(--foreground)] hover:opacity-80">⬇ 下載 ${escapeHtml(bg.filename)}</a>
      </div>`;
  })
  .join('\n');

const iconSectionsHtml = Object.entries(iconGroups)
  .map(([groupName, items]) => {
    const cards = items
      .map(
        (it) => `
        <div class="bg-[var(--card)] border border-[var(--border)] rounded-2xl p-3 flex flex-col items-center gap-2">
          <div class="w-20 h-20 rounded-xl bg-[#0d1424] border border-[var(--border)] flex items-center justify-center p-1.5">
            <img src="${it.dataUri}" alt="${escapeHtml(it.label)}" class="w-16 h-16 object-contain" style="image-rendering:pixelated;" />
          </div>
          <div class="text-center">
            <div class="text-xs font-bold">${escapeHtml(it.label)}</div>
            <div class="text-[10px] font-mono text-[var(--muted-foreground)]">${escapeHtml(it.file)}</div>
          </div>
        </div>`
      )
      .join('\n');
    return `
      <div class="space-y-3">
        <h3 class="text-sm font-bold text-[var(--muted-foreground)]">${escapeHtml(groupName)}（${items.length}）</h3>
        <div class="grid grid-cols-2 sm:grid-cols-4 md:grid-cols-6 gap-3">${cards}</div>
      </div>`;
  })
  .join('\n');

const poseCell = (uri, label, bgClass = 'bg-[#0d1424]') =>
  uri
    ? `<div class="${bgClass} rounded-lg p-1 flex flex-col items-center border border-[var(--border)]">
         <img src="${uri}" alt="${escapeHtml(label)}" class="w-12 h-12 object-contain" style="image-rendering:pixelated;" />
         <span class="text-[10px] font-mono text-slate-300 mt-0.5">${escapeHtml(label)}</span>
       </div>`
    : `<div class="bg-black/30 rounded-lg p-1 flex flex-col items-center justify-center border border-dashed border-[var(--border)] text-[10px] text-slate-500">—</div>`;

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
          <span class="text-[11px] px-2 py-0.5 rounded-full border ${verBadgeClass} whitespace-nowrap">${escapeHtml(sp.verLabel)}</span>
        </div>
        <div class="min-w-0">
          <h3 class="font-bold text-sm leading-tight truncate">${escapeHtml(sp.nameZh)}</h3>
          <p class="text-[11px] text-[var(--muted-foreground)] truncate">${escapeHtml(sp.nameEn)} • ${escapeHtml(sp.stageLabel)} [${escapeHtml(sp.attrLabel)}]</p>
        </div>
        <div class="static-frames grid grid-cols-4 gap-1.5">
          ${poseCell(sp.f0Uri, '右_0')}
          ${poseCell(sp.l0Uri, '左_l0')}
          ${poseCell(sp.atkUri, '攻_atk')}
          ${poseCell(sp.hapUri, '喜_hap')}
          ${poseCell(sp.slpUri, '睡_slp')}
          ${poseCell(sp.f1Uri, '動_1')}
          ${poseCell(sp.silUri, '剪影', 'bg-[#101828]')}
          ${poseCell(sp.aodUri, 'AOD', 'bg-black')}
        </div>
        <div class="anim-frame hidden bg-[#0d1424] rounded-xl p-3 flex flex-col items-center border border-[var(--border)]">
          <img src="${sp.f0Uri}" data-f0="${sp.f0Uri}" data-f1="${sp.f1Uri}" alt="${escapeHtml(sp.nameZh)} Animation" class="anim-img w-28 h-28 object-contain" style="image-rendering:pixelated;" />
          <span class="text-xs font-mono text-slate-300 mt-1">144×144 動態預覽</span>
        </div>
        <p class="text-[11px] text-[var(--muted-foreground)] font-mono">戰力 ${sp.basePower} · 上限DP ${sp.maxDp}</p>
      </div>`;
  })
  .join('\n');

const html = `<!DOCTYPE html>
<html lang="zh-HK">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>Amazfit T-Rex 3 暴龍機 — 最新 v2.0.16 圖像資源庫</title>
  <script src="https://www.gstatic.com/antigravity/web/dev/tailwindcss.min.js"></script>
</head>
<body class="bg-[var(--background)] text-[var(--foreground)] antialiased min-h-screen">
  <div class="max-w-7xl mx-auto px-4 py-6 space-y-8">
    <header class="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-[var(--border)]">
      <div>
        <h1 class="text-xl sm:text-2xl font-bold tracking-tight">🖼️ T-Rex 3 暴龍機最新圖像庫（v2.0.16）</h1>
        <p class="text-xs sm:text-sm text-[var(--muted-foreground)] mt-1">
          收錄 <strong>${allBgs.length} 款背景圖</strong>（${stageBgs.length} 張 356×196 舞台圖含日/昏/夜＋3 張 480×480 外殼底圖）、<strong>${ICON_META.length} 張沙包／戰鬥特效／介面圖示</strong>，以及全部 <strong>${countAll} 款 48×48→144×144 HD 像素怪獸</strong>（含右/左/攻/喜/睡/動/剪影/AOD 全姿勢）。
        </p>
      </div>
      <div class="flex flex-wrap gap-2">
        <a href="./index.html" class="text-xs font-semibold px-3.5 py-2 rounded-xl bg-[var(--card)] border border-[var(--border)] text-[var(--foreground)] hover:opacity-90">📲 QR 安裝頁</a>
        <a href="./simulator.html" class="text-xs font-semibold px-3.5 py-2 rounded-xl bg-[var(--primary)] text-[var(--primary-foreground)] hover:opacity-90">🎮 模擬器</a>
      </div>
    </header>

    <!-- Training Bag, Battle FX & UI Icons -->
    <section class="space-y-4">
      <div class="flex items-baseline justify-between gap-2">
        <h2 class="text-lg font-bold">一、訓練沙包、戰鬥特效與介面圖示</h2>
        <span class="text-xs text-[var(--muted-foreground)]">v2.0.16 新增 48×48 像素沙包爆破三格圖</span>
      </div>
      <div class="space-y-5">
        ${iconSectionsHtml}
      </div>
    </section>

    <!-- Backgrounds -->
    <section class="space-y-4">
      <div class="flex items-baseline justify-between gap-2">
        <h2 class="text-lg font-bold">二、全部背景圖（${allBgs.length} 張）</h2>
        <span class="text-xs text-[var(--muted-foreground)]">App 全分頁＋互動錶面同步使用</span>
      </div>
      <div class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
        ${bgCardsHtml}
      </div>
    </section>

    <!-- Digimon Dex Sprites -->
    <section class="space-y-4">
      <div class="flex flex-wrap items-center justify-between gap-3">
        <h2 class="text-lg font-bold">三、全部怪獸圖鑑精靈與動作姿勢（${countAll} 款 = 2 數碼蛋 + 35 圖鑑）</h2>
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
      <span>由 <code class="font-mono">scripts/build_asset_gallery.mjs</code> 即時打包 repo 內最新 v2.0.16 圖像</span>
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
      toggleBtn.textContent = animating ? '⏸ 切回全姿勢靜態預覽' : '▶ 切換動態 2-Frame 播放';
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
    stageBgs: stageBgs.length,
    shellBgs: shellBgs.length,
    icons: Object.values(iconGroups).reduce((n, arr) => n + arr.length, 0),
    species: countAll,
    v1: countV1,
    v2: countV2,
    jogress: countJogress,
  }, null, 2)
);
