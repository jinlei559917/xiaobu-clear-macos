'use strict';
// Core views: Navigation Rail, Now Focus Workbench, My Day / Important, Library, and Journal

let page = 'now', reward = null, resting = false, compact = false, group = 'all', rotation = 0, logLimit = 40;
let dayDraft = '', showDone = false, lastTick = '';
const modal = byId('modal');

const frames = {
  now: ['now', '现在'],
  day: ['sun', '我的一天'],
  schedule: ['calendar', '日程'],
  library: ['list', '清单'],
  journal: ['book', '足迹'],
  stars: ['star', '重要']
};
const navOrder = ['now', 'day', 'schedule', 'library', 'journal'];

const btn = (act, content, cls = '', extra = '') => `<button type="button" class="${cls}" data-do="${act}" ${extra}>${content}</button>`;
const ib = (act, ico, title, cls = 'icon-btn', size = 16) => btn(act, icon(ico, size), cls, `title="${escHtml(title)}" aria-label="${escHtml(title)}"`);
const mainBtn = (a, t, i = 'play', extraCls = '') => btn(a, (i ? icon(i, 15) : '') + `<span>${escHtml(t)}</span>`, 'lg-btn-accent' + (i ? ' has-ico' : '') + (extraCls ? ' ' + extraCls : ''));
const sideBtn = (a, t, i = '', extraCls = '') => btn(a, (i ? icon(i, 15) : '') + `<span>${escHtml(t)}</span>`, 'lg-btn-clear' + (i ? ' has-ico' : '') + (extraCls ? ' ' + extraCls : ''));
const txtBtn = (a, t, i = '', extraCls = '') => btn(a, (i ? icon(i, 14) : '') + `<span>${escHtml(t)}</span>`, 'ghost-btn' + (extraCls ? ' ' + extraCls : ''));

const allTasks = () => [...state.mine, ...catalog];
const marked = t => state.marks[t.id] || {};
const starred = t => !!marked(t).star;
const completed = t => !!state.progress[t.id]?.finished;
const dueAt = t => atDate(t.plan.date, t.plan.start);
const nextAction = t => currentStep(t, state.progress[t.id] || initial()).name;

function inDay(t, date = today()) {
  const m = marked(t);
  return m.out !== date && (m.day === date || (t.plan?.date === date && t.plan.status !== 'skipped'));
}
function flexibleToday(t) { return !t.plan || (t.plan.date !== today() && inDay(t)); }
function dayItems() { const d = today(); return allTasks().filter(t => inDay(t, d)); }
function starItems() { return allTasks().filter(starred); }

function todaySteps() {
  const d = today();
  return state.log.filter(e => dayKey(new Date(e.when)) === d).length;
}

function completedAtLabel(t) {
  const logId = marked(t).finished;
  if (!logId) return '';
  const entry = state.log.find(e => e.id === logId);
  if (!entry) return '';
  const dt = new Date(entry.when);
  return '完成于 ' + String(dt.getHours()).padStart(2, '0') + ':' + String(dt.getMinutes()).padStart(2, '0');
}

function syncAppearance() {
  const root = document.documentElement;
  const theme = state.prefs.theme === 'dark' ? 'dark' : 'light';
  const tone = Object.hasOwn(clearTones, state.prefs.tone) ? state.prefs.tone : 'skylight';
  const reduceT = state.prefs.reduceTransparency === true;
  const scale = Number.isFinite(state.prefs.glassScale) ? state.prefs.glassScale : 1;
  root.dataset.theme = theme;
  root.dataset.tone = tone;
  root.dataset.reduceTransparency = String(reduceT);
  root.style.colorScheme = theme;
  root.style.setProperty('--glass-scale', String(scale));
  const meta = document.querySelector('meta[name="color-scheme"]');
  if (meta) meta.content = theme;
  state.prefs.skin = theme === 'dark' ? 'dark' : tone;
  if (native && typeof syncNote === 'function') syncNote();
}

