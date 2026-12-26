'use strict';
// State, XSS-safe DOM helpers, and full backwards-compatible v1.7 migration
const hasWebView2 = !!window.chrome?.webview;
const hasWKHost = !!window.webkit?.messageHandlers?.xiaobu;
const native = !!(window.XbHost && (hasWebView2 || hasWKHost));
const isMacHost = window.XbHost?.platform === 'macos' || (!window.XbHost && /Mac/i.test(navigator.platform || ''));
const hostListeners = [];
window.__xbReceive = msg => {
  for (const fn of hostListeners) {
    try { fn(msg); } catch (_) {}
  }
};
function onHostMessage(fn) {
  hostListeners.push(fn);
  if (hasWebView2) window.chrome.webview.addEventListener('message', e => fn(e.data));
}
const storeKey = 'xiaobu.clear.v1';
const legacyKeys = ['xiaobu.duomotion.v1', 'xiaobu.steps.v1'];

const byId = id => document.getElementById(id);
const escHtml = s => String(s ?? '').replace(/[&"'<>]/g, c => ({ '&': '&amp;', '"': '&quot;', "'": '&#39;', '<': '&lt;', '>': '&gt;' }[c]));
const esc = escHtml;
function setHtml(el, markup) { if (el) el.innerHTML = markup; }

const formatTime = s => s === 0 ? '不计时' : s < 60 ? s + ' 秒' : (s / 60) + ' 分钟';
const uid = () => 'u' + Date.now().toString(36) + Math.random().toString(36).slice(2, 9);
const dayKey = d => d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
const today = () => dayKey(new Date());

const clearTones = Object.freeze({
  skylight: { name: '晴雾天光', skinKey: 'skylight' },
  warm: { name: '暖晨日光', skinKey: 'warm' },
  seaglass: { name: '海玻璃青', skinKey: 'seaglass' }
});

const fresh = () => ({
  v: 1,
  active: 'room',
  mine: [],
  progress: {},
  marks: {},
  log: [],
  prefs: {
    theme: 'light',
    tone: 'skylight',
    skin: 'skylight',
    glassScale: 1,
    reduceTransparency: false,
    quiet: false,
    dance: true,
    sound: true,
    still: false,
    welcome: true,
    note: null,
    defaultTime: -1
  }
});

const initial = () => ({ at: 0, level: 0, done: [], finished: false });
const validString = (s, m) => typeof s === 'string' && s.length <= m;

function mapLegacyAppearance(srcPrefs) {
  let theme = srcPrefs.theme === 'dark' ? 'dark' : 'light';
  let tone = Object.hasOwn(clearTones, srcPrefs.tone) ? srcPrefs.tone : 'skylight';
  if (!srcPrefs.theme && typeof srcPrefs.skin === 'string') {
    if (srcPrefs.skin === 'night' || srcPrefs.skin === 'magic' || srcPrefs.skin === 'dark') theme = 'dark';
    else if (srcPrefs.skin === 'gold' || srcPrefs.skin === 'blossom' || srcPrefs.skin === 'warm') tone = 'warm';
    else if (srcPrefs.skin === 'coast' || srcPrefs.skin === 'pine' || srcPrefs.skin === 'seaglass') tone = 'seaglass';
  }
  const skin = theme === 'dark' ? 'dark' : tone;
  const rawScale = Number(srcPrefs.glassScale);
  const glassScale = Number.isFinite(rawScale) ? Math.min(1.3, Math.max(0.6, rawScale)) : 1;
  return { theme, tone, skin, glassScale, reduceTransparency: srcPrefs.reduceTransparency === true };
}

function restore(raw) {
  const src = JSON.parse(raw);
  const data = fresh();
  const check = valid => { if (!valid) throw new Error('格式有误'); };
  check(src?.v === 1 && Array.isArray(src.mine) && Array.isArray(src.log) && src.progress && src.prefs);
  const ids = new Set(catalog.map(t => t.id));
  const keys = new Set();
  data.mine = src.mine.map(t => {
    check(typeof t.id === 'string' && /^u[a-z0-9]{5,40}$/.test(t.id) && !ids.has(t.id) && validString(t.name, 60) && t.name.trim() && Array.isArray(t.steps) && t.steps.length > 0 && t.steps.length <= 50);
    ids.add(t.id);
    const plan = cleanPlan(t.plan);
    const agent = plan && readAgentMeta(t.agent);
    if (plan) {
      const key = agent?.id || t.id;
      check(!keys.has(key));
      keys.add(key);
    }
    return {
      id: t.id,
      name: t.name,
      ...(plan ? { plan } : {}),
      ...(agent ? { agent } : {}),
      group: Object.hasOwn(groups, t.group) ? t.group : 'leaf',
      pic: Object.hasOwn(pictures, t.pic) ? t.pic : 'paper',
      steps: t.steps.map(s => {
        check(validString(s.name, 80) && s.name.trim() && validString(s.hint, 180) && validString(s.tiny, 100) && timeOptions.includes(s.time));
        return step(s.name, s.hint, s.tiny, s.time);
      })
    };
  });
  const tasks = [...data.mine, ...catalog];
  if (ids.has(src.active)) data.active = src.active;
  for (const task of tasks) {
    const p = src.progress[task.id];
    const fits = n => Number.isInteger(n) && n >= 0 && n < task.steps.length;
    if (!p || !fits(p.at)) continue;
    const dest = {
      at: p.at,
      level: [1, 2].includes(p.level) ? p.level : 0,
      done: Array.isArray(p.done) ? p.done.filter(fits) : [],
      finished: p.finished === true
    };
    const prior = p.beforeCheck;
    if (dest.finished && prior && fits(prior.at) && Array.isArray(prior.done)) {
      dest.beforeCheck = {
        at: prior.at,
        level: [1, 2].includes(prior.level) ? prior.level : 0,
        done: prior.done.filter(fits),
        status: ['started', 'pending', 'skipped'].includes(prior.status) ? prior.status : undefined
      };
    }
    if (timeOptions.includes(p.seconds)) dest.seconds = p.seconds;
    if (p.timer && timeOptions.includes(p.timer.total) && Number.isFinite(p.timer.left) && p.timer.left >= 0 && p.timer.left <= p.timer.total * 1000) {
      const a = p.timer;
      dest.timer = { total: a.total, left: a.left, end: Number.isFinite(a.end) && a.end > 0 ? a.end : 0, paused: !!a.paused };
      if (task.id !== data.active && dest.timer.end) hold(dest.timer);
    }
    data.progress[task.id] = dest;
  }
  const logIds = new Set();
  data.log = src.log.map(e => {
    check(typeof e.id === 'string' && /^u[a-z0-9]{5,40}$/.test(e.id) && !logIds.has(e.id) && validString(e.task, 60) && validString(e.name, 80) && validString(e.note, 500) && Number.isFinite(e.when) && e.when > 0 && e.when < 9e13);
    logIds.add(e.id);
    return { id: e.id, task: e.task, name: e.name, when: e.when, note: e.note, small: !!e.small };
  });
  for (const t of tasks) {
    const m = src.marks?.[t.id];
    if (!m || typeof m !== 'object') continue;
    const opt = {};
    for (const k of ['day', 'out']) {
      if (typeof m[k] === 'string' && /^\d{4}-\d\d-\d\d$/.test(m[k]) && dayAdd(m[k], 0) === m[k]) opt[k] = m[k];
    }
    if (m.star === true) opt.star = true;
    if (typeof m.finished === 'string' && logIds.has(m.finished)) opt.finished = m.finished;
    if (Object.keys(opt).length) data.marks[t.id] = opt;
  }
  const look = mapLegacyAppearance(src.prefs);
  data.prefs = {
    ...look,
    dance: src.prefs.dance !== false,
    sound: src.prefs.sound !== false,
    quiet: src.prefs.quiet === true,
    still: src.prefs.still === true,
    welcome: src.prefs.welcome !== false,
    note: typeof src.prefs.note === 'boolean' ? src.prefs.note : null,
    defaultTime: timeOptions.includes(src.prefs.defaultTime) ? src.prefs.defaultTime : -1
  };
  return data;
}

function warning(msg) {
  const el = byId('warning');
  el.hidden = !msg;
  el.textContent = msg || '';
}

let noticeTimer, noticeExitTimer;
function notice(text) {
  const e = byId('toast');
  clearTimeout(noticeTimer);
  clearTimeout(noticeExitTimer);
  e.classList.remove('is-exiting');
  e.textContent = text;
  e.hidden = false;
  noticeTimer = setTimeout(() => {
    if (typeof reduceMotion === 'function' && reduceMotion()) { e.hidden = true; return; }
    e.classList.add('is-exiting');
    noticeExitTimer = setTimeout(() => { e.hidden = true; e.classList.remove('is-exiting'); }, 160);
  }, 2600);
}

function send(msg) {
  if (!native) return;
  if (hasWKHost) window.webkit.messageHandlers.xiaobu.postMessage(msg);
  else if (hasWebView2) window.chrome.webview.postMessage(msg);
}

function loadData() {
  try {
    let raw = '';
    if (native) {
      if (window.XbHost.data === '!') throw new Error('host read error');
      raw = window.XbHost.data ? new TextDecoder().decode(Uint8Array.from(atob(window.XbHost.data), c => c.charCodeAt(0))) : '';
    } else {
      raw = localStorage.getItem(storeKey) || localStorage.getItem(legacyKeys[0]) || localStorage.getItem(legacyKeys[1]) || '';
    }
    return raw ? restore(raw) : fresh();
  } catch (_) {
    blocked = true;
    warning('暂时无法读取本机记录。为保护原数据，本次仅临时使用，可在设置里导出备份。');
    return fresh();
  }
}

let blocked = false;
let state = loadData();

function save() {
  if (blocked) return false;
  try {
    state.prefs.skin = state.prefs.theme === 'dark' ? 'dark' : (state.prefs.tone || 'skylight');
    const raw = JSON.stringify(state);
    if (native) send('save:' + raw);
    else localStorage.setItem(storeKey, raw);
    return true;
  } catch (_) {
    warning('自动保存未成功，请先在设置里导出备份。');
    return false;
  }
}

const lookup = id => state.mine.find(t => t.id === id) || base(id);
const custom = t => t.id.startsWith('u');
const current = () => lookup(state.active);
const progress = (id = state.active) => state.progress[id] || (state.progress[id] = initial());

function currentStep(task = current(), p = progress()) {
  const normal = task.steps[p.at];
  if (!p.level) return normal;
  if (p.level === 2) return step('轻轻动一下手指', '这就是眼下的全部。动一下就可以停。', '', 0);
  return step(normal.tiny || '看一眼要用到的东西', '只做这个小动作就好，其他的留到后面。', '', 15);
}

function duration() {
  const d = state.prefs.defaultTime;
  return progress().seconds ?? progress().timer?.total ?? (d === -1 ? currentStep().time : d);
}
function left(t) { return t.end ? Math.min(t.total * 1000, Math.max(0, t.end - Date.now())) : t.left; }
function hold(t) { if (!t || t.paused) return; t.left = left(t); t.end = 0; t.paused = true; }
function begin() { const p = progress(), d = duration(); p.timer = { total: d, left: d * 1000, end: d ? Date.now() + d * 1000 : 0, paused: false }; }
function resume(t) { t.paused = false; if (t.left > 0) t.end = Date.now() + t.left; }
function resetTime(p) { delete p.seconds; delete p.timer; }

function advance(id = state.active) {
  const p = progress(id), task = lookup(id);
  if (task.plan?.status === 'pending') task.plan.status = 'started';
  const before = JSON.parse(JSON.stringify(p));
  hold(before.timer);
  const memory = { id: uid(), task: task.name, name: currentStep(task, p).name, when: Date.now(), note: '', small: !!p.level };
  state.log.unshift(memory);
  resetTime(p);
  if (p.level) p.level--;
  else {
    if (!p.done.includes(p.at)) p.done.push(p.at);
    const next = task.steps.findIndex((_, i) => i > p.at && !p.done.includes(i));
    if (next < 0) { p.finished = true; (state.marks[id] ??= {}).finished = memory.id; }
    else p.at = next;
  }
  return { before, memory };
}
