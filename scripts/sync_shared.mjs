import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(__dirname, '..');
const sharedDir = path.join(root, 'shared');
const targets = [
  path.join(root, 'watch-app', 'utils'),
  path.join(root, 'watchface', 'utils'),
];

for (const targetDir of targets) {
  fs.mkdirSync(targetDir, { recursive: true });
  for (const file of ['species.js', 'quests.js', 'engine.js']) {
    fs.copyFileSync(path.join(sharedDir, file), path.join(targetDir, file));
    console.log(`Synced shared/${file} -> ${path.relative(root, path.join(targetDir, file))}`);
  }
}