function renderSidebar() {
  const navList = byId('navList');
  const activeNav = page === 'stars' ? 'library' : page;
  const pendingDayCount = dayItems().filter(t => !completed(t)).length;
  const dueNowCount = openPlans().filter(t => dueAt(t) <= Date.now()).length;
  const stepsToday = todaySteps();

  const itemsHtml = navOrder.map(k => {
    const [ico, label] = frames[k];
    const isOn = activeNav === k;
    const cnt = k === 'day' ? (pendingDayCount ? String(pendingDayCount) : '') : k === 'journal' ? (state.log.length ? String(state.log.length) : '') : '';
    const dueCls = k === 'schedule' && dueNowCount > 0 ? ' has-due' : '';
    return `<button type="button" class="nav-btn${isOn ? ' is-on' : ''}${dueCls}" data-do="page:${k}" role="tab" aria-selected="${isOn}">
      <span class="nav-l"><span class="nav-ico">${icon(ico, 16)}</span><span>${escHtml(label)}</span></span>
      <span class="nav-r">${k === 'schedule' ? '<span class="nav-due-dot" aria-hidden="true"></span>' : ''}${cnt ? `<span class="nav-cnt">${escHtml(cnt)}</span>` : ''}</span>
    </button>`;
  }).join('');

  setHtml(navList, '<div class="nav-pill-bg" id="navPill" aria-hidden="true"></div>' + itemsHtml);

  const idx = Math.max(0, navOrder.indexOf(activeNav));
  const pill = byId('navPill');
  if (pill) {
    pill.style.transform = `translateY(${idx * 42}px)`;
  }

  const footHtml = mainBtn('new', '添加小事', 'plus', 'side-new-btn') +
    (native ? `<button type="button" class="side-link${state.prefs.note ? ' is-active' : ''}" data-do="toggleNote" aria-pressed="${!!state.prefs.note}">
      <span class="side-link-l"><span class="nav-ico">${icon('note', 15)}</span><span>桌面便签</span></span>
      ${state.prefs.note ? '<span class="side-pill-tag">已开</span>' : ''}
    </button>` : '') +
    `<button type="button" class="side-link" data-do="compact">
      <span class="side-link-l"><span class="nav-ico">${icon('mini', 15)}</span><span>${native ? '置顶小窗' : '极简专注'}</span></span>
    </button>`;
  setHtml(byId('sideFoot'), footHtml);

  const mobileHtml = navOrder.map(k => {
    const [ico, label] = frames[k];
    const isOn = activeNav === k;
    return `<button type="button" class="m-tab${isOn ? ' is-on' : ''}" data-do="page:${k}" aria-current="${isOn ? 'page' : 'false'}">${icon(ico, 17)}<span>${escHtml(label)}</span></button>`;
  }).join('');
  setHtml(byId('mobileNav'), mobileHtml);
}

function showPage(next, top = true) {
  if (next !== 'now' && compact) {
    if (native) send('full');
    compact = false;
  }
  if (page !== next) {
    clearTimeout(noticeTimer);
    clearTimeout(noticeExitTimer);
    const toast = byId('toast');
    if (toast) { toast.hidden = true; toast.classList.remove('is-exiting'); }
  }
  page = next;
  if (top) byId('workspace')?.scrollTo(0, 0);
  render();
}

function render() {
  document.body.classList.toggle('compact', compact);
  document.body.classList.toggle('still', state.prefs.still);
  syncAppearance();
  renderSidebar();
  for (const k of Object.keys(frames)) {
    const sec = byId(k);
    if (sec) sec.hidden = page !== k;
  }
  if (page === 'now') renderNow();
  if (page === 'day' || page === 'stars') renderMyDay();
  if (page === 'library') renderLibrary();
  if (page === 'schedule') renderSchedule();
  if (page === 'journal') renderJournal();
  updateUpcoming(true);
  displayFeedback();
  updateFocusChip();
}

function taskHud(task, p, phase) {
  const n = task.steps.length;
  const done = new Set(p.done);
  const count = done.size;
  const label = p.finished ? '本轮完成 ' + count + ' 步' : p.level ? '第 ' + (p.at + 1) + ' 步 · 更小一步' : '第 ' + (p.at + 1) + ' / ' + n + ' 步';
  const length = Math.min(8, n);
  const bars = Array.from({ length }, (_, i) => {
    const start = Math.floor((n * i) / length), end = Math.floor((n * (i + 1)) / length);
    let have = 0;
    for (let j = start; j < end; j++) if (done.has(j)) have++;
    const here = !p.finished && p.at >= start && p.at < end;
    return `<span class="leg${here ? ' here' : ''}"><b style="--fill:${(have / Math.max(1, end - start)).toFixed(3)}"></b></span>`;
  }).join('');
  const text = phase === 'win' ? (p.finished ? '本轮完成' : reward?.memory.small ? '迈出一小步' : '完成 ' + count + ' / ' + n + ' 步') : label;
  return btn('steps', `<span class="step-tag">${escHtml(text)}</span><span class="legs" aria-hidden="true">${bars}</span>`, 'step-progress', `aria-label="${escHtml(label)}，点击查看全部步骤" title="查看或切换步骤"`);
}

