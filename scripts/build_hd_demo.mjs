import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import { fileURLToPath } from 'node:url';
import { createRequire } from 'node:module';
import QRCode from 'qrcode';

const require = createRequire(import.meta.url);
const zpm = require('@zeppos/zpm');
const JSZip = require('jszip');

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(__dirname, '..');
const projectDir = path.join(root, 'watchface-hd-demo');
const outDir = path.join(root, 'docs', 'packages');
const qrDir = path.join(root, 'docs', 'qr');
fs.mkdirSync(outDir, { recursive: true });
fs.mkdirSync(qrDir, { recursive: true });

const TREX3_SOURCES = [8716544, 8716545, 8716547, 10551552, 10551553, 10551555];

const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'zpm-hd-demo-'));
let zpkBuf, devAppJson;
try {
  fs.cpSync(projectDir, tmp, {
    recursive: true,
    filter: (src) => {
      const rel = path.relative(projectDir, src);
      return !rel.startsWith('dist') && !rel.startsWith('node_modules');
    },
  });

  const zabName = await zpm.start({
    path: tmp,
    buildMode: 'preview',
    targets: ['trex3'],
    sources: TREX3_SOURCES,
    jsc: 'bin',
    png2vg: true,
    resize: true,
    prune: true,
    compress: true,
    ip: false,
    'build-in-tmp': true,
    legacyZpkName: false,
  });

  const zabPath = path.join(tmp, 'dist', zabName);
  const outer = await JSZip.loadAsync(fs.readFileSync(zabPath));
  const zpkNames = Object.keys(outer.files).filter((f) => !f.endsWith('/') && f.endsWith('.zpk'));
  if (zpkNames.length !== 1) {
    throw new Error(`Expected 1 .zpk, got ${zpkNames.length}`);
  }
  zpkBuf = await outer.file(zpkNames[0]).async('nodebuffer');
  const zpkZip = await JSZip.loadAsync(zpkBuf);
  const devZip = await JSZip.loadAsync(await zpkZip.file('device.zip').async('nodebuffer'));
  devAppJson = JSON.parse(await devZip.file('app.json').async('string'));

  if (devAppJson?.packageInfo?.mode !== 'preview') {
    throw new Error(`Expected preview mode, got ${devAppJson?.packageInfo?.mode}`);
  }

  // Bytecode audit
  const bins = Object.keys(devZip.files).filter((f) => f.endsWith('.bin'));
  for (const b of bins) {
    const raw = await devZip.file(b).async('nodebuffer');
    const txt = raw.toString('latin1');
    if (txt.includes('_interopNamespaceCompat')) throw new Error(`_interopNamespaceCompat in ${b}`);
    if (txt.includes('TextEncoder') || txt.includes('TextDecoder')) throw new Error(`TextEncoder/Decoder in ${b}`);
    if (txt.includes('@zos/settings')) throw new Error(`@zos/settings in ${b}`);
  }
  console.log(`PASS bytecode audit: ${bins.length} .bin files clean`);
} finally {
  fs.rmSync(tmp, { recursive: true, force: true });
}

const zipName = 'trex3-agumon-hd-demo-v1.zip';
const zipPath = path.join(outDir, zipName);
fs.writeFileSync(zipPath, zpkBuf);

