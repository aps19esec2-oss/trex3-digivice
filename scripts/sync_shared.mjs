import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(__dirname, '..');
const sharedDir = path.join(root, 'shared');
const targetDir = path.join(root, 'watch-app', 'utils');

fs.mkdirSync(targetDir, { recursive: true });
for (const file of ['species.js', 'quests.js', 'engine.js']) {
  fs.copyFileSync(path.join(sharedDir, file), path.join(targetDir, file));
  console.log(`Synced shared/${file} -> watch-app/utils/${file}`);
}