function buildHeroMarkup() {
  const task = current(), p = progress(), s = currentStep(), t = p.timer;
  const phase = reward ? 'win' : resting ? 'rest' : p.finished ? 'ended' : t ? 'run' : 'ready';
  const timeChoice = txtBtn('time', formatTime(duration()), 'clock');
  const smaller = p.level < 2 ? sideBtn('smaller', '再小一点', 'feather', 'is-lg') : sideBtn('larger', '返回上一步', 'undo', 'is-lg');
  const backOriginal = p.level ? '<span class="tools-sep"></span>' + txtBtn('easier', '回到原步骤') : '';

  let eyebrow = btn('steps', icon(task.group, 15) + `<span>${escHtml(task.name)}</span>` + icon('down', 13), 'task-chip', 'title="查看或切换步骤"') + taskHud(task, p, phase);
  let title = s.name;
  let subHtml = escHtml(s.hint || '只做眼前这一步就可以，做完随时可以停。');
  let specialHtml = '';
  let buttonsHtml = '';
  let toolsHtml = '';

  if (phase === 'ready') {
    buttonsHtml = mainBtn('start', '开始这一步', 'play', 'is-lg') + smaller;
    toolsHtml = timeChoice + '<span class="tools-sep"></span>' + txtBtn('done', '已经做好了', 'circle') + backOriginal;
  } else if (phase === 'run') {
    specialHtml = '<div class="timerbar" id="timerbar"></div>';
    buttonsHtml = mainBtn('done', '做好了', 'done', 'is-lg is-emerald') +
      (t.total > 0 ? sideBtn('pause', t.paused ? '继续' : '暂停', t.paused ? 'play' : 'pause', 'is-lg') : sideBtn('rest', '先到这里', 'mug', 'is-lg'));
    toolsHtml = (t.total > 0 ? txtBtn('rest', '先歇会儿', 'mug') + '<span class="tools-sep"></span>' : '') +
      (p.level < 2 ? txtBtn('smaller', '再小一点', 'feather') : txtBtn('easier', '原步骤', 'undo')) +
      '<span class="tools-sep"></span>' + timeChoice;
  } else if (phase === 'win' || phase === 'ended') {
    eyebrow = `<span class="task-chip is-done">${icon('circle', 15)}<span>${escHtml(task.name)}</span></span>` + taskHud(task, p, phase);
    title = p.finished ? '这一轮完成了' : reward?.memory.small ? '已经迈出了一小步' : '这一步，做好了';
    const mem = reward?.memory;
    const todayCnt = todaySteps();
    if (reward?.show) {
      const caption = p.finished ? '本轮完成' : mem.small ? '小动作 +1' : '这一步 +1';
      const replay = canDance() && !compact ? txtBtn('encore', choreography.dances[reward.show.index].name, 'refresh') : '';
      specialHtml = `<div class="rewards-row" role="status">
        <span class="reward-chip">${icon('spark', 13)}<span>${escHtml(caption)}</span></span>
        <span class="reward-chip is-neutral">今日 ${todayCnt} 步</span>
        ${replay}
      </div>`;
    }
    subHtml = p.finished
      ? (mem ? '做完了「' + escHtml(mem.name) + '」，已经记入足迹。' : '你可以从这里开始新的一轮，或换件小事。')
      : `<span class="next-badge">接下来</span>${escHtml(s.name)}`;
    buttonsHtml = p.finished
      ? mainBtn('page:library', '换件小事', 'list', 'is-lg') + sideBtn('again', '再来一轮', 'refresh', 'is-lg')
      : mainBtn('continue', '看下一步', 'next', 'is-lg') + sideBtn('rest', '先到这里', 'mug', 'is-lg');
    toolsHtml = mem
      ? txtBtn('note:' + mem.id, mem.note ? '看看留言' : '留一句话', 'edit') + '<span class="tools-sep"></span>' + txtBtn('undo', '撤销这步', 'undo')
      : txtBtn('page:journal', '去看足迹', 'book');
  } else if (phase === 'rest') {
    eyebrow = `<span class="task-chip is-done">${icon('mug', 15)}<span>先歇会儿</span></span>`;
    title = '先到这里就好';
    subHtml = '进度已经记住，下次从「' + escHtml(s.name) + '」接着做。';
    specialHtml = `<div class="breath-box" aria-label="4-4-6 放松呼吸引导">
      <div class="breath-ring" aria-hidden="true">
        <span class="breath-aura"></span>
        <span class="breath-aura b2"></span>
        <svg class="breath-svg" viewBox="0 0 64 64" fill="none">
          <circle cx="32" cy="32" r="28" stroke="var(--divider)" stroke-width="1.5"/>
          <circle cx="32" cy="32" r="28" stroke="var(--accent)" stroke-width="1.6" stroke-dasharray="48 128" stroke-linecap="round" opacity="0.6"/>
        </svg>
        <span class="breath-core"></span>
      </div>
      <div class="breath-meta">
        <strong id="breathCue">慢慢吸气 · 4 秒</strong>
        <small>吸 4 秒 · 停 4 秒 · 呼 6 秒，随时可继续</small>
      </div>
    </div>`;
    buttonsHtml = mainBtn('back', '接着做', 'play', 'is-lg') + sideBtn('page:journal', '看看足迹', 'book', 'is-lg');
    toolsHtml = txtBtn('page:library', '换件小事', 'list');
  }

  const headCls = title.length > 14 ? 'long' : title.length > 10 ? 'medium' : '';
  return `<article class="hero-lens" id="hero">
    <div class="hero-action" id="action">
      <div class="eyebrow">${eyebrow}</div>
      <h1 id="step-heading" class="step-heading ${headCls}" tabindex="-1" aria-live="polite">${escHtml(title)}</h1>
      <p class="step-sub">${subHtml}</p>
      ${specialHtml}
      <div class="ctas">${buttonsHtml}</div>
      <div class="tools-row">${toolsHtml}</div>
    </div>
    <div class="duck-panel" aria-label="小步鸭陪伴区">
      <div class="duck-halo" aria-hidden="true"></div>
      <div class="duck-canvas-wrap" id="duckMount">${duckClearScene('main')}</div>
      <button type="button" class="duck-poke-btn" data-do="pokeDuck" aria-label="轻点小步鸭" title="点一下小步鸭"></button>
    </div>
  </article>`;
}