const httpsUrl = `https://aps19esec2-oss.github.io/trex3-digivice/packages/${zipName}`;
const zpkd1Url = httpsUrl.replace(/^https:\/\//, 'zpkd1://');

const qrOpts = {
  type: 'png',
  width: 512,
  margin: 4,
  errorCorrectionLevel: 'M',
  color: { dark: '#000000', light: '#FFFFFF' },
};
const compactOpts = {
  type: 'png',
  scale: 1,
  margin: 4,
  errorCorrectionLevel: 'M',
  color: { dark: '#000000', light: '#FFFFFF' },
};

await QRCode.toFile(path.join(qrDir, 'agumon-hd-demo-qr.png'), zpkd1Url, qrOpts);
const dataUri = await QRCode.toDataURL(zpkd1Url, qrOpts);
const compactUri = await QRCode.toDataURL(zpkd1Url, compactOpts);
const sizeKB = (zpkBuf.length / 1024).toFixed(1);

function buildHtml(isArtifact) {
  const imgTag = isArtifact
    ? `<img id="qrImg" alt="亞古獸 HD 測試錶面 QR Code" class="w-64 h-64 block" style="image-rendering:pixelated;" />`
    : `<img src="${dataUri}" alt="亞古獸 HD 測試錶面 QR Code" class="w-64 h-64 block" style="image-rendering:pixelated;" />`;
  const dlTag = isArtifact
    ? `<button onclick="downloadQr(QR_SRC, 'trex3-agumon-hd-demo-qr.png')" class="block w-full text-center text-xs font-bold py-2.5 rounded-xl bg-[var(--primary)] text-[var(--primary-foreground)] hover:opacity-90">⬇ 下載 HD 測試錶面 QR 圖片</button>`
    : `<a href="${dataUri}" download="trex3-agumon-hd-demo-qr.png" class="block w-full text-center text-xs font-bold py-2.5 rounded-xl bg-[var(--primary)] text-[var(--primary-foreground)] hover:opacity-90">⬇ 下載 HD 測試錶面 QR 圖片</a>`;
  const scriptBlock = isArtifact
    ? `const QR_SRC = '${compactUri}';
    document.getElementById('qrImg').src = QR_SRC;
    function downloadQr(src, filename) {
      const img = new Image();
      img.onload = () => {
        const c = document.createElement('canvas');
        c.width = 512; c.height = 512;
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
  <title>Amazfit T-Rex 3 亞古獸 HD 高清像素測試錶面 (ID 2039809)</title>
  <script src="https://www.gstatic.com/antigravity/web/dev/tailwindcss.min.js"></script>
</head>
<body class="bg-[var(--background)] text-[var(--foreground)] antialiased min-h-screen">
  <div class="max-w-lg mx-auto px-4 py-6 space-y-5">
    <div class="pb-3 border-b border-[var(--border)]">
      <h1 class="text-xl font-bold tracking-tight">🦖 亞古獸 HD 像素風測試錶面</h1>
      <p class="text-xs text-[var(--muted-foreground)] mt-1">
        獨立測試錶面（ID <code class="font-mono">2039809</code>），<strong>不會覆蓋</strong>你現有嘅主暴龍機 App（2039801）或主互動錶面（2039802），亦唔會影響任何存檔。
      </p>
    </div>

    <div class="bg-[var(--card)] border border-[var(--border)] rounded-2xl p-5 flex flex-col items-center space-y-3">
      <span class="text-xs font-mono px-2.5 py-0.5 rounded-full border border-[var(--border)] text-[var(--muted-foreground)]">v1.0.0 • ID 2039809 • ${sizeKB} KB • Preview Mode</span>
      <div class="bg-white p-3 rounded-2xl border border-[var(--border)]">
        ${imgTag}
      </div>
      <p class="text-xs text-[var(--muted-foreground)] text-center">
        192×192 px 精緻高清像素風・左右轉向行路・呼吸彈跳動畫・<strong>輕觸怪獸切換亞古獸 / 暴龍獸</strong>・頂部步數/心率・AOD 低耗電輪廓
      </p>
      <div class="w-full space-y-2 pt-1">
        <div class="flex items-center gap-2">
          <input readonly value="${zpkd1Url}" class="flex-1 text-xs font-mono px-2.5 py-1.5 rounded-lg bg-[var(--background)] border border-[var(--border)] text-[var(--foreground)] min-w-0" />
          <button onclick="copyTxt('${zpkd1Url}', this)" class="text-xs font-semibold px-3 py-1.5 rounded-lg border border-[var(--border)] bg-[var(--background)] text-[var(--foreground)] hover:opacity-80 whitespace-nowrap">複製</button>
        </div>
        ${dlTag}
      </div>
    </div>

    <div class="bg-[var(--card)] border border-[var(--border)] rounded-2xl p-4 text-xs text-[var(--muted-foreground)] space-y-1">
      <p>📱 喺 <strong>Zepp App → 個人檔案 → Amazfit T-Rex 3 → 開發者模式 → ＋ / 掃描</strong> 直接掃碼即可安裝。</p>
      <p>👀 裝完喺手錶長按錶面切換去「亞古獸 HD 測試錶面」就可以睇實機畫質！</p>
    </div>
  </div>
  <script>${scriptBlock}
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

fs.writeFileSync(path.join(root, 'docs', 'hd-demo.html'), buildHtml(false), 'utf8');
fs.writeFileSync(path.join(root, 'scripts', 'artifact_hd_demo_qr.html'), buildHtml(true), 'utf8');

console.log(JSON.stringify({
  zipName,
  size: zpkBuf.length,
  sizeKB,
  appId: devAppJson.app.appId,
  appType: devAppJson.app.appType,
  mode: devAppJson.packageInfo.mode,
  platforms: devAppJson.platforms.map((p) => p.deviceSource),
  zpkd1Url,
  httpsUrl,
}, null, 2));
