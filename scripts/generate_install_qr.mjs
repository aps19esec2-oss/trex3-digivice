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

const appHttps = `${baseUrl}/trex3-digivice-app-v8.zip`;
const wfHttps = `${baseUrl}/trex3-digivice-watchface-v8.zip`;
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

const compactQrOpts = {
  type: 'png',
  scale: 1,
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
const appCompactUri = await QRCode.toDataURL(appZpkd1, compactQrOpts);
const wfCompactUri = await QRCode.toDataURL(wfZpkd1, compactQrOpts);

const appSize = fs.statSync(path.join(root, 'docs', 'packages', 'trex3-digivice-app-v8.zip')).size;
const wfSize = fs.statSync(path.join(root, 'docs', 'packages', 'trex3-digivice-watchface-v8.zip')).size;

const fmtKB = (b) => `${(b / 1024).toFixed(1)} KB`;

function buildHtml({ isArtifact }) {
  const headerAction = isArtifact
    ? `<span class="text-xs font-mono px-3 py-1.5 rounded-xl bg-[var(--card)] border border-[var(--border)] text-[var(--muted-foreground)]">v2.0.5 DMC Ver.1&amp;2 • Preview Mode</span>`
    : `<div class="flex flex-wrap gap-2"><a href="./gallery.html" class="text-xs font-semibold px-3.5 py-2 rounded-xl bg-[var(--card)] border border-[var(--border)] text-[var(--foreground)] hover:opacity-90">🖼️ 背景與怪獸圖庫</a><a href="./simulator.html" class="text-xs font-semibold px-3.5 py-2 rounded-xl bg-[var(--primary)] text-[var(--primary-foreground)] hover:opacity-90">🎮 開啟 DMC Ver.1&amp;2 模擬器</a></div>`;

  const appImgTag = isArtifact
    ? `<img id="appQrImg" alt="暴龍機 App QR Code" class="w-56 h-56 sm:w-64 sm:h-64 block" style="image-rendering:pixelated;" />`
    : `<img src="${appDataUri}" alt="暴龍機 App QR Code" class="w-56 h-56 sm:w-64 sm:h-64 block" style="image-rendering:pixelated;" />`;
  const wfImgTag = isArtifact
    ? `<img id="wfQrImg" alt="互動錶面 QR Code" class="w-56 h-56 sm:w-64 sm:h-64 block" style="image-rendering:pixelated;" />`
    : `<img src="${wfDataUri}" alt="互動錶面 QR Code" class="w-56 h-56 sm:w-64 sm:h-64 block" style="image-rendering:pixelated;" />`;

  const appDlTag = isArtifact
    ? `<button onclick="downloadQr(APP_QR, 'trex3-digivice-app-v8-qr.png')" class="block w-full text-center text-xs font-bold py-2.5 rounded-xl bg-[var(--primary)] text-[var(--primary-foreground)] hover:opacity-90">⬇ 下載 App QR 圖片</button>`
    : `<a href="${appDataUri}" download="trex3-digivice-app-v8-qr.png" class="block w-full text-center text-xs font-bold py-2.5 rounded-xl bg-[var(--primary)] text-[var(--primary-foreground)] hover:opacity-90">⬇ 下載 App QR 圖片</a>`;
  const wfDlTag = isArtifact
    ? `<button onclick="downloadQr(WF_QR, 'trex3-digivice-watchface-v8-qr.png')" class="block w-full text-center text-xs font-bold py-2.5 rounded-xl bg-[var(--primary)] text-[var(--primary-foreground)] hover:opacity-90">⬇ 下載錶面 QR 圖片</button>`
    : `<a href="${wfDataUri}" download="trex3-digivice-watchface-v8-qr.png" class="block w-full text-center text-xs font-bold py-2.5 rounded-xl bg-[var(--primary)] text-[var(--primary-foreground)] hover:opacity-90">⬇ 下載錶面 QR 圖片</a>`;

  const artifactScript = isArtifact
    ? `
    const APP_QR = '${appCompactUri}';
    const WF_QR = '${wfCompactUri}';
    document.getElementById('appQrImg').src = APP_QR;
    document.getElementById('wfQrImg').src = WF_QR;
    function downloadQr(src, filename) {
      const img = new Image();
      img.onload = () => {
        const c = document.createElement('canvas');
        c.width = 512;
        c.height = 512;
        const ctx = c.getContext('2d');
        ctx.imageSmoothingEnabled = false;
        ctx.drawImage(img, 0, 0, 512, 512);
        const a = document.createElement('a');
        a.href = c.toDataURL('image/png');
        a.download = filename;
        a.click();
      };
      img.src = src;
    }`
    : '';

  return `<!DOCTYPE html>
<html lang="zh-HK">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>Amazfit T-Rex 3 暴龍機 DMC Ver.1 &amp; Ver.2 — 免登入 QR 安裝 (v2.0.5)</title>
  <script src="https://www.gstatic.com/antigravity/web/dev/tailwindcss.min.js"></script>
</head>
<body class="bg-[var(--background)] text-[var(--foreground)] antialiased min-h-screen">
  <div class="max-w-4xl mx-auto px-4 py-6 space-y-5">
    <div class="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-[var(--border)]">
      <div>
        <h1 class="text-xl sm:text-2xl font-bold tracking-tight">🦖 T-Rex 3 暴龍機 DMC Ver.1 &amp; Ver.2 合體版</h1>
        <p class="text-xs sm:text-sm text-[var(--muted-foreground)] mt-1">
          收錄 35 隻原版彩屏數碼獸・V1/V2 雙訓練・雙版本 8 關卡・冰箱冷凍＋單機備份合體奧米加獸 Alter-S（Zepp 10.8+ Preview .zip，免登入）。
        </p>
      </div>
      ${headerAction}
    </div>

    <div class="grid grid-cols-1 md:grid-cols-2 gap-5">
      <!-- App QR Card -->
      <div class="bg-[var(--card)] border border-[var(--border)] rounded-2xl p-5 flex flex-col items-center space-y-3">
        <div class="w-full flex items-center justify-between gap-2">
          <h2 class="text-base font-bold">1️⃣ DMC Ver.1&amp;2 手錶 App</h2>
          <span class="text-xs font-mono px-2 py-0.5 rounded-full border border-[var(--border)] text-[var(--muted-foreground)] whitespace-nowrap">v2.0.5 • ID 2039801 • ${fmtKB(appSize)}</span>
        </div>
        <div class="bg-white p-3 rounded-2xl border border-[var(--border)]">
          ${appImgTag}
        </div>
        <p class="text-xs text-[var(--muted-foreground)] text-center">35 隻彩屏精靈・7 款解鎖彩色背景・V1 上下段/V2 力量計・8 大關卡・單機合體 Alter-S</p>
        <div class="w-full space-y-2 pt-1">
          <div class="flex items-center gap-2">
            <input readonly value="${appZpkd1}" class="flex-1 text-xs font-mono px-2.5 py-1.5 rounded-lg bg-[var(--background)] border border-[var(--border)] text-[var(--foreground)] min-w-0" />
            <button onclick="copyTxt('${appZpkd1}', this)" class="text-xs font-semibold px-3 py-1.5 rounded-lg border border-[var(--border)] bg-[var(--background)] text-[var(--foreground)] hover:opacity-80 whitespace-nowrap">複製</button>
          </div>
          ${appDlTag}
        </div>
      </div>

      <!-- Watchface QR Card -->
      <div class="bg-[var(--card)] border border-[var(--border)] rounded-2xl p-5 flex flex-col items-center space-y-3">
        <div class="w-full flex items-center justify-between gap-2">
          <h2 class="text-base font-bold">2️⃣ DMC 互動暴龍錶面</h2>
          <span class="text-xs font-mono px-2 py-0.5 rounded-full border border-[var(--border)] text-[var(--muted-foreground)] whitespace-nowrap">v2.0.5 • ID 2039802 • ${fmtKB(wfSize)}</span>
        </div>
        <div class="bg-white p-3 rounded-2xl border border-[var(--border)]">
          ${wfImgTag}
        </div>
        <p class="text-xs text-[var(--muted-foreground)] text-center">怪獸自由散步跳動・頂部步數/心率顯示・DP/電量弧條・AOD 2.38% OPR・輕觸直達 App</p>
        <div class="w-full space-y-2 pt-1">
          <div class="flex items-center gap-2">
            <input readonly value="${wfZpkd1}" class="flex-1 text-xs font-mono px-2.5 py-1.5 rounded-lg bg-[var(--background)] border border-[var(--border)] text-[var(--foreground)] min-w-0" />
            <button onclick="copyTxt('${wfZpkd1}', this)" class="text-xs font-semibold px-3 py-1.5 rounded-lg border border-[var(--border)] bg-[var(--background)] text-[var(--foreground)] hover:opacity-80 whitespace-nowrap">複製</button>
          </div>
          ${wfDlTag}
        </div>
      </div>
    </div>

    <!-- Instructions -->
    <div class="bg-[var(--card)] border border-[var(--border)] rounded-2xl p-5 space-y-3 text-sm">
      <h3 class="font-bold">📱 手機 3 步上錶教學（Amazfit T-Rex 3 / T-Rex 3 Pro 48mm）</h3>
      <ol class="list-decimal list-inside space-y-1.5 text-xs sm:text-sm">
        <li>打開手機 <strong>Zepp App</strong> → <strong>個人檔案</strong> → <strong>設定</strong> → <strong>關於</strong> → 連續點擊 <strong>Zepp 圖示 7 次</strong>開啟「開發者模式」。</li>
        <li>返回 <strong>個人檔案</strong> → 點擊你的 <strong>Amazfit T-Rex 3</strong>（確認右上角顯示「已連線」）→ 進入 <strong>開發者模式</strong> → 按右上角 <strong>「＋ / 掃描」</strong>。</li>
        <li><strong>建議直接用鏡頭對住電腦／另一部機螢幕掃描</strong>（直接掃描比從相簿選圖更穩定）。</li>
      </ol>
      <p class="text-xs text-[var(--muted-foreground)] pt-2 border-t border-[var(--border)]">
        💡 <strong>v2.0.5 更新重點：</strong>徹底修復 T-Rex 3 / T-Rex 3 Pro 實體 UP / DOWN 按鍵震動變 5 下嘅固件問題（改用 API 3.6 <code class="font-mono">vibrator.getType()</code> 硬體計時 <code class="font-mono">CONTINUOUS 40ms + PAUSE 95ms + CONTINUOUS 40ms</code> 精準兩下輕震，舊版後備亦改用 <code class="font-mono">setMode()+start()</code> 絕不呼叫會觸發 4 連震嘅 <code class="font-mono">start({mode})</code>）；強化進化後互動錶面即時更新（App 改用 UTF-8 寫檔＋讀回驗證、<code class="font-mono">app.onDestroy()</code> 強制推進並沖寫、進化檢測加速至每 1.6 秒；錶面 <code class="font-mono">resume_call</code> 新增 350ms / 1200ms 延遲重檢、同時間戳優先採用權威 JSON 檔案、進化切換即重置動畫幀並補上 AOD 恢復同步）。<strong>請同時更新手錶 App 及互動錶面兩個 v2.0.5 QR</strong>，安裝後開一次 App 即可同步（存檔鍵 <code class="font-mono">digivice_state_v2</code> 會保留現有進度）。
      </p>
      <p class="text-xs text-[var(--muted-foreground)]">
        🔗 GitHub 專案：<a href="https://github.com/aps19esec2-oss/trex3-digivice" class="text-[var(--link)] underline">aps19esec2-oss/trex3-digivice</a>
        ・ <a href="https://aps19esec2-oss.github.io/trex3-digivice/gallery.html" class="text-[var(--link)] underline">背景與 35 隻怪獸圖庫</a>
      </p>
    </div>
  </div>
  <script>${artifactScript}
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