function buildSevenDayRhythm() {
  const days = [];
  const labels = ['日', '一', '二', '三', '四', '五', '六'];
  const counts = {};
  for (const e of state.log) {
    const k = dayKey(new Date(e.when));
    counts[k] = (counts[k] || 0) + 1;
  }
  let maxVal = 1;
  for (let i = 6; i >= 0; i--) {
    const d = new Date();
    d.setDate(d.getDate() - i);
    const k = dayKey(d);
    const v = counts[k] || 0;
    if (v > maxVal) maxVal = v;
    days.push({ label: i === 0 ? '今' : labels[d.getDay()], v, isToday: i === 0 });
  }
  return days.map(d => {
    const h = Math.max(6, Math.round((d.v / maxVal) * 38));
    const cls = d.isToday ? 'is-today' : d.v > 0 ? 'has-v' : '';
    return `<div class="r-bar" title="${escHtml(d.label)}：${d.v} 步"><i class="${cls}" style="height:${h}px"></i><span>${escHtml(d.label)}</span></div>`;
  }).join('');
}

function buildSuggestionsMarkup() {
  if (state.prefs.quiet) {
    return `<div id="suggestions" style="display:flex;align-items:center;justify-content:space-between;padding:4px 2px;">
      ${txtBtn('page:library', '去清单换件事做', 'list')}
      ${sideBtn('new', '添加小事', 'plus', 'is-sm')}
    </div>`;
  }
  const mine = state.mine.filter(t => !state.progress[t.id]?.finished && t.id !== state.active && !t.plan);
  const others = catalog.filter(t => t.id !== state.active);
  const earlier = others.filter(t => state.progress[t.id] && !state.progress[t.id].finished && t.id !== 'room');
  const pool = [...new Set([...mine, ...earlier, ...others])];
  const picks = Array.from({ length: 4 }, (_, i) => pool[(rotation * 4 + i) % pool.length]);
  return `<div class="card card-pad" id="suggestions">
    <div class="section-hd">
      <h2>换件事做</h2>
      <div class="section-acts">
        ${txtBtn('rotate', '换一组', 'refresh')}
        ${sideBtn('new', '添加小事', 'plus', 'is-sm')}
      </div>
    </div>
    <div class="tile-grid">${picks.map(t => tile(t)).join('')}</div>
  </div>`;
}

function buildSideDayCard() {
  const items = dayItems();
  const pending = items.filter(t => !completed(t));
  const doneList = items.filter(completed).slice(0, 2);
  const showList = [...pending.slice(0, 4), ...doneList];
  const headMeta = pending.length ? '待做 ' + pending.length + ' 件' : items.length ? '今日已完成' : '空着也好';
  const rowsHtml = showList.length
    ? showList.map(t => todoRowMarkup(t, 'side')).join('')
    : `<div class="empty-box" style="padding:20px 16px;">
         <span>今天还没放进待办，可以随时挑一件加入。</span>
         ${txtBtn('daytool:ideas', '看看今日建议', 'spark')}
       </div>`;
  return `<div class="card todo-panel">
    <div class="c-hd" style="padding:16px 20px 0;margin-bottom:8px;">
      <span class="c-hd-t">我的一天</span>
      ${txtBtn('page:day', headMeta, 'right')}
    </div>
    ${rowsHtml}
  </div>`;
}

function renderNow() {
  const stepsCnt = todaySteps();
  const sideRhythm = `<div class="card card-pad">
    <div class="c-hd" style="margin-bottom:8px;">
      <span class="c-hd-t">今日节奏</span>
      <span class="c-hd-m">${escHtml(dateRead(today()))}</span>
    </div>
    <div class="metric-hero-row">
      <span class="metric-hero-num">${stepsCnt}</span>
      <span class="metric-hero-unit">步已完成</span>
    </div>
    <div class="rhythm-bars" aria-label="近七日步数节奏">${buildSevenDayRhythm()}</div>
  </div>`;

  const markup = `<div class="now-grid">
    <div class="now-main">
      ${buildHeroMarkup()}
      ${buildSuggestionsMarkup()}
    </div>
    <aside class="now-side" aria-label="今日节奏与待办">
      ${sideRhythm}
      ${buildSideDayCard()}
    </aside>
  </div>`;
  setHtml(byId('now'), markup);
  tick(true);
  duckRig.ensureRunning();
}

