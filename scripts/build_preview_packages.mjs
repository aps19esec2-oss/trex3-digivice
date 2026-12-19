import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import { fileURLToPath } from 'node:url';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const zpm = require('@zeppos/zpm');
const JSZip = require('jszip');

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(__dirname, '..');
const outDir = path.join(root, 'docs', 'packages');
fs.mkdirSync(outDir, { recursive: true });

// Amazfit T-Rex 3 (matterhorn) + Amazfit T-Rex 3 Pro 48mm (rocky) — both 480x480 ZPS
const TREX3_SOURCES = [8716544, 8716545, 8716547, 10551552, 10551553, 10551555];

async function buildPreview(projectRelDir, baseName) {
  const projectDir = path.join(root, projectRelDir);
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), `zpm-preview-${baseName}-`));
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
      throw new Error(`Expected 1 .zpk in ${zabName}, got ${zpkNames.length}: ${zpkNames.join(', ')}`);
    }

    const zpkBuf = await outer.file(zpkNames[0]).async('nodebuffer');

    // Verify inner app.json mode & platforms
    const zpkZip = await JSZip.loadAsync(zpkBuf);
    const devZip = await JSZip.loadAsync(await zpkZip.file('device.zip').async('nodebuffer'));
    const devAppJson = JSON.parse(await devZip.file('app.json').async('string'));

    if (devAppJson?.packageInfo?.mode !== 'preview') {
      throw new Error(`Expected packageInfo.mode === 'preview', got ${devAppJson?.packageInfo?.mode}`);
    }

    // Write both .zip (matches zeus preview --local Content-Type: application/zip) and .zpk
    const suffix = baseName === 'trex3-digivice-watchface' ? 'v4' : 'v3';
    const zipPath = path.join(outDir, `${baseName}-${suffix}.zip`);
    const zpkPath = path.join(outDir, `${baseName}.zpk`);
    fs.writeFileSync(zipPath, zpkBuf);
    fs.writeFileSync(zpkPath, zpkBuf);

    return {
      baseName,
      zipPath,
      zpkPath,
      size: zpkBuf.length,
      appId: devAppJson.app.appId,
      appType: devAppJson.app.appType,
      version: devAppJson.app.version.name,
      mode: devAppJson.packageInfo.mode,
      platforms: devAppJson.platforms.map((p) => p.deviceSource),
      permissions: devAppJson.permissions,
    };
  } finally {
    fs.rmSync(tmp, { recursive: true, force: true });
  }
}

const results = [];
results.push(await buildPreview('watch-app', 'trex3-digivice-app'));
results.push(await buildPreview('watchface', 'trex3-digivice-watchface'));

console.log('\n=== Preview Build Summary ===');
console.log(JSON.stringify(results, null, 2));
