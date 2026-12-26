'use strict';
// Zero-dependency offline single-file HTML builder for Xiaobu Clear (macOS V5C)
import fs from 'node:fs';
import vm from 'node:vm';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const rootDir = path.resolve(__dirname, '..');
const srcDir = path.join(__dirname, 'src');
const distDir = path.join(__dirname, 'dist');
const swiftResDir = path.join(rootDir, 'Sources', 'XiaobuApp', 'Resources');

const get = f => fs.readFileSync(path.join(srcDir, f), 'utf8');

const jsOrder = [
  'icons',
  'physics-audio',
  'dancer',
  'catalog',
  'planner',
  'agent',
  'state',
  'duck-clear',
  'views-core',
  'views-plan',
  'panels',
  'splash-events'
];

const sources = jsOrder.map(f => get(f + '.js')).join('\n');
new vm.Script(sources, { filename: 'xiaobu-clear-macos-bundle.js' });

const logo = vm.runInNewContext(get('icons.js') + '\nlogoFavicon');
const css = get('clear.css');
const html = get('index.html')
  .replace('<!--ICON-->', () => encodeURIComponent(logo))
  .replace('/*STYLE*/', () => css)
  .replace('/*JS*/', () => sources);

fs.mkdirSync(distDir, { recursive: true });
fs.mkdirSync(swiftResDir, { recursive: true });

const distHtml = path.join(distDir, 'ui.html');
const resHtml = path.join(swiftResDir, 'ui.html');
const standaloneHtml = path.join(rootDir, '小步_清透版_离线网页.html');

fs.writeFileSync(distHtml, html, 'utf8');
fs.writeFileSync(resHtml, html, 'utf8');
fs.writeFileSync(standaloneHtml, html, 'utf8');

console.log(`Built Xiaobu Clear macOS offline UI: ${(html.length / 1024).toFixed(1)} KB`);
console.log(`  -> ${path.relative(rootDir, distHtml)}`);
console.log(`  -> ${path.relative(rootDir, resHtml)}`);
console.log(`  -> ${path.relative(rootDir, standaloneHtml)}`);