function tick(force = false) {
  updateFocusChip();
  const cue = byId('breathCue');
  if (cue && resting && page === 'now') {
    const phaseSec = (Date.now() / 1000) % 14;
    const label = phaseSec < 4 ? '慢慢吸气 · 4 秒' : phaseSec < 8 ? '轻停片刻 · 4 秒' : '缓缓呼出 · 6 秒';
    if (cue.textContent !== label) cue.textContent = label;
  }
  const bar = byId('timerbar'), t = progress().timer;
  if (!bar || !t || page !== 'now') return;
  const sec = Math.ceil(left(t) / 1000);
  const key = [t.total, sec, t.paused].join(':');
  if (!force && key === lastTick) return;
  lastTick = key;
  const time = String(Math.floor(sec / 60)).padStart(2, '0') + ':' + String(sec % 60).padStart(2, '0');
  const expired = t.total > 0 && !sec;
  if (t.total === 0 || expired) {
    setHtml(bar, `<span class="timer-msg" role="status">${icon(expired ? 'mug' : 'leaf', 16)}<span>${expired ? '时间到了，继续或停下都可以。' : '慢慢来，这一步不计时。'}</span></span>`);
    if (expired) {
      const pauseBtn = byId('action')?.querySelector('[data-do="pause"]');
      if (pauseBtn) pauseBtn.outerHTML = sideBtn('start', '再计一次', 'refresh', 'is-lg');
    }
    return;
  }
  setHtml(bar, `<span class="timer-digits" role="timer">${time}</span><span class="timer-track"><b style="--progress:${(sec / t.total).toFixed(4)}"></b></span><span class="timer-state">${t.paused ? '已暂停' : '进行中'}</span>`);
}

function updateFocusChip() {
  const chip = byId('focusChip');
  const txt = byId('focusChipText');
  if (!chip || !txt) return;
  const t = progress().timer;
  const activeRun = !!(t && !t.paused && page !== 'now' && !compact);
  chip.classList.toggle('is-on', activeRun);
  if (!activeRun) return;
  const sec = Math.ceil(left(t) / 1000);
  txt.textContent = t.total === 0 ? '进行中' : String(Math.floor(sec / 60)).padStart(2, '0') + ':' + String(sec % 60).padStart(2, '0');
}

function tile(t, edit = false) {
  const p = state.progress[t.id] || initial();
  const desc = p.finished ? '再来一轮' : currentStep(t, p).name === t.name ? (starred(t) ? '重要 · 去做' : inDay(t) ? '我的一天' : '点一下开始') : currentStep(t, p).name;
  const showMarks = page === 'library';
  return `<div class="tile">
    ${btn('choose:' + t.id, `<span class="tile-ico">${picture(t.pic)}</span><span class="tile-txt"><b>${escHtml(t.name)}</b><span>${escHtml(desc)}</span></span>`, 'tile-body', `title="${escHtml(t.name + ' · ' + desc)}"`)}
    <div class="tile-ops">
      ${showMarks ? markTools(t) : ''}
      ${edit ? ib('manage:' + t.id, 'more', '管理 ' + t.name) : ''}
    </div>
  </div>`;
}

function markControl(t, what) {
  const isStar = what === 'star', active = isStar ? starred(t) : inDay(t);
  if (!isStar && t.plan?.status === 'skipped' && !active) return '';
  const label = isStar ? (active ? '取消重要' : '标为重要') : (active ? '移出我的一天' : '加入我的一天');
  return btn('daytool:' + what + ':' + t.id, icon(isStar ? 'star' : 'sun', 15), 'icon-btn marker ' + what + (active ? ' marked' : ''), `aria-pressed="${active}" title="${escHtml(label)}" aria-label="${escHtml(label + ' · ' + t.name)}"`);
}
function markTools(t) { return markControl(t, 'pin') + markControl(t, 'star'); }

function todoRowMarkup(t, kind = 'list') {
  const done = completed(t), p = state.progress[t.id] || initial(), plan = t.plan;
  const isStar = starred(t);
  const doneStamp = done ? completedAtLabel(t) : '';
  const metaParts = [
    plan?.status === 'skipped' ? '已跳过' : '',
    plan ? (inDay(t) && flexibleToday(t) ? '原定 ' : '') + (planDay(plan.date) || plan.date.slice(5)) + ' ' + hm(plan.start) : '',
    plan ? (t.agent?.projectTitle || scheduleNames[plan.category]) : '',
    t.steps.length > 1 ? (done ? t.steps.length : p.done.length) + ' / ' + t.steps.length + ' 步' : '',
    !done && nextAction(t) !== t.name ? nextAction(t) : ''
  ].filter(Boolean);

  const checkBtn = kind === 'ideas'
    ? `<span class="tile-ico" style="width:28px;height:28px;">${picture(t.pic)}</span>`
    : `<button type="button" class="w-chk" data-do="daytool:finish:${t.id}" aria-label="${escHtml((done ? '恢复未完成' : '完成整件事') + ' · ' + t.name)}" title="${done ? '恢复未完成' : '整件事已完成'}">
         <span class="w-ring">${icon('done', 11)}</span>
       </button>`;

  const ops = kind === 'ideas'
    ? sideBtn('daytool:pin:' + t.id, '加入今天', 'plus', 'is-sm')
    : kind === 'side'
      ? (!done ? ib('daytool:go:' + t.id, 'play', '去做 ' + t.name, 'icon-btn', 13) : '')
      : markTools(t) + (!done ? ib('daytool:go:' + t.id, 'play', '去做 ' + t.name, 'icon-btn', 13) : '');

  return `<article class="w-row${done ? ' is-done' : ''}${isStar ? ' is-star' : ''}" data-task="${t.id}">
    ${checkBtn}
    <button type="button" class="w-main" data-do="daytool:details:${t.id}">
      <div class="w-tl">
        <span class="wt">${escHtml(t.name)}</span>
        ${isStar && !done ? '<span class="pdot" title="重要"></span>' : ''}
        ${doneStamp ? `<span class="dpill">${escHtml(doneStamp)}</span>` : ''}
      </div>
      ${metaParts.length ? `<div class="wm">${escHtml(metaParts.join(' · '))}</div>` : ''}
    </button>
    <div class="w-ops">${ops}</div>
  </article>`;
}

