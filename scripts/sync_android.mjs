import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(__dirname, '..');
const assetsDir = path.join(root, 'android-app', 'app', 'src', 'main', 'assets');
const webDir = path.join(assetsDir, 'web');

fs.mkdirSync(webDir, { recursive: true });

// 1. Copy exact shared game logic modules
for (const file of ['species.js', 'quests.js', 'engine.js']) {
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

const bundle = `(function(global){
"use strict";
${spCode}
${qCode}
${engCode}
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
  createBehaviorState, triggerHappyBehavior, stepBehavior, resolveSpriteSrc
};
})(window);
`;
fs.writeFileSync(path.join(webDir, 'shared_bundle.js'), bundle, 'utf8');

// 3. Copy latest v2.0.16 HD assets cleanly
for (const dirName of ['bgs', 'sprites', 'sprites_sil', 'icons']) {
  const srcDir = path.join(root, 'watch-app', 'assets', 'trex3', dirName);
  const dstDir = path.join(assetsDir, dirName);
  fs.rmSync(dstDir, { recursive: true, force: true });
  fs.cpSync(srcDir, dstDir, { recursive: true });
}

console.log('Synced shared bundle + assets -> android-app/app/src/main/assets/ (bundle=' + bundle.length + ' bytes)');
