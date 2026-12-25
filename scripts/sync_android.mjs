import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(__dirname, '..');
const assetsDir = path.join(root, 'android-app', 'app', 'src', 'main', 'assets');
const webDir = path.join(assetsDir, 'web');

fs.mkdirSync(webDir, { recursive: true });

// 1. Copy exact shared game logic modules
for (const file of ['species.js', 'quests.js', 'engine.js', 'pvp.js']) {
  fs.copyFileSync(path.join(root, 'shared', file), path.join(webDir, file));
}

// 2. Also build a classic non-module bundle (window.DMC) so file:// WebView works on ALL Android versions
function stripEsModuleSyntax(code) {
  return code
    .replace(/^import\s+[\s\S]*?from\s+['"][^'"]+['"];?\s*$/gm, '')
    .replace(/^export\s+(const|let|var|function|class)\s+/gm, '$1 ')
    .replace(/^export\s*\{[\s\S]*?\};?\s*$/gm, '');
}

const spCode = stripEsModuleSyntax(fs.readFileSync(path.join(root, 'shared', 'species.js'), 'utf8'));
const qCode = stripEsModuleSyntax(fs.readFileSync(path.join(root, 'shared', 'quests.js'), 'utf8'));
const engCode = stripEsModuleSyntax(fs.readFileSync(path.join(root, 'shared', 'engine.js'), 'utf8'));
const pvpCode = stripEsModuleSyntax(fs.readFileSync(path.join(root, 'shared', 'pvp.js'), 'utf8'));

const bundle = `(function(global){
"use strict";
${spCode}
${qCode}
${engCode}
${pvpCode}
global.DMC = {
  STAGE, STAGE_NAMES, STAGE_EVO_MS, ATTR_NAMES,
  SPECIES, SPECIES_ORDER, DEX_SPECIES, getSpecies,
  BACKGROUNDS, BG_ORDER, QUEST_AREAS_V1, QUEST_AREAS_V2,
  getQuestAreas, getQuestArea, getTimeOfDayPhase, resolveBgAsset,
  createInitialState, hydrateState, tickTime,
  feedMeat, feedProtein, cleanPoop, healPet,
  toggleLights, toggleColdMode, backupAndSwap,
  canJogress, triggerJogress, getAlertInfo,
  getEffortHearts, getWinRatio, getEffectivePower,
  getNextV1TrainPattern, finishV1Training, finishV2Training,
  resolveSingleBattle, unlockBackground, rebirth,
  getSleepWindow, isScheduledSleepHour,
  createBehaviorState, triggerHappyBehavior, stepBehavior, resolveSpriteSrc,
  makeSeededRng, extractPvpCode, makePvpShareUrl, makePvpDeepLink,
  encodeFighterCode, encodeResultCode, decodePvpCode,
  simulateSeededDuel, resolvePvpDuel
};
})(window);
`;
fs.writeFileSync(path.join(webDir, 'shared_bundle.js'), bundle, 'utf8');

// 3. Bundle node_modules/qrcode/lib/core into a 100% offline browser QR matrix encoder (window.QRMatrix)
function buildQrLib() {
  const qrCoreDir = path.join(root, 'node_modules', 'qrcode', 'lib', 'core');
  if (!fs.existsSync(qrCoreDir)) {
    throw new Error('Missing node_modules/qrcode/lib/core — run npm install');
  }
  const modules = {};
  const dijkstraPath = path.join(root, 'node_modules', 'dijkstrajs', 'dijkstra.js');
  modules['dijkstrajs.js'] = fs.readFileSync(dijkstraPath, 'utf8');
  const queue = ['./qrcode.js'];
  const visited = new Set();

  while (queue.length > 0) {
    const rel = queue.shift();
    const norm = rel.startsWith('./') ? rel.slice(2) : rel;
    const withExt = norm.endsWith('.js') ? norm : norm + '.js';
    if (visited.has(withExt)) continue;
    visited.add(withExt);
    const full = path.join(qrCoreDir, withExt);
    const src = fs.readFileSync(full, 'utf8');
    modules[withExt] = src;
    for (const m of src.matchAll(/require\(['"](\.\/[^'"]+)['"]\)/g)) {
      queue.push(m[1]);
    }
  }

  let out = `(function(global){\n"use strict";\nconst __mods = {\n`;
  for (const [k, src] of Object.entries(modules)) {
    out += JSON.stringify(k) + `: function(require, module, exports) {\n${src}\n},\n`;
  }
  out += `};\nconst __cache = {};\nfunction __req(id) {\n`;
  out += `  let k = id.startsWith('./') ? id.slice(2) : id;\n`;
  out += `  if (!k.endsWith('.js')) k += '.js';\n`;
  out += `  if (__cache[k]) return __cache[k].exports;\n`;
  out += `  const mod = { exports: {} };\n`;
  out += `  __cache[k] = mod;\n`;
  out += `  __mods[k](__req, mod, mod.exports);\n`;
  out += `  return mod.exports;\n`;
  out += `}\n`;
  out += `const QR = __req('./qrcode.js');\n`;
  out += `global.QRMatrix = {\n`;
  out += `  create: function(text, ec) { return QR.create(String(text || ''), { errorCorrectionLevel: ec || 'M' }).modules; },\n`;
  out += `  drawToCanvas: function(canvas, text, opts) {\n`;
  out += `    const o = opts || {};\n`;
  out += `    const mod = QR.create(String(text || ''), { errorCorrectionLevel: o.ec || 'M' }).modules;\n`;
  out += `    const n = mod.size;\n`;
  out += `    const margin = o.margin != null ? o.margin : 2;\n`;
  out += `    const targetPx = o.size || 240;\n`;
  out += `    const scale = Math.max(1, Math.floor(targetPx / (n + margin * 2)));\n`;
  out += `    const full = (n + margin * 2) * scale;\n`;
  out += `    canvas.width = full; canvas.height = full;\n`;
  out += `    const ctx = canvas.getContext('2d');\n`;
  out += `    ctx.fillStyle = o.light || '#ffffff';\n`;
  out += `    ctx.fillRect(0, 0, full, full);\n`;
  out += `    ctx.fillStyle = o.dark || '#0f172a';\n`;
  out += `    for (let r = 0; r < n; r += 1) {\n`;
  out += `      for (let c = 0; c < n; c += 1) {\n`;
  out += `        if (mod.get(r, c)) ctx.fillRect((c + margin) * scale, (r + margin) * scale, scale, scale);\n`;
  out += `      }\n`;
  out += `    }\n`;
  out += `    return { size: n, width: full, height: full };\n`;
  out += `  }\n`;
  out += `};\n})(window);\n`;

  fs.writeFileSync(path.join(webDir, 'qr_lib.js'), out, 'utf8');
  return out.length;
}

const qrBytes = buildQrLib();

// 4. Copy latest v2.0.16 HD assets cleanly
for (const dirName of ['bgs', 'sprites', 'sprites_sil', 'icons']) {
  const srcDir = path.join(root, 'watch-app', 'assets', 'trex3', dirName);
  const dstDir = path.join(assetsDir, dirName);
  fs.rmSync(dstDir, { recursive: true, force: true });
  fs.cpSync(srcDir, dstDir, { recursive: true });
}

console.log('Synced shared bundle + QR lib + assets -> android-app/app/src/main/assets/ (bundle=' + bundle.length + ' bytes, qr_lib=' + qrBytes + ' bytes)');