function listScopeBar() {
  return `<div class="seg-bar" role="tablist" aria-label="清单视图">
    ${[['library', 'list', '全部小事'], ['day', 'sun', '我的一天'], ['stars', 'star', '重要']].map(([k, ico, label]) =>
      btn('page:' + k, icon(ico, 14) + `<span>${escHtml(label)}</span>`, 'seg-btn' + (page === k ? ' is-on' : ''), `role="tab" aria-selected="${page === k}"`)
    ).join('')}
  </div>`;
}

function renderMyDay() {
  byId(page === 'day' ? 'stars' : 'day').replaceChildren();
  const isDay = page === 'day';
  const items = isDay ? dayItems() : starItems();
  const finished = items.filter(completed);
  const pending = items.filter(t => !completed(t));
  const timed = pending.filter(t => t.plan && (!isDay || !flexibleToday(t))).sort((a, b) => dueAt(a) - dueAt(b));
  const flex = pending.filter(t => !t.plan || (isDay && flexibleToday(t))).sort((a, b) => Number(starred(b)) - Number(starred(a)));

  const groupBlock = (arr, title) => arr.length
    ? `<div class="group-title"><span>${escHtml(title)}</span><span>${arr.length}</span></div>${arr.map(t => todoRowMarkup(t, 'list')).join('')}`
    : '';

  const markup = `<div class="phd">
      <div>
        <h1>${isDay ? '我的一天' : '重要'}</h1>
        <p>${isDay ? escHtml(dateRead(today()) + ' · 今日已走过 ' + todaySteps() + ' 步') : '标过星的小事与日程都会汇集在这里。'}</p>
      </div>
      <div class="section-acts">
        ${listScopeBar()}
        ${isDay ? sideBtn('daytool:ideas', '今日建议', 'light', 'is-sm') : ''}
      </div>
    </div>
    <form class="quick-entry" id="quickEntry">
      ${icon('plus', 17)}
      <input type="text" autocomplete="off" maxlength="60" aria-label="快速添加任务" id="dayDraft" value="${escHtml(dayDraft)}" placeholder="${isDay ? '写下今天想做的事，回车立即加入' : '添加一件重要的事，回车保存'}">
      <button type="submit" class="lg-btn-accent is-sm">添加</button>
    </form>
    ${pending.length
      ? `<div class="card todo-panel">${groupBlock(timed, '定时日程')}${groupBlock(flex, isDay ? '自由安排' : '重要小事')}</div>`
      : `<div class="card empty-box">
           ${icon(isDay ? 'sun' : 'star', 26)}
           <b>${finished.length ? '这里的小事都做完了' : isDay ? '先挑一件今天想做的小事' : '点亮星标，留住重要的事'}</b>
           <span>${isDay ? '移出今天的小事仍会保留在清单里，不会丢失。' : '可以在清单或日程卡片里随时标星。'}</span>
           ${isDay ? sideBtn('daytool:ideas', '看看今日建议', 'spark', 'is-sm') : sideBtn('page:library', '去清单看看', 'list', 'is-sm')}
         </div>`}
    ${finished.length ? `<details class="card done-details" ${showDone ? 'open' : ''}><summary><span>已完成</span><span>${finished.length}</span></summary><div class="todo-panel">${finished.map(t => todoRowMarkup(t, 'list')).join('')}</div></details>` : ''}`;

  setHtml(byId(page), markup);
  byId(page).querySelector('.done-details')?.addEventListener('toggle', e => { showDone = e.currentTarget.open; });
}

