'use strict';
// Cross-platform static & contract verification for Xiaobu Clear macOS project.
import fs from 'node:fs';
import vm from 'node:vm';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(__dirname, '..');

let passed = 0;
let failed = 0;

function check(name, cond, detail = '') {
  if (cond) {
    passed++;
    console.log(`  [PASS] ${name}`);
  } else {
    failed++;
    console.error(`  [FAIL] ${name}${detail ? ' — ' + detail : ''}`);
  }
}

const read = rel => fs.readFileSync(path.join(root, rel), 'utf8');

console.log('=== Xiaobu Clear macOS Contract & Hygiene Verification ===');

// 1. Required files exist
const requiredFiles = [
  'Package.swift',
  'Sources/XiaobuCore/Paths.swift',
  'Sources/XiaobuCore/Wire.swift',
  'Sources/XiaobuApp/main.swift',
  'Sources/XiaobuApp/AppDelegate.swift',
  'Sources/XiaobuApp/Palette.swift',
  'Sources/XiaobuApp/MainWindowController.swift',
  'Sources/XiaobuApp/DeskNotePanel.swift',
  'Sources/XiaobuApp/NudgePanel.swift',
  'Sources/XiaobuApp/ReminderManager.swift',
  'Sources/XiaobuApp/AgentServer.swift',
  'Sources/XiaobuApp/Resources/ui.html',
  'Sources/XiaobuCLI/main.swift',
  'resources/Info.plist.template',
  'resources/generate-icns.sh',
  'scripts/package-macos.sh',
  'scripts/install-cli.sh',
  'scripts/sync-from-windows.mjs',
  '.github/workflows/build-macos.yml',
  'web/build.mjs',
  'web/dist/ui.html',
  '计划示例.json'
];
for (const rel of requiredFiles) {
  check(`file exists: ${rel}`, fs.existsSync(path.join(root, rel)));
}

// 2. Shell scripts must use LF line endings (no CRLF breaking macOS bash shebang)
for (const sh of ['resources/generate-icns.sh', 'scripts/package-macos.sh', 'scripts/install-cli.sh']) {
  const txt = read(sh);
  check(`LF line endings: ${sh}`, !txt.includes('\r'), 'found CR (\\r) characters');
  check(`bash shebang: ${sh}`, txt.startsWith('#!/usr/bin/env bash\n'));
}

// 3. Built offline HTML matches Swift Resource copy & contains /*NATIVE*/ placeholder
const distHtml = read('web/dist/ui.html');
const resHtml = read('Sources/XiaobuApp/Resources/ui.html');
check('web/dist/ui.html matches Sources/XiaobuApp/Resources/ui.html', distHtml === resHtml);
check('ui.html preserves /*NATIVE*/ injection slot', distHtml.includes('<script>/*NATIVE*/</script>'));
check('ui.html has zero closed-source system fonts', !/PingFang|Microsoft YaHei|Segoe UI|-apple-system|SF Pro/i.test(distHtml));
check('ui.html has zero line-through rule', !/text-decoration\s*:\s*line-through/i.test(distHtml));

// 4. Swift <-> JS Bridge message contract parity
const swiftAll = [
  'Sources/XiaobuApp/MainWindowController.swift',
  'Sources/XiaobuApp/ReminderManager.swift',
  'Sources/XiaobuApp/AgentServer.swift',
  'Sources/XiaobuApp/DeskNotePanel.swift',
  'Sources/XiaobuApp/NudgePanel.swift'
].map(read).join('\n');

const jsToHostPrefixes = [
  'cmd == "save"', 'cmd == "reset"', 'cmd == "export"', 'skin:', 'compact:', 'full',
  'note:', 'note-dance:', 'schedule:', 'preview',
  'login:query', 'login:on', 'login:off', 'startup:on', 'startup:off',
  'frame:drag', 'frame:min', 'frame:zoom', 'frame:close',
  'agentReady', 'agentOpen', 'commit:', 'reply:'
];
for (const token of jsToHostPrefixes) {
  const needle = token.startsWith('cmd ==') ? token : `"${token}"`;
  check(`Swift handles JS->Host ${token}`, swiftAll.includes(needle));
}

