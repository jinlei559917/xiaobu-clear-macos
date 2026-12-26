'use strict';
// Sync pure JS business logic modules from sibling Windows Xiaobu Clear repo without touching macOS bridge layers.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const macRoot = path.resolve(__dirname, '..');
const winSrc = path.resolve(macRoot, '..', '小步清透版', 'src');
const macSrc = path.join(macRoot, 'web', 'src');

// Platform-independent pure modules that can be copied verbatim
const sharedModules = [
  'catalog.js',
  'planner.js',
  'agent.js',
  'dancer.js',
  'icons.js',
  'physics-audio.js',
  'duck-clear.js'
];

if (!fs.existsSync(winSrc)) {
  console.error(`Windows source directory not found: ${winSrc}`);
  process.exit(1);
}

for (const file of sharedModules) {
  fs.copyFileSync(path.join(winSrc, file), path.join(macSrc, file));
  console.log(`Synced ${file}`);
}

console.log('Done. Run `node web/build.mjs` to rebuild web/dist/ui.html.');