function renderLibrary() {
  const filters = [['all', '全部'], ...Object.entries(groups)];
  const mine = state.mine.filter(t => !state.progress[t.id]?.finished && !t.plan);
  const finished = state.mine.filter(t => state.progress[t.id]?.finished && !t.plan);
  const catList = catalog.filter(t => group === 'all' || t.group === group);

  const markup = `<div class="phd">
      <div>
        <h1>清单</h1>
        <p>把惦记的事先放进来，随时挑一件开始。</p>
      </div>
      <div class="section-acts">
        ${listScopeBar()}
        ${mine.length > 1 ? sideBtn('pick', '帮我选一件', 'feather', 'is-sm') : ''}
        ${mainBtn('new', '添加小事', 'plus')}
      </div>
    </div>
    <div class="card card-pad" style="margin-bottom:16px;">
      <div class="section-hd">
        <h2>我的小事</h2>
        <span class="c-hd-m">${mine.length} 件待做</span>
      </div>
      ${mine.length
        ? `<div class="tile-grid is-3">${mine.map(t => tile(t, true)).join('')}</div>`
        : `<div class="empty-box" style="padding:24px 16px;">
             <span>还没有自定义小事，点一下就能自动拆成小步。</span>
             ${sideBtn('new', '写下第一件小事', 'plus', 'is-sm')}
           </div>`}
    </div>
    <div class="card card-pad">
      <div class="section-hd" style="flex-wrap:wrap;">
        <h2>常用小事</h2>
        <div class="seg-bar">
          ${filters.map(([k, n]) => btn('group:' + k, escHtml(n), 'seg-btn' + (k === group ? ' is-on' : ''))).join('')}
        </div>
      </div>
      <div class="tile-grid is-3">${catList.map(t => tile(t)).join('')}</div>
    </div>
    ${finished.length ? `<div class="card card-pad" style="margin-top:16px;">
      <div class="section-hd"><h2>已经做过的</h2><span class="c-hd-m">${finished.length} 件</span></div>
      <div class="tile-grid is-3">${finished.map(t => tile(t, true)).join('')}</div>
    </div>` : ''}`;
  setHtml(byId('library'), markup);
}

function renderJournal() {
  const groupsByDay = [];
  let curDay = '', curList = null;
  const yesterday = new Date();
  yesterday.setDate(yesterday.getDate() - 1);
  const yKey = dayKey(yesterday);
  const curYear = new Date().getFullYear();

  for (const entry of state.log.slice(0, logLimit)) {
    const dt = new Date(entry.when);
    const dKey = dayKey(dt);
    if (dKey !== curDay) {
      curDay = dKey;
      const prefix = dKey === today() ? '今天 · ' : dKey === yKey ? '昨天 · ' : '';
      const heading = prefix + (dt.getFullYear() !== curYear ? dt.getFullYear() + ' 年 ' : '') + (dt.getMonth() + 1) + ' 月 ' + dt.getDate() + ' 日';
      curList = { heading, items: [] };
      groupsByDay.push(curList);
    }
    const time = String(dt.getHours()).padStart(2, '0') + ':' + String(dt.getMinutes()).padStart(2, '0');
    curList.items.push(`<div class="memory-row">
      <span class="mem-stamp">${time}</span>
      <span class="mem-tick">${icon('done', 12)}</span>
      <div class="mem-body">
        <b>${escHtml(entry.name)}</b>
        ${entry.task !== entry.name ? `<small>${escHtml(entry.task)}</small>` : ''}
        ${entry.note ? `<p>${escHtml(entry.note)}</p>` : ''}
      </div>
      ${ib('note:' + entry.id, 'edit', '留言或管理记录')}
    </div>`);
  }

  const timelineHtml = groupsByDay.map(g =>
    `<h2 class="journal-day-hd">${escHtml(g.heading)}</h2><div class="card todo-panel">${g.items.join('')}</div>`
  ).join('');

  const markup = `<div class="phd">
      <div>
        <h1>足迹</h1>
        <p>${todaySteps() ? '今天已经走过 ' + todaySteps() + ' 步，每一步都算数。' : '你做过的小事，都会安静留在这里。'}</p>
      </div>
      ${mainBtn('record', '记一件', 'plus')}
    </div>
    ${timelineHtml || `<div class="card empty-box">
      ${icon('book', 26)}
      <h2>从一件小事开始</h2>
      <p>完成任意一步，都会自动记入足迹，也可以随时随手补记。</p>
      ${mainBtn('page:now', '看看眼前这一步', 'next')}
    </div>`}
    ${logLimit < state.log.length ? `<div style="text-align:center;margin-top:16px;">${sideBtn('older', '加载更早的足迹', 'down', 'is-sm')}</div>` : ''}`;
  setHtml(byId('journal'), markup);
}

// Reward, Dance & Starburst Completion Helpers
function danceFor(final, simple = false) {
  return { index: choreography.draw(), type: final ? 2 : 1, duration: final ? 3.2 : simple ? 1.55 : 1.95 };
}
function canDance() { return state.prefs.dance && !reduceMotion(); }

function completedStep(triggerNode = null) {
  const event = advance(), p = progress();
  const combo = duoComboFor(todaySteps(), p.finished);
  event.combo = combo;
  event.show = { ...danceFor(p.finished, event.memory.small), key: event.memory.id, combo };
  setTimeout(() => DuoAudio.playSuccess(combo.semitoneShift, p.finished), DUO_TOKENS.beatsMs.audioAttack);
  if (!reduceMotion()) {
    if (triggerNode) spawnEmeraldStarburst(triggerNode, combo.particles);
    setTimeout(() => duckRig.celebrate(combo), DUO_TOKENS.beatsMs.characterReact);
  }
  return event;
}

