import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import QRCode from 'qrcode';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(__dirname, '..');

const modeArg = process.argv[2] || 'pages';
const baseUrl =
  modeArg === 'pages'
    ? 'https://aps19esec2-oss.github.io/trex3-digivice/packages'
    : 'https://raw.githubusercontent.com/aps19esec2-oss/trex3-digivice/main/docs/packages';

const appHttps = `${baseUrl}/trex3-digivice-app-v2.zip`;
const wfHttps = `${baseUrl}/trex3-digivice-watchface-v2.zip`;
const appZpkd1 = appHttps.replace(/^https:\/\//, 'zpkd1://');
const wfZpkd1 = wfHttps.replace(/^https:\/\//, 'zpkd1://');

const qrDir = path.join(root, 'docs', 'qr');
fs.mkdirSync(qrDir, { recursive: true });

const qrOpts = {
  type: 'png',
  width: 512,
  margin: 4,
  errorCorrectionLevel: 'M',
  color: { dark: '#000000', light: '#FFFFFF' },
};

const appQrPath = path.join(qrDir, 'app-install-qr.png');
const wfQrPath = path.join(qrDir, 'watchface-install-qr.png');

await QRCode.toFile(appQrPath, appZpkd1, qrOpts);
await QRCode.toFile(wfQrPath, wfZpkd1, qrOpts);

const appDataUri = await QRCode.toDataURL(appZpkd1, qrOpts);
const wfDataUri = await QRCode.toDataURL(wfZpkd1, qrOpts);

const appSize = fs.statSync(path.join(root, 'docs', 'packages', 'trex3-digivice-app-v2.zip')).size;
const wfSize = fs.statSync(path.join(root, 'docs', 'packages', 'trex3-digivice-watchface-v2.zip')).size;

const fmtKB = (b) => `${(b / 1024).toFixed(1)} KB`;

function buildHtml({ isArtifact }) {
  const headerAction = isArtifact
    ? `<span class="text-xs font-mono px-3 py-1.5 rounded-xl bg-[var(--card)] border border-[var(--border)] text-[var(--muted-foreground)]">v1.0.1 Preview Mode • ${modeArg === 'pages' ? 'GitHub Pages' : 'GitHub Raw'}</span>`
    : `<a href="./simulator.html" class="text-xs font-semibold px-3.5 py-2 rounded-xl bg-[var(--primary)] text-[var(--primary-foreground)] hover:opacity-90">🎮 開啟網頁模擬器</a>`;

  return `<!DOCTYPE html>
<html lang="zh-HK">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>Amazfit T-Rex 3 彩屏暴龍機 — 免登入 QR 安裝 (v1.0.1 Preview)</title>
  <script src="https://www.gstatic.com/antigravity/web/dev/tailwindcss.min.js"></script>
</head>
<body class="bg-[var(--background)] text-[var(--foreground)] antialiased min-h-screen">
  <div class="max-w-4xl mx-auto px-4 py-6 space-y-5">
    <div class="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-[var(--border)]">
      <div>
        <h1 class="text-xl sm:text-2xl font-bold tracking-tight">🦖 Amazfit T-Rex 3 彩屏暴龍機 — 免登入安裝 (v1.0.1)</h1>
        <p class="text-xs sm:text-sm text-[var(--muted-foreground)] mt-1">
          已修正為 Zepp 10.8+ <strong>Preview 模式 (.zip)</strong>，支援 T-Rex 3 及 T-Rex 3 Pro (48mm)，毋須 <code class="font-mono">zeus login</code>。
        </p>
      </div>
      ${headerAction}
    </div>

    <div class="grid grid-cols-1 md:grid-cols-2 gap-5">
      <!-- App QR Card -->
      <div class="bg-[var(--card)] border border-[var(--border)] rounded-2xl p-5 flex flex-col items-center space-y-3">
        <div class="w-full flex items-center justify-between gap-2">
          <h2 class="text-base font-bold">1️⃣ 暴龍機手錶 App</h2>
          <span class="text-xs font-mono px-2 py-0.5 rounded-full border border-[var(--border)] text-[var(--muted-foreground)] whitespace-nowrap">v1.0.1 • ID 2039801 • ${fmtKB(appSize)}</span>
        </div>
        <div class="bg-white p-3 rounded-2xl border border-[var(--border)]">
          <img src="${appDataUri}" alt="暴龍機 App QR Code" class="w-56 h-56 sm:w-64 sm:h-64 block" style="image-rendering:pixelated;" />
        </div>
        <p class="text-xs text-[var(--muted-foreground)] text-center">22 隻雙格彩屏數碼獸・7 大計步冒險區・搖錶爆氣對戰</p>
        <div class="w-full space-y-2 pt-1">
          <div class="flex items-center gap-2">
            <input readonly value="${appZpkd1}" class="flex-1 text-xs font-mono px-2.5 py-1.5 rounded-lg bg-[var(--background)] border border-[var(--border)] text-[var(--foreground)] min-w-0" />
            <button onclick="copyTxt('${appZpkd1}', this)" class="text-xs font-semibold px-3 py-1.5 rounded-lg border border-[var(--border)] bg-[var(--background)] text-[var(--foreground)] hover:opacity-80 whitespace-nowrap">複製</button>
          </div>
          <a href="${appDataUri}" download="trex3-digivice-app-v2-qr.png" class="block w-full text-center text-xs font-bold py-2.5 rounded-xl bg-[var(--primary)] text-[var(--primary-foreground)] hover:opacity-90">
            ⬇ 下載 App QR 圖片
          </a>
        </div>
      </div>

      <!-- Watchface QR Card -->
      <div class="bg-[var(--card)] border border-[var(--border)] rounded-2xl p-5 flex flex-col items-center space-y-3">
        <div class="w-full flex items-center justify-between gap-2">
          <h2 class="text-base font-bold">2️⃣ 互動暴龍錶面</h2>
          <span class="text-xs font-mono px-2 py-0.5 rounded-full border border-[var(--border)] text-[var(--muted-foreground)] whitespace-nowrap">v1.0.1 • ID 2039802 • ${fmtKB(wfSize)}</span>
        </div>
        <div class="bg-white p-3 rounded-2xl border border-[var(--border)]">
          <img src="${wfDataUri}" alt="互動錶面 QR Code" class="w-56 h-56 sm:w-64 sm:h-64 block" style="image-rendering:pixelated;" />
        </div>
        <p class="text-xs text-[var(--muted-foreground)] text-center">同步暴龍狀態・步數/電量弧條・AOD 2.45% OPR・輕觸直達 App</p>
        <div class="w-full space-y-2 pt-1">
          <div class="flex items-center gap-2">
            <input readonly value="${wfZpkd1}" class="flex-1 text-xs font-mono px-2.5 py-1.5 rounded-lg bg-[var(--background)] border border-[var(--border)] text-[var(--foreground)] min-w-0" />
            <button onclick="copyTxt('${wfZpkd1}', this)" class="text-xs font-semibold px-3 py-1.5 rounded-lg border border-[var(--border)] bg-[var(--background)] text-[var(--foreground)] hover:opacity-80 whitespace-nowrap">複製</button>
          </div>
          <a href="${wfDataUri}" download="trex3-digivice-watchface-v2-qr.png" class="block w-full text-center text-xs font-bold py-2.5 rounded-xl bg-[var(--primary)] text-[var(--primary-foreground)] hover:opacity-90">
            ⬇ 下載錶面 QR 圖片
          </a>
        </div>
      </div>
    </div>

    <!-- Instructions -->
    <div class="bg-[var(--card)] border border-[var(--border)] rounded-2xl p-5 space-y-3 text-sm">
      <h3 class="font-bold">📱 手機 3 步上錶教學（Amazfit T-Rex 3 / T-Rex 3 Pro 48mm）</h3>
      <ol class="list-decimal list-inside space-y-1.5 text-xs sm:text-sm">
        <li>打開手機 <strong>Zepp App</strong> → <strong>個人檔案</strong> → <strong>設定</strong> → <strong>關於</strong> → 連續點擊 <strong>Zepp 圖示 7 次</strong>開啟「開發者模式」。</li>
        <li>返回 <strong>個人檔案</strong> → 點擊你的 <strong>Amazfit T-Rex 3</strong>（確認右上角顯示「已連線」）→ 進入 <strong>開發者模式</strong> → 按右上角 <strong>「＋ / 掃描」</strong>。</li>
        <li><strong>建議直接用鏡頭對住電腦／另一部機螢幕掃描</strong>（iOS Zepp 10.11.3 曾有「從相簿揀 QR 圖報 Download failed」嘅已知 Bug，直接影鏡頭會穩定好多）。</li>
      </ol>
      <p class="text-xs text-[var(--muted-foreground)] pt-2 border-t border-[var(--border)]">
        💡 裝好後，暴龍機 App 會出現喺手錶 <strong>App 列表</strong>，錶面會出現喺 <strong>錶面列表</strong>（手機「開發者模式」清單未必會列出免登入安裝嘅項目，屬正常現象）。
      </p>
      <p class="text-xs text-[var(--muted-foreground)]">
        🔗 GitHub 專案：<a href="https://github.com/aps19esec2-oss/trex3-digivice" class="text-[var(--link)] underline">aps19esec2-oss/trex3-digivice</a>
      </p>
    </div>
  </div>
  <script>
    function copyTxt(val, btn) {
      if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(val).then(() => {
          const old = btn.textContent;
          btn.textContent = '已複製!';
          setTimeout(() => btn.textContent = old, 1400);
        });
      }
    }
  </script>
</body>
</html>
`;
}

const outDocsHtml = path.join(root, 'docs', 'index.html');
const outArtifactHtml = path.join(root, 'scripts', 'artifact_qr.html');
fs.writeFileSync(outDocsHtml, buildHtml({ isArtifact: false }), 'utf8');
fs.writeFileSync(outArtifactHtml, buildHtml({ isArtifact: true }), 'utf8');

console.log(JSON.stringify({ mode: modeArg, appZpkd1, wfZpkd1, appHttps, wfHttps, appSize, wfSize }, null, 2));