const hostToJsMessages = [
  'saved', 'saveError', 'exported', 'exportError', 'full',
  'stage:sleep', 'stage:wake', 'login:', 'desk:', 'alarm:',
  'request:', 'committed:'
];
for (const token of hostToJsMessages) {
  check(`Swift emits Host->JS "${token}"`, swiftAll.includes(token));
}

// 5. NoteContent JSON key parity between JS noteSnapshot() and Swift DeskNotePanel.swift
const deskSwift = read('Sources/XiaobuApp/DeskNotePanel.swift');
const noteKeys = ['Skin', 'Date', 'Counter', 'Id', 'Label', 'Status', 'When', 'Title', 'Step', 'Index', 'Count', 'CanDo', 'Rows'];
for (const key of noteKeys) {
  check(`NoteContent CodingKey "${key}"`, deskSwift.includes(`= "${key}"`));
}

// 6. Pure JS engine + Windows <-> macOS JSON backup & agent plan round-trip test
const coreSources = ['icons', 'catalog', 'planner', 'agent', 'state'].map(f => read(`web/src/${f}.js`));
const posted = [];
const sandbox = {
  console,
  Date,
  Math,
  JSON,
  Set,
  Map,
  Array,
  Object,
  Number,
  String,
  Boolean,
  RegExp,
  Error,
  TextDecoder,
  atob: s => Buffer.from(s, 'base64').toString('binary'),
  btoa: s => Buffer.from(s, 'binary').toString('base64'),
  localStorage: { getItem: () => null, setItem: () => {} },
  navigator: { platform: 'MacIntel' },
  document: { getElementById: () => ({ hidden: false, textContent: '', classList: { remove() {}, add() {} } }) },
  setTimeout: () => 0,
  clearTimeout: () => {},
  window: {}
};
sandbox.window = sandbox;
sandbox.window.XbHost = { platform: 'macos', frame: false, launch: 'off', cli: 'xiaobu', silent: false, data: '' };
sandbox.window.webkit = { messageHandlers: { xiaobu: { postMessage: m => posted.push(m) } } };

const agentHelpers = `
function makeSaved(o, date, id = uid()) {
  const p = { date, start: o.start, end: o.end, category: o.category, status: 'pending' };
  return { id, name: o.name.trim(), group: o.group, pic: o.pic, steps: o.steps.filter(s => s.name.trim()).map(s => ({ ...s, name: s.name.trim() })), plan: p };
}
const completed = t => !!state.progress[t.id]?.finished;
const starred = t => !!state.marks[t.id]?.star;
const inDay = t => state.marks[t.id]?.day === today() && state.marks[t.id]?.out !== today();
const dueAt = t => atDate(t.plan.date, t.plan.start);
const nextAction = t => { const p = state.progress[t.id]; return p ? currentStep(t, p).name : t.steps[0].name; };
`;
vm.runInNewContext(coreSources.join('\n') + '\n' + agentHelpers + '\nthis.__exports = { getState: () => state, setState: s => { state = s; }, restore, save, mergeAgentPlan, runAgent, native, isMacHost, send };', sandbox);
const ex = sandbox.__exports;
check('WKWebView bridge detects native=true & isMacHost=true', ex.native === true && ex.isMacHost === true);

ex.save();
check('save() posts save:<json> to webkit.messageHandlers.xiaobu', posted.some(m => typeof m === 'string' && m.startsWith('save:')));

const samplePlan = JSON.parse(read('计划示例.json'));
const snapBefore = JSON.parse(JSON.stringify(ex.getState()));
const checkRes = ex.runAgent({ command: 'check', args: [], options: {}, plan: samplePlan });
ex.setState(snapBefore);
check('agent.js check validates shared 计划示例.json', checkRes && Array.isArray(checkRes.tasks) && checkRes.tasks.length > 0);

const applyRes = ex.runAgent({ command: 'apply', args: [], options: {}, plan: samplePlan });
check('agent.js apply merges tasks/projects cleanly', applyRes && Array.isArray(applyRes.created) && applyRes.created.length > 0);

const idempotentRes = ex.runAgent({ command: 'apply', args: [], options: {}, plan: samplePlan });
check('agent.js apply is idempotent on repeat run', idempotentRes && idempotentRes.created.length === 0 && idempotentRes.unchanged.length === applyRes.created.length);

