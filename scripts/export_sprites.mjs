import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { PALETTE, SPRITES, ICONS } from '../shared/sprites_data.js';
import { SPECIES_ORDER } from '../shared/species.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const outPath = path.join(__dirname, 'sprites.json');

// Validate all sprites & icons are strictly 16x16 and every char exists in PALETTE
let errors = 0;
for (const id of SPECIES_ORDER) {
  const frames = SPRITES[id];
  if (!frames || frames.length !== 2) {
    console.error(`Missing 2 frames for species: ${id}`);
    errors += 1;
    continue;
  }
  frames.forEach((grid, fi) => {
    if (grid.length !== 16) {
      console.error(`${id} frame ${fi} has ${grid.length} rows (expected 16)`);
      errors += 1;
    }
    grid.forEach((row, ri) => {
      if (row.length !== 16) {
        console.error(`${id} frame ${fi} row ${ri} has length ${row.length} (expected 16): "${row}"`);
        errors += 1;
      }
      for (const ch of row) {
        if (!(ch in PALETTE)) {
          console.error(`${id} frame ${fi} row ${ri} unknown color key '${ch}'`);
          errors += 1;
        }
      }
    });
  });
}

for (const [name, grid] of Object.entries(ICONS)) {
  if (grid.length !== 16) {
    console.error(`Icon ${name} has ${grid.length} rows (expected 16)`);
    errors += 1;
  }
  grid.forEach((row, ri) => {
    if (row.length !== 16) {
      console.error(`Icon ${name} row ${ri} has length ${row.length} (expected 16): "${row}"`);
      errors += 1;
    }
    for (const ch of row) {
      if (!(ch in PALETTE)) {
        console.error(`Icon ${name} row ${ri} unknown color key '${ch}'`);
        errors += 1;
      }
    }
  });
}

if (errors > 0) {
  console.error(`Sprite validation failed with ${errors} error(s).`);
  process.exit(1);
}

fs.writeFileSync(outPath, JSON.stringify({ palette: PALETTE, sprites: SPRITES, icons: ICONS }, null, 2));
console.log(`Exported ${SPECIES_ORDER.length} species (2 frames each) + ${Object.keys(ICONS).length} icons -> ${outPath}`);