let danceDelayTimer = 0;
function displayFeedback() {
  const id = reward?.show?.key;
  if (footlights.mode === 'demo') return;
  if (footlights.mode === 'toast') footlights.stop();
  clearTimeout(danceDelayTimer);
  if (page === 'now' && id && canDance()) {
    if (compact && !reward.played) {
      reward.played = true;
      footlights.play('toast', reward.show);
      return;
    }
    if (footlights.mode === 'card' && footlights.show?.key === id) return;
    if (!reward.played) {
      reward.played = true;
      const showRef = reward.show;
      danceDelayTimer = setTimeout(() => {
        if (page === 'now' && reward?.show?.key === showRef.key && canDance()) footlights.play('card', showRef);
      }, DUO_TOKENS.beatsMs.characterReact);
      return;
    }
  }
  footlights.ambient();
}

function showSmallReward(final = true, fromNote = false) {
  const combo = duoComboFor(todaySteps(), final);
  setTimeout(() => DuoAudio.playSuccess(combo.semitoneShift, final), DUO_TOKENS.beatsMs.audioAttack);
  if (!canDance()) return;
  const info = danceFor(final, true);
  if (native && fromNote && state.prefs.note) send('note-dance:' + info.index);
  if (modal.open || byId('splash').classList.contains('play') || footlights.mode === 'demo') return;
  footlights.play('toast', info);
}

function showSample() {
  if (!canDance()) return;
  if (modal.open) modal.close();
  if (typeof choreography.notifySwitch === 'function') choreography.notifySwitch();
  DuoAudio.playTap();
  footlights.play('demo', danceFor(true));
}

function flipTask(t, anchorNode = null) {
  const p = progress(t.id), m = state.marks[t.id] ??= {};
  if (p.finished) {
    if (m.finished) state.log = state.log.filter(x => x.id !== m.finished || dayKey(new Date(x.when)) !== today());
    delete m.finished;
    p.finished = false;
    if (t.plan) t.plan.status = p.beforeCheck?.status || 'pending';
    if (p.beforeCheck) {
      const { at, level, done } = p.beforeCheck;
      Object.assign(p, { at, level, done });
      delete p.beforeCheck;
    } else p.done = p.done.filter(i => i !== p.at);
    notice('已恢复为未完成');
  } else {
    if (anchorNode) spawnEmeraldStarburst(anchorNode, 8);
    p.beforeCheck = { at: p.at, level: p.level, done: [...p.done], status: t.plan?.status };
    if (t.plan) t.plan.status = 'started';
    const memory = { id: uid(), task: t.name, name: t.name, when: Date.now(), note: '', small: false };
    m.finished = memory.id;
    state.log.unshift(memory);
    p.finished = true; p.level = 0; p.done = t.steps.map((_, i) => i); p.at = t.steps.length - 1;
    resetTime(p);
    if (!canDance()) notice('已记入足迹，可在「已完成」里随时撤销');
  }
  if (t.id === state.active) { reward = null; resting = false; }
}

function dayRefresh() {
  save();
  renderSidebar();
  if (page === 'day' || page === 'stars') renderMyDay();
  if (page === 'library') renderLibrary();
  if (page === 'schedule' && !draftPlan) renderSchedule();
  if (page === 'now') renderNow();
  if (page === 'journal') renderJournal();
  updateUpcoming(true);
  syncAlarms(true);
  if (modal.open && byId('ideaList')) drawIdeas();
}

function dayAction(act, id, node) {
  if (act === 'ideas' || act === 'search') return openDaySuggestions(act === 'search');
  if (act === 'view') { if (modal.open) modal.close(); return showPage('day'); }
  const t = lookup(id);
  if (!t) return;
  const m = state.marks[id] ??= {};
  if (act === 'go') {
    if (modal.open) modal.close();
    if (t.plan) return planAlarm('start', id);
    return choose(id);
  }
  if (act === 'details') return stepList(t);
  if (act === 'finish') {
    flipTask(t, node);
    showDone = true;
  } else if (act === 'pin') {
    if (inDay(t)) { m.out = today(); delete m.day; if (!modal.open) notice('已移出今天，原任务和提醒仍保留'); }
    else { m.day = today(); delete m.out; if (node) spawnEmeraldStarburst(node, 6); DuoAudio.playTap(); if (!modal.open) notice('已加入我的一天'); }
  } else if (act === 'star') {
    m.star = !m.star;
    if (m.star) { if (node) spawnEmeraldStarburst(node, 6); DuoAudio.playTap(); }
  } else return;
  dayRefresh();
  if (act === 'finish') {
    if (t.id === state.active && footlights.mode === 'card') footlights.stop();
    if (completed(t)) showSmallReward(true);
    else if (footlights.mode === 'toast') footlights.settle();
  }
  if (modal.open && byId('stepMarks')) stepList(t);
}

function noteTasks() {
  const list = orderedWork().filter(t => !flexibleToday(t));
  const untimed = dayItems().filter(t => !completed(t) && flexibleToday(t) && t.plan?.status !== 'skipped').sort((a, b) => Number(starred(b)) - Number(starred(a)));
  const first = list.findIndex(t => dueAt(t) > Date.now() && t.plan.status !== 'started');
  list.splice(first < 0 ? list.length : first, 0, ...untimed);
  return list;
}