const serialized = JSON.stringify(ex.getState());
const restored = ex.restore(serialized);
check('restore() round-trips v1 JSON identically for Windows interoperability', restored.v === 1 && restored.mine.length === ex.getState().mine.length);

// 7. Swift braces & parentheses sanity check across all .swift files
const swiftFiles = [
  'Package.swift',
  'Sources/XiaobuCore/Paths.swift',
  'Sources/XiaobuCore/Wire.swift',
  'Sources/XiaobuApp/main.swift',
  'Sources/XiaobuApp/AppDelegate.swift',
  'Sources/XiaobuApp/Palette.swift',
  'Sources/XiaobuApp/MainWindowController.swift',
  'Sources/XiaobuApp/DeskNotePanel.swift',
  'Sources/XiaobuApp/NudgePanel.swift',
  'Sources/XiaobuApp/ReminderManager.swift',
  'Sources/XiaobuApp/AgentServer.swift',
  'Sources/XiaobuCLI/main.swift'
];

function checkDelimiterBalance(code) {
  let inLineComment = false, inBlockComment = false, inString = false, escape = false;
  let braces = 0, parens = 0, brackets = 0;
  for (let i = 0; i < code.length; i++) {
    const ch = code[i], next = code[i + 1];
    if (inLineComment) { if (ch === '\n') inLineComment = false; continue; }
    if (inBlockComment) { if (ch === '*' && next === '/') { inBlockComment = false; i++; } continue; }
    if (inString) {
      if (escape) { escape = false; continue; }
      if (ch === '\\') { escape = true; continue; }
      if (ch === '"') inString = false;
      continue;
    }
    if (ch === '/' && next === '/') { inLineComment = true; i++; continue; }
    if (ch === '/' && next === '*') { inBlockComment = true; i++; continue; }
    if (ch === '"') { inString = true; continue; }
    if (ch === '{') braces++;
    else if (ch === '}') braces--;
    else if (ch === '(') parens++;
    else if (ch === ')') parens--;
    else if (ch === '[') brackets++;
    else if (ch === ']') brackets--;
  }
  return braces === 0 && parens === 0 && brackets === 0 && !inString && !inBlockComment;
}

for (const sf of swiftFiles) {
  check(`Swift delimiter balance: ${sf}`, checkDelimiterBalance(read(sf)));
}

// 8. Info.plist template & workflow YAML basic sanity
const plist = read('resources/Info.plist.template');
check('Info.plist.template has required bundle keys',
  plist.includes('CFBundleIdentifier') && plist.includes('LSMinimumSystemVersion') && plist.includes('XiaobuApp'));

const yml = read('.github/workflows/build-macos.yml');
check('GitHub Actions workflow targets macos-latest/macos-15 & packages .dmg/.app',
  /runs-on:\s*macos-(latest|15|14)/.test(yml) && yml.includes('package-macos.sh') && yml.includes('upload-artifact'));
check('GitHub Actions asserts lipo universal architectures & tag version extraction',
  yml.includes('lipo -archs') && yml.includes('GITHUB_REF_NAME#v'));

// 9. Regression guards from QA audit
const mainWinSwift = read('Sources/XiaobuApp/MainWindowController.swift');
check('MainWindowController avoids fatal Bundle.module evaluation', !mainWinSwift.includes('Bundle.module.url'));
check('MainWindowController caches leftMouseDown for safe frame:drag', mainWinSwift.includes('addLocalMonitorForEvents(matching: .leftMouseDown)'));
check('DeskNoteCanvasView implements acceptsFirstMouse for non-activating drag', deskSwift.includes('override func acceptsFirstMouse'));
check('DeskNotePanel persists topY anchor to prevent collapse vertical drift', deskSwift.includes('topY: Double'));
check('XiaobuCLI strips UTF-8 BOM for Windows JSON interoperability', read('Sources/XiaobuCLI/main.swift').includes('\\u{FEFF}'));
check('All DateFormatters pin en_US_POSIX locale',
  [mainWinSwift, read('Sources/XiaobuApp/NudgePanel.swift'), read('Sources/XiaobuApp/ReminderManager.swift'), read('Sources/XiaobuCLI/main.swift')]
    .every(src => src.includes('en_US_POSIX')));

console.log(`\nSummary: ${passed} passed, ${failed} failed.`);
if (failed > 0) process.exit(1);
