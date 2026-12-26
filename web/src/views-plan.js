'use strict';
// Schedule, Long-Term Projects, Upcoming Reminder Strip, DeskNote Sync & Local Agent Bridge

let planDate = tomorrow(), planText = '', draftPlan = null, readyError = '', whenLast = today(), nextRender = '', lastSync = '';
let scheduleTab = 'day', noteRaw = '', desktopSkin = '', agentWrite = null;
let editPlan = null, holdLogin = null, waitingPlanWrite = false;
let startupMode = native ? (window.XbHost.launch || 'off') : 'off';
let resumeLogin = startupMode === 'on' || startupMode === 'always';

const planExample = '明天上午九点半收拾房间，再洗衣服。下午两点到四点剪视频，晚饭后出去走走。';
const planDay = d => d === today() ? '今天' : d === tomorrow() ? '明天' : d === dayAdd(today(), -1) ? '昨天' : '';
function dateRead(d) {
  const v = new Date(atDate(d, 720));
  return `${planDay(d)} ${v.getMonth() + 1} 月 ${v.getDate()} 日 · 周${'日一二三四五六'[v.getDay()]}`.trim();
}
const planned = (date = planDate) => state.mine.filter(t => t.plan?.date === date).sort((a, b) => a.plan.start - b.plan.start);
const openPlans = () => state.mine.filter(t => t.plan && t.plan.status === 'pending' && !completed(t) && t.plan.date >= today()).sort((a, b) => dueAt(a) - dueAt(b));

function noteSnapshot() {
  const date = today(), work = noteTasks(), focus = work[0];
  const day = [...new Set([...planned(date), ...dayItems()])];
  const fmt = d => d === date ? '今天' : d === tomorrow() ? '明天' : d.slice(5).replace('-', '月') + '日';
  const time = t => hm(t.plan.start) + ' – ' + hm(t.plan.end);
  const skinKey = state.prefs.theme === 'dark' ? 'dark' : (state.prefs.tone || 'skylight');
  const snapshot = {
    Skin: skinKey,
    Date: dateRead(date),
    Counter: day.filter(completed).length + ' / ' + day.length,
    Rows: work.slice(1, 3).map(t => (!flexibleToday(t) ? (t.plan.date === date ? '' : fmt(t.plan.date) + ' ') + hm(t.plan.start) : '今天') + '   ' + t.name)
  };
  if (!focus) return { ...snapshot, Label: '留点空白', Title: day.length ? '今天的安排到这里了' : '今天还没有安排', Step: '想做什么，随时可以安排或让智能体发来。', Rows: [] };
  const p = state.progress[focus.id] || initial();
  const todayJob = flexibleToday(focus) || focus.plan.date === date;
  const status = flexibleToday(focus) ? '我的一天' : focus.plan.status === 'started' ? '进行中' : dueAt(focus) <= Date.now() ? '现在可以开始' : todayJob ? '今天稍后' : fmt(focus.plan.date);
  return {
    ...snapshot,
    Id: focus.id,
    When: !flexibleToday(focus) ? time(focus) : '今天 · 自由安排',
    Title: focus.name,
    Step: nextAction(focus) === focus.name ? '只做眼前这一步就可以。' : nextAction(focus),
    Status: status,
    Label: focus.agent?.projectId ? focus.agent.projectTitle + ' · 第 ' + focus.agent.day + ' 天' : focus.plan ? '短期任务 · ' + scheduleNames[focus.plan.category] : starred(focus) ? '我的一天 · 重要' : '我的一天',
    Index: p.at + 1,
    Count: focus.steps.length,
    CanDo: todayJob && !p.level
  };
}

function syncNote(force = false) {
  if (!native || blocked) return;
  const skinKey = state.prefs.theme === 'dark' ? 'dark' : (state.prefs.tone || 'skylight');
  if (desktopSkin !== skinKey) {
    desktopSkin = skinKey;
    send('skin:' + desktopSkin);
  }
  const raw = state.prefs.note ? JSON.stringify(noteSnapshot()) : '';
  if (force || raw !== noteRaw) { noteRaw = raw; send('note:' + raw); }
}

function setNote(show) {
  if (!native) return;
  state.prefs.note = show;
  if (byId('note')?.type === 'checkbox') byId('note').checked = show;
  if (save()) syncNote(true);
  renderSidebar();
  if (page === 'schedule') renderSchedule();
}

function syncAlarms(force = false) {
  if (!native || blocked) return;
  syncNote(force);
  const raw = openPlans().map(t => [t.id, dueAt(t), atDate(t.plan.date, t.plan.end), encodeURIComponent(t.name), encodeURIComponent(nextAction(t))].join('|')).join('\n');
  if (force || raw !== lastSync) { lastSync = raw; send('schedule:' + raw); }
}

function updateUpcoming(force = false) {
  const el = byId('upcoming');
  const all = openPlans();
  const ready = all.filter(t => dueAt(t) <= Date.now());
  const t = ready[0] || all[0];
  const key = [page, compact, t?.id, t?.plan?.start, ready.length, today()].join('.');
  if (!force && key === nextRender) return;
  nextRender = key;

  const schedBtn = byId('navList')?.querySelector('[data-do="page:schedule"]');
  if (schedBtn) schedBtn.classList.toggle('has-due', ready.length > 0);

  el.hidden = compact || (!ready.length && page !== 'now') || (!ready.length && !t);
  if (el.hidden) { setHtml(el, ''); return; }

  const p = t.plan;
  if (ready.length) {
    setHtml(el, `<div class="nowdue is-due">
      <div class="duemessage">
        <span class="due-ico">${icon('bell', 18)}</span>
        <div><strong>${hm(p.start)} · ${escHtml(t.name)}</strong><span>${escHtml(nextAction(t))}</span></div>
      </div>
      <div class="dueactions">
        ${mainBtn('pl:start:' + t.id, '去做', 'play')}
        ${sideBtn('pl:later:' + t.id, '10 分钟后', '', 'is-sm')}
        ${txtBtn('pl:skip:' + t.id, '跳过')}
        ${ready.length > 1 && page !== 'schedule' ? txtBtn('pl:today', '还有 ' + (ready.length - 1) + ' 件', 'list') : ''}
      </div>
    </div>`);
  } else {
    setHtml(el, `<div class="nowdue">
      <div class="duemessage">
        <span class="due-ico">${icon('bell', 17)}</span>
        <div><strong>${escHtml((planDay(p.date) || p.date) + ' ' + hm(p.start) + ' · ' + t.name)}</strong><span>${escHtml(nextAction(t))}</span></div>
      </div>
      <div class="dueactions">
        ${sideBtn('pl:date:' + p.date, '看日程', '', 'is-sm')}
        ${txtBtn('pl:tomorrow', '安排明天', 'calendar')}
      </div>
    </div>`);
  }
}

function pulsePlans() {
  if (!document.body) return;
  if (!byId('splash').classList.contains('go') && openPlans().some(t => dueAt(t) <= Date.now())) closeWelcome();
  if (whenLast !== today()) {
    whenLast = today();
    if (page === 'schedule' && !draftPlan && !planText && !modal.open) renderSchedule();
    if (page === 'journal' && !modal.open) renderJournal();
    if (page === 'day' || page === 'stars') renderMyDay();
    if (page === 'library') renderLibrary();
    syncAlarms(true);
  }
  updateUpcoming();
  if (native) syncAlarms();
}

function scheduleScopeBar() {
  return `<div class="section-acts" style="flex-wrap:wrap;">
    <div class="seg-bar" role="tablist" aria-label="日程视图">
      ${btn('project:day', '每日安排', 'seg-btn' + (scheduleTab === 'day' ? ' is-on' : ''))}
      ${btn('project:projects', '长期项目', 'seg-btn' + (scheduleTab === 'projects' ? ' is-on' : ''))}
    </div>
    ${native ? sideBtn('toggleNote', state.prefs.note ? '收起便签' : '显示便签', 'note', 'is-sm') : ''}
    ${sideBtn('project:connect', '智能体接入', 'next', 'is-sm')}
  </div>`;
}

function loginToggle() {
  if (startupMode === 'always') return '<div class="plan-help">已开启「开机自动启动」。登录后会自动打开小步并恢复提醒。</div>';
  if (startupMode === 'blocked') return '<div class="plan-help">暂时无法设置登录恢复，重启后请手动打开小步。</div>';
  return native ? `<div class="card card-pad" style="margin-top:12px;padding:12px 20px;">
    <label class="setting-row" style="padding:0;cursor:pointer;">
      <span>登录 ${isMacHost ? 'macOS' : 'Windows'} 后恢复提醒<small>仅在有待提醒日程时保留后台恢复${isMacHost ? '启动项' : '快捷方式'}。</small></span>
      <input type="checkbox" id="planLogin" ${(draftPlan?.login ?? resumeLogin) ? 'checked' : ''}>
    </label>
  </div>` : '';
}

function planFooter() {
  return `<div class="plan-help">${icon('bell', 15)}<span>${native
    ? `到点弹出第一步。关窗后会留在${isMacHost ? '顶部菜单栏' : '托盘'}，完全退出后再打开即可恢复。` + (resumeLogin ? '已开启登录恢复。' : '重启后可手动打开，或勾选登录恢复。')
    : `网页版需保持页面打开；如需后台与桌面提醒请运行桌面版${isMacHost ? '「小步.app」' : '「小步.exe」'}。`}</span></div>`;
}

function planTile(t) {
  const p = t.plan, done = completed(t), missed = p.date < today(), started = p.status === 'started', skipped = p.status === 'skipped';
  const expired = missed && !done && !started && !skipped;
  const subtitle = done ? '已做完' : skipped ? '已跳过' : started ? '接着做' : expired ? '已过期' : dueAt(t) <= Date.now() ? '现在可以开始' : '到点提醒';
  return `<div class="plan-row${skipped || done ? ' passed' : ''}">
    <div class="plan-times"><b>${hm(p.start)}</b><small>${hm(p.end)}</small></div>
    <span class="plan-bar"></span>
    <div class="plan-info">
      <div class="plan-info-hd">
        <strong>${escHtml(t.name)}</strong>
        <span class="cat-pill">${escHtml(t.agent?.projectTitle || scheduleNames[p.category])}</span>
      </div>
      <small>${escHtml(subtitle + (!done && !skipped ? ' · ' + nextAction(t) : ''))}</small>
    </div>
    <div class="plan-acts">
      ${markControl(t, 'star')}
      ${done ? `<span class="dpill">${escHtml(completedAtLabel(t) || '已完成')}</span>` : skipped || expired ? sideBtn('pl:edit:' + t.id, '重排', 'calendar', 'is-sm') : mainBtn('pl:start:' + t.id, started ? '继续' : '去做', 'play')}
      ${ib('pl:edit:' + t.id, 'more', '修改日程 ' + t.name)}
    </div>
  </div>`;
}

function planCompose() {
  const key = planDay(planDate) || dateRead(planDate).split(' · ')[0];
  return `<div class="card compose-card">
    <div class="section-hd" style="margin-bottom:0;">
      <label for="describe">${escHtml(key)}想做些什么？</label>
      ${txtBtn('pl:example', '用个例子', 'feather')}
    </div>
    <textarea id="describe" rows="2" maxlength="1800" placeholder="${escHtml(planExample.replace('明天', key))}">${escHtml(planText)}</textarea>
    <div class="compose-foot">
      <span class="helper-txt">支持中文口语时间（${isMacHost ? '⌘ + Enter' : 'Ctrl + Enter'} 立即识别），也可让智能体直接发来计划</span>
      ${mainBtn('pl:parse', '帮我安排', 'next')}
    </div>
    <div id="planerror" class="form-err" role="alert">${escHtml(readyError)}</div>
  </div>`;
}

function inputTime(label, key, value, i) {
  return `<input type="time" class="field-in" required aria-label="第 ${i + 1} 件${label}时间" data-field="${key}" value="${value == null ? '' : hm(value)}">`;
}
function stepRow(s, j) {
  return `<div class="step-field"><span class="step-idx">${j + 1}</span><input type="text" data-part="${j}" aria-label="动作 ${j + 1}" value="${escHtml(s.name)}" maxlength="80" placeholder="一个小动作">${ib('pl:dropstep:' + j, 'close', '移除动作 ' + (j + 1), 'icon-btn', 14)}</div>`;
}
function previewCard(o, i, editing = false) {
  return `<div class="preview-row" data-plan-index="${i}">
    <div class="slot-top">
      <div class="time-pair">${inputTime('开始', 'start', o.start, i)}<span>至</span>${inputTime('结束', 'end', o.end, i)}</div>
      <div class="section-acts">
        <span class="cat-pill slotkind">${escHtml(o.kind)}</span>
        <select class="field-sel" data-field="category" aria-label="第 ${i + 1} 件分类">${Object.entries(scheduleNames).map(([k, v]) => `<option value="${k}" ${o.category === k ? 'selected' : ''}>${escHtml(v)}</option>`).join('')}</select>
        ${editing ? '' : ib('pl:drop:' + i, 'bin', '移除第 ' + (i + 1) + ' 件', 'icon-btn', 15)}
      </div>
    </div>
    <input class="pl-title-in" type="text" data-field="name" aria-label="第 ${i + 1} 件事" maxlength="60" value="${escHtml(o.name)}" placeholder="想做的事">
    <details class="step-details">
      <summary><span class="peek">第一步 · ${escHtml(o.steps[0]?.name || '自己写一个动作')}</span><span>调整步骤 ${icon('down', 14)}</span></summary>
      <div class="detail-area">${o.steps.map(stepRow).join('')}</div>
      <div class="section-acts" style="margin-top:8px;">${txtBtn('pl:plusstep', '加一步', 'plus')}${txtBtn('pl:rebuild', '按名称重新拆分', 'refresh')}</div>
    </details>
  </div>`;
}

function buildPreview() {
  const d = draftPlan;
  return `<div class="card card-pad" style="margin-bottom:16px;">
    <div class="section-hd" style="flex-wrap:wrap;">
      <div><h2>核对时间和第一步</h2><p class="helper-txt" style="margin-top:2px;">共 ${d.items.length} 项安排，时间、分类和步骤都可以直接修改。</p></div>
      <div class="section-acts">
        ${txtBtn('pl:back', '回去改原话', 'undo')}
        ${mainBtn('pl:save', '保存并提醒', 'bell')}
      </div>
    </div>
    ${d.warnings.length ? `<div class="plan-help" style="margin:0 0 12px;color:var(--amber);background:var(--amber-soft);">${d.warnings.map(escHtml).join('<br>')}</div>` : ''}
    <div id="reviewrows">${d.items.map((o, i) => previewCard(o, i)).join('')}</div>
    <div style="margin-top:8px;">${txtBtn('pl:append', '再加一件', 'plus')}</div>
    ${native ? loginToggle() : ''}
    <div class="compose-foot" style="margin-top:14px;">
      <span id="planerror" class="form-err" role="alert" aria-live="polite"></span>
      ${mainBtn('pl:save', '保存并提醒', 'bell')}
    </div>
  </div>`;
}

function renderSchedule() {
  if (scheduleTab !== 'day') { renderProjects(); return; }
  const tasks = planned();
  const markup = `<div class="phd">
      <div>
        <h1>日程</h1>
        <p>${escHtml(dateRead(planDate))}</p>
      </div>
      ${scheduleScopeBar()}
    </div>
    <div class="date-controls" style="margin-bottom:16px;">
      <div class="seg-bar">
        ${btn('pl:today', '今天', 'seg-btn' + (planDate === today() ? ' is-on' : ''))}
        ${btn('pl:tomorrow', '明天', 'seg-btn' + (planDate === tomorrow() ? ' is-on' : ''))}
      </div>
      <label class="date-pick" title="选择日期">${icon('calendar', 14)}<input type="date" aria-label="选择日期" id="pickday" value="${escHtml(planDate)}"></label>
      ${native ? txtBtn('pl:test', '试试提醒弹窗', 'bell') : ''}
    </div>
    <div id="composer">${draftPlan ? buildPreview() : planDate >= today() ? planCompose() : ''}</div>
    <div id="savedplans">${tasks.length
      ? `<div class="card todo-panel"><div class="group-title"><span>已安排的小事</span><span>${tasks.length}</span></div>${tasks.map(planTile).join('')}</div>`
      : planDate < today() ? '<div class="card empty-box"><span>这一天没有安排。</span></div>' : ''}</div>
    ${draftPlan ? '' : planFooter()}
    ${!draftPlan && native && openPlans().length ? loginToggle() : ''}`;
  setHtml(byId('schedule'), markup);
}

function renderProjects() {
  const list = projectGroups();
  const cards = list.map(g => {
    const total = g.items.length;
    const next = g.items.find(t => ['pending', 'started'].includes(taskStatus(t)));
    const first = g.items[0].plan.date, last = g.items.at(-1).plan.date;
    return `<article class="card project-card">
      <div class="section-hd" style="margin-bottom:0;">
        <div><h2>${escHtml(g.title)}</h2><span class="helper-txt">${escHtml(first + ' 至 ' + last)}</span></div>
        <span class="dpill">已完成 ${g.done} / ${total} 天</span>
      </div>
      <div class="project-meter"><i style="--progress:${(g.done / Math.max(1, total)).toFixed(4)}"></i></div>
      ${next ? `<div class="project-next">
        <div>
          <strong style="font-size:13.5px;font-weight:500;">第 ${next.agent.day} 天 · ${escHtml(next.name)}</strong>
          <div class="helper-txt" style="margin-top:2px;">${escHtml(dateRead(next.plan.date) + ' · ' + hm(next.plan.start) + ' · ' + nextAction(next))}</div>
        </div>
        ${sideBtn('pl:date:' + next.plan.date, '看当天', 'right', 'is-sm')}
      </div>` : ''}
      <details class="step-details" ${list.length === 1 ? 'open' : ''}>
        <summary><span>查看每天的步骤</span><span>${icon('down', 14)}</span></summary>
        <div style="margin-top:8px;">
          ${g.items.map(t => `<div class="project-day">
            <div><strong style="font-size:13px;">第 ${t.agent.day} 天</strong><div class="helper-txt">${escHtml(t.plan.date.slice(5) + ' ' + hm(t.plan.start))}</div></div>
            <div>
              <strong style="font-size:13.5px;font-weight:500;">${escHtml(t.name)}</strong>
              ${t.steps.map((s, i) => `<div class="project-step${state.progress[t.id]?.done.includes(i) ? ' checked' : ''}">${icon(state.progress[t.id]?.done.includes(i) ? 'done' : 'right', 13)}<span>${escHtml(s.name)}</span></div>`).join('')}
            </div>
            <div>${completed(t) ? '<span class="dpill">已完成</span>' : txtBtn('pl:edit:' + t.id, ['skipped', 'missed'].includes(taskStatus(t)) ? '重排' : '编辑', 'edit')}</div>
          </div>`).join('')}
        </div>
      </details>
    </article>`;
  }).join('');

  const markup = `<div class="phd">
      <div><h1>长期项目</h1><p>把一个目标拆到每天，当天的步骤会自动出现在日程和便签里。</p></div>
      <div class="section-acts">${scheduleScopeBar()}${mainBtn('project:new', '新建项目', 'plus')}</div>
    </div>
    ${cards || `<div class="card empty-box">
      ${icon('calendar', 26)}
      <h2>把一个项目分到每天</h2>
      <p>自己写下各天的小目标，或让本机智能体直接帮你排好每一天。</p>
      <div class="section-acts">${mainBtn('project:new', '新建项目', 'plus')}${sideBtn('project:connect', '查看如何接入智能体', 'right', 'is-sm')}</div>
    </div>`}`;
  setHtml(byId('schedule'), markup);
}

function goPlan(date) {
  scheduleTab = 'day';
  if (dayAdd(date, 0) !== date) return;
  if (draftPlan && date !== planDate) {
    panel('切换日期？', '<p class="copy-txt">未保存的预览时间表会被收起，原话会保留。</p>', sideBtn('close', '留下') + mainBtn('pl:force:' + date, '切换日期', ''));
    return;
  }
  if (date !== planDate) readyError = '';
  planDate = date;
  showPage('schedule');
}

function parseInput() {
  const box = byId('describe'), text = box.value.trim();
  planText = text;
  const err = byId('planerror');
  const fail = msg => { err.textContent = msg; duoErrorShake(box, box); };
  if (!text) { fail('写下想做的一件事就好。'); return; }
  if (/后天|昨天|前天|大后天|周[一二三四五六日天]|星期[一二三四五六日天]|下周|下星期/.test(text) || (/今天|今晚/.test(text) && /明天|明日|明晚|明早/.test(text))) {
    fail('一次安排一天。请先选日期，去掉星期或其他日期，再写这一天要做的事。');
    return;
  }
  const wanted = /今天|今晚/.test(text) ? today() : /明天|明日|明晚|明早/.test(text) ? tomorrow() : planDate;
  if (wanted < today()) { fail('请选今天或以后的日期。'); return; }
  const d = parsePlans(text, wanted, planned(wanted).filter(t => t.plan.status === 'pending' && !completed(t)).map(t => t.plan));
  if (!d.items.length) { fail(d.warnings[0] || '还没有识别到具体的事，试试“上午九点洗衣服”。'); return; }
  planDate = wanted; draftPlan = d; readyError = '';
  renderSchedule();
  byId('workspace')?.scrollTo(0, 0);
}

function makeSaved(o, date, id = uid()) {
  const p = { date, start: o.start, end: o.end, category: o.category, status: 'pending' };
  return { id, name: o.name.trim(), group: o.group, pic: o.pic, steps: o.steps.filter(s => s.name.trim()).map(s => ({ ...s, name: s.name.trim() })), plan: p };
}

function validateSlots(items, date, omit) {
  if (!items.length) return '请先加一件事。';
  if (!date || dayAdd(date, 0) !== date || date < today()) return '请选今天或之后的日期。';
  const taken = planned(date).filter(t => t.id !== omit && !completed(t) && t.plan.status === 'pending').map(t => t.plan);
  let overlap = false;
  for (const [i, o] of items.entries()) {
    const where = '第 ' + (i + 1) + ' 件';
    if (!o.name.trim() || !o.steps.some(s => s.name.trim())) return where + '需要名称和至少一个动作。';
    if (!Number.isInteger(o.start) || !Number.isInteger(o.end) || o.start < 0 || o.end > 1439 || o.start >= o.end) return where + '的结束时间需晚于开始时间。';
    if (atDate(date, o.start) <= Date.now()) return where + '的开始时间已过，请改到稍后。';
    if (taken.some(p => p.start < o.end && o.start < p.end)) overlap = true;
    taken.push(o);
  }
  return overlap ? 'overlap' : '';
}

function saveReview(confirmed = false) {
  const editing = !!(modal.open && editPlan && byId('redate'));
  const target = editing ? editPlan : draftPlan;
  if (!target) return;
  const d = editing ? byId('redate').value : planDate;
  const error = byId(editing ? 'sloterror' : 'planerror');
  const issue = validateSlots(target.items, d, editing ? target.id : null);
  if (issue === 'overlap' && !confirmed) {
    setHtml(error, '时段有重叠。调整时间，或 ' + txtBtn(editing ? 'pl:editany' : 'pl:anyway', '仍然保留这两个时段'));
    duoErrorShake(error);
    return;
  }
  if (issue && issue !== 'overlap') { error.textContent = issue; duoErrorShake(error); return; }
  const login = byId('planLogin')?.checked;
  const prior = state.mine, oldProgress = state.progress, oldMarks = state.marks;
  if (editing) {
    const id = target.id, old = lookup(id);
    if (!old) return;
    const saved = makeSaved(target.items[0], d, id);
    if (old.agent) saved.agent = old.agent;
    if (old.plan.date !== d && state.marks[id]) state.marks = { ...state.marks, [id]: { star: starred(old) } };
    state.mine = state.mine.map(t => t.id === id ? saved : t);
    const p = progress(id);
    if (p.finished || old.steps.map(s => s.name).join('\n') !== saved.steps.map(s => s.name).join('\n')) state.progress = { ...state.progress, [id]: initial() };
    if (state.active === id) { reward = null; resting = false; }
  } else {
    state.mine = [...target.items.map(o => makeSaved(o, d)), ...state.mine];
  }
  if (!save()) {
    state.mine = prior; state.progress = oldProgress; state.marks = oldMarks;
    error.textContent = '当前无法保存，请检查本机存储。';
    return;
  }
  if (native) waitingPlanWrite = true;
  if (native && !editing && typeof login === 'boolean' && login !== resumeLogin) holdLogin = login;
  if (editing) { editPlan = null; modal.close(); }
  else { draftPlan = null; planText = ''; readyError = ''; }
  planDate = d;
  showPage('schedule');
  if (!native) notice('日程已保存，请保持页面打开以接收提醒。');
}

function editSlot(t) {
  const o = { ...JSON.parse(JSON.stringify(t)), ...t.plan, kind: '调整' };
  editPlan = { id: t.id, items: [o] };
  panel('修改日程',
    `<div class="setting-row" style="padding:0 0 8px;">
       <label for="redate">提醒日期</label>
       <input id="redate" class="field-in" type="date" min="${today()}" value="${t.plan.date < today() ? tomorrow() : t.plan.date}">
     </div>
     ${previewCard(o, 0, true)}
     <div id="sloterror" class="form-err" role="alert"></div>
     <p class="helper-txt">保存会按新时间重新提醒。改动步骤会从第一步开始，已有足迹会保留。</p>`,
    txtBtn('pl:cancel:' + t.id, '删除', 'bin', 'is-danger') +
    (t.plan.status === 'pending' && !completed(t) ? txtBtn('pl:skip:' + t.id, '跳过', 'skip') : '') +
    mainBtn('pl:apply', '保存', 'done'), true);
}

function planAlarm(which, id) {
  const t = lookup(id);
  if (!t?.plan || completed(t)) return;
  const p = t.plan;
  if (which === 'start') {
    if (modal.open) modal.close();
    p.status = 'started';
    choose(id);
    return;
  }
  if (which === 'later') {
    const when = new Date(Math.ceil((Date.now() + 600000) / 60000) * 60000);
    if (when.getHours() === 23 && when.getMinutes() === 59) when.setMinutes(60);
    const start = when.getHours() * 60 + when.getMinutes();
    p.date = dayKey(when); p.end = Math.min(1439, start + p.end - p.start); p.start = start; p.status = 'pending';
    notice('已改到 ' + planDay(p.date) + ' ' + hm(start) + ' 提醒');
  } else if (which === 'skip') {
    p.status = 'skipped';
    notice('这次先跳过，随时可在日程里重排');
  }
  if (modal.open && byId('redate')) modal.close();
  if (state.marks[id] && (which === 'skip' || p.date !== today())) delete state.marks[id].day;
  save();
  if (page === 'day' || page === 'stars') renderMyDay();
  if (page === 'schedule' && !draftPlan) renderSchedule();
  if (page === 'now') renderNow();
  updateUpcoming(true);
}

function planDispatch(act, id, extra, node) {
  const found = () => lookup(id);
  switch (act) {
    case 'today': return goPlan(today());
    case 'tomorrow': return goPlan(tomorrow());
    case 'date': return goPlan(id);
    case 'force': modal.close(); draftPlan = null; return goPlan(id);
    case 'example': {
      const box = byId('describe');
      if (!box) return;
      if (planText.trim()) { box.focus(); notice('输入框里已有内容，清空后再试示例'); return; }
      box.value = planText = planExample.replace('明天', planDay(planDate) || '那天');
      box.focus();
      return;
    }
    case 'parse': return parseInput();
    case 'back': draftPlan = null; renderSchedule(); return;
    case 'drop': draftPlan.items.splice(+id, 1); if (!draftPlan.items.length) draftPlan = null; renderSchedule(); return;
    case 'append': {
      const items = draftPlan.items, tail = items.at(-1), start = Math.min(1410, tail ? tail.end + 10 : 540);
      items.push({ name: '', group: 'leaf', category: 'leaf', pic: 'paper', steps: [step('')], start, end: start + 20, kind: '自定' });
      byId('reviewrows').insertAdjacentHTML('beforeend', previewCard(items.at(-1), items.length - 1));
      byId('reviewrows').lastElementChild.querySelector('.pl-title-in').focus();
      return;
    }
    case 'plusstep': case 'dropstep': case 'rebuild': {
      const row = node.closest('[data-plan-index]');
      const o = (row.closest('dialog') ? editPlan : draftPlan).items[+row.dataset.planIndex];
      if (act === 'dropstep') { o.steps.splice(+id, 1); if (!o.steps.length) o.steps.push(step('')); }
      if (act === 'plusstep' && o.steps.length < 50) o.steps.push(step(''));
      if (act === 'rebuild' && o.name.trim()) {
        const w = planDetails(o.name.trim());
        o.steps = w.steps; o.pic = w.pic; o.group = w.group; o.category = w.category;
        row.querySelector('select').value = o.category;
      }
      row.querySelector('.peek').textContent = '第一步 · ' + (o.steps[0].name || '自己写一个动作');
      setHtml(row.querySelector('.detail-area'), o.steps.map(stepRow).join(''));
      if (act === 'plusstep') row.querySelector('[data-part="' + (o.steps.length - 1) + '"]').focus();
      return;
    }
    case 'save': case 'apply': return saveReview();
    case 'anyway': case 'editany': return saveReview(true);
    case 'edit': if (found()?.plan) editSlot(found()); return;
    case 'cancel': return confirmPanel('删除这件日程？', '「' + found().name + '」将从日程中移除，不再提醒。已有足迹会保留。', 'remove-yes:' + id, '删除');
    case 'start': case 'later': case 'skip': return planAlarm(act, id);
    case 'test': if (native) send('preview'); return;
  }
}

function projectAction(id) {
  if (id === 'projects' || id === 'day') { scheduleTab = id; renderSchedule(); return; }
  if (id === 'connect') {
    const cli = window.XbHost?.cli ? decodeURIComponent(window.XbHost.cli) : (isMacHost ? 'xiaobu' : 'xiaobu.exe');
    panel('让智能体帮我安排',
      `<p class="copy-txt">${native ? '把下面这段发给本机支持命令行的 AI 智能体，再告诉它你想安排什么即可。' : `请运行桌面版${isMacHost ? '「小步.app」' : '「小步.exe」'}，网页版无法连接本机命令行。`}</p>
       <textarea id="agentGuide" class="modal-textarea" aria-label="可复制给智能体的说明" rows="5" readonly>请使用本机小步工具「${escHtml(cli)}」。先运行 help 和 list today，按我的要求安排短期任务或分天项目。用 check 验证，再用 apply 写入。保留已有安排，完成后告诉我今天的第一步。只有我明确说做完时才记录完成。</textarea>
       <p class="helper-txt">示例：明天上午整理书桌，再把作品集分成五天，每天下午两点做半小时。</p>
       <p class="helper-txt">工具仅在本机运行，智能体可读写日程和进度，不会读取你的足迹留言。</p>`,
      sideBtn('close', '关闭') + (native ? mainBtn('project:copy', '复制给智能体', 'book') : ''), true);
    return;
  }
  if (id === 'copy') {
    const box = byId('agentGuide');
    box.focus(); box.select();
    const ok = document.execCommand('copy');
    const b = modal.querySelector('[data-do="project:copy"]');
    if (b) b.textContent = ok ? '已复制' : (isMacHost ? '请按 ⌘ + C' : '请按 Ctrl + C');
    return;
  }
  if (id === 'new') {
    panel('新建长期项目',
      `<label class="helper-txt">项目名称<input id="projectTitle" class="modal-input" type="text" maxlength="60" placeholder="比如，开发作品集网站" style="margin-top:6px;"></label>
       <div style="display:grid;grid-template-columns:1.2fr 1fr 0.8fr;gap:8px;">
         <label class="helper-txt">第一天<input id="projectDate" class="field-in" type="date" value="${tomorrow()}" min="${today()}" style="width:100%;margin-top:4px;"></label>
         <label class="helper-txt">每天开始<input id="projectStart" class="field-in" type="time" value="14:00" style="width:100%;margin-top:4px;"></label>
         <label class="helper-txt">分钟<input id="projectMinutes" class="field-in" type="number" min="1" max="1439" value="30" style="width:100%;margin-top:4px;"></label>
       </div>
       <label class="helper-txt">每天一行，用竖线分隔步骤<textarea id="projectDays" class="modal-textarea" rows="5" style="margin-top:6px;" placeholder="确定范围 | 打开文档 | 列出三个栏目&#10;搭建首页 | 建立页面 | 放入一件作品"></textarea></label>
       <div id="projectError" class="form-err" role="alert"></div>`,
      sideBtn('close', '取消') + mainBtn('project:save', '加入日程', 'calendar'), true);
    return;
  }
  if (id === 'save') {
    const before = state;
    try {
      const project = {
        id: uid(),
        title: byId('projectTitle').value,
        startDate: byId('projectDate').value,
        start: byId('projectStart').value,
        duration: +byId('projectMinutes').value,
        days: byId('projectDays').value.split(/\r?\n/).filter(x => x.trim()).map(line => {
          const [title, ...steps] = line.split(/[|｜]/);
          return { title, ...(steps.length ? { steps } : {}) };
        })
      };
      state = JSON.parse(JSON.stringify(before));
      mergeAgentPlan({ projects: [project] });
      if (native && state.prefs.note == null) state.prefs.note = true;
      if (!save()) throw new Error('没有保存成功');
      modal.close();
      renderProjects();
      syncAlarms(true);
    } catch (e) {
      state = before;
      byId('projectError').textContent = e.message;
      duoErrorShake(byId('projectError'));
    }
  }
}

function refreshPlanData() {
  renderSidebar();
  if (page === 'schedule' && scheduleTab === 'projects') renderSchedule();
  else if (page === 'schedule' && !draftPlan && !planText && !modal.open) renderSchedule();
  else if (page === 'schedule' && scheduleTab === 'day' && !draftPlan && byId('savedplans')) {
    const box = byId('describe');
    const sel = box ? [box.selectionStart, box.selectionEnd] : null;
    const focused = box && document.activeElement === box;
    renderSchedule();
    if (focused && byId('describe')) { byId('describe').focus({ preventScroll: true }); byId('describe').setSelectionRange(...sel); }
  }
  if (page === 'now') { renderNow(); displayFeedback(); }
  if (page === 'journal') renderJournal();
  if (page === 'library') renderLibrary();
  if (page === 'day' || page === 'stars') renderMyDay();
  if (byId('note')?.type === 'checkbox') byId('note').checked = !!state.prefs.note;
  updateUpcoming(true);
  syncAlarms(true);
}

function answerNote(action, id, index) {
  if (action === 'show') return setNote(true);
  if (action === 'hide') return setNote(false);
  if (action === 'list') { closeWelcome(); if (!lookup(id)?.plan && id) return showPage('day'); if (modal.open) modal.close(); return goPlan(lookup(id)?.plan?.date || today()); }
  const t = lookup(id);
  if (!t || completed(t) || (t.plan ? (t.plan.status === 'skipped' || (t.plan.date !== today() && !inDay(t))) : !inDay(t))) return syncNote(true);
  if (action === 'open') { closeWelcome(); return t.plan ? planAlarm('start', id) : choose(id); }
  if (action === 'done') {
    try {
      const result = completeScheduled(t, +index);
      if (state.active === id) { reward = null; resting = false; }
      save(); refreshPlanData();
      if (!result.unchanged) showSmallReward(completed(t), true);
    } catch (_) { syncNote(true); }
  }
}

function agentRequest(token, raw) {
  const before = state;
  try {
    requirePlan(!blocked, '小步无法读取原记录，请检查设置', 'storage');
    requirePlan(!agentWrite, '正在保存，请稍后重试', 'busy');
    const request = JSON.parse(raw), cmd = request.command;
    if (cmd === 'apply' || cmd === 'check') request.plan = JSON.parse(request.payload);
    const write = ['apply', 'done', 'skip', 'move'].includes(cmd) || (cmd === 'note' && request.args?.[0] !== 'status');
    const editing = modal.open && !byId('agentGuide') && !byId('autoStart');
    if (write && cmd !== 'note') requirePlan(!editing && !draftPlan, '正在编辑或核对日程，关闭编辑框后重试', 'busy');
    if (write || cmd === 'check') state = JSON.parse(JSON.stringify(before));
    const result = runAgent(request);
    const reply = JSON.stringify({ ok: true, command: cmd, today: today(), ...result });
    const next = state; state = before;
    if (cmd === 'open') send('agentOpen');
    if (!write) { send('reply:' + token + ':' + reply); return; }
    const data = JSON.stringify(next);
    requirePlan(data.length < 8000000, '本机记录过大，请先导出备份', 'storage');
    agentWrite = { token, next, cmd, reply, finished: cmd === 'done' && !result.unchanged ? result.task.status : null };
    send('commit:' + token + ':' + data);
  } catch (err) {
    state = before;
    send('reply:' + token + ':' + JSON.stringify({ ok: false, code: err.code || 'invalid', error: err.message, conflicts: err.conflicts }));
  }
}

function agentCommitted(token, ok) {
  const job = agentWrite;
  if (!job || job.token !== token) return;
  agentWrite = null;
  if (!ok) { send('reply:' + token + ':' + JSON.stringify({ ok: false, code: 'storage', error: '写入失败，原有任务已保留' })); return; }
  state = job.next;
  if (job.cmd === 'done' || job.cmd === 'apply') { reward = null; resting = false; }
  try {
    refreshPlanData();
    if (job.finished) showSmallReward(job.finished === 'done');
    if (job.cmd === 'apply' && !modal.open) notice('已收到智能体的安排');
  } finally { send('reply:' + token + ':' + job.reply); }
}

function setupAgent() {
  if (!native) return;
  const deferred = [];
  for (const name of ['click', 'keydown', 'beforeinput', 'change', 'submit']) {
    document.addEventListener(name, e => { if (agentWrite) { e.preventDefault(); e.stopImmediatePropagation(); } }, true);
  }
  onHostMessage(m => {
    if (typeof m !== 'string') return;
    if (m.startsWith('request:')) {
      const cut = m.indexOf(':', 8);
      agentRequest(m.slice(8, cut), m.slice(cut + 1));
    } else if (m.startsWith('committed:')) {
      const [, token, result] = m.split(':');
      agentCommitted(token, result === 'ok');
      for (const run of deferred.splice(0)) run();
    } else if (m.startsWith('desk:') || m.startsWith('alarm:')) {
      const run = () => {
        if (m.startsWith('desk:')) return answerNote(...m.slice(5).split(':'));
        closeWelcome();
        const [, which, id] = m.split(':');
        if (which === 'list') { if (modal.open) modal.close(); goPlan(today()); return; }
        planAlarm(which, id);
      };
      if (agentWrite) deferred.push(run); else run();
    }
  });
  send('agentReady');
}

function setupPlanner() {
  document.addEventListener('input', e => {
    const el = e.target;
    if (el.id === 'describe') { planText = el.value; readyError = ''; const err = byId('planerror'); if (err) err.textContent = ''; return; }
    const row = el.closest('[data-plan-index]');
    if (!row) return;
    const inDlg = !!row.closest('dialog');
    const o = (inDlg ? editPlan : draftPlan)?.items[+row.dataset.planIndex];
    if (!o) return;
    const err = byId(inDlg ? 'sloterror' : 'planerror');
    if (err) err.textContent = '';
    const key = el.dataset.field, part = el.dataset.part;
    if (key === 'name' || key === 'category') o[key] = el.value;
    if (key === 'start' || key === 'end') {
      const v = el.value ? toMin(el.value) : null;
      if (key === 'start' && v !== null && o.end != null && o.start != null) {
        o.end = Math.min(1439, v + Math.max(1, o.end - o.start));
        row.querySelector('[data-field=end]').value = hm(o.end);
      }
      o[key] = v; o.kind = '自定';
      row.querySelector('.slotkind').textContent = '自定';
    }
    if (part != null) {
      o.steps[+part] = step(el.value);
      if (+part === 0) row.querySelector('.peek').textContent = '第一步 · ' + el.value;
    }
  });
  document.addEventListener('change', e => {
    const el = e.target;
    if (el.id === 'pickday' && el.value) goPlan(el.value);
    if (el.id === 'planLogin' && native) {
      if (draftPlan) draftPlan.login = el.checked;
      else send(el.checked ? 'login:on' : 'login:off');
    }
    if (el.id === 'redate' && byId('sloterror')) byId('sloterror').textContent = '';
  });
  window.addEventListener('focus', pulsePlans);
  byId('schedule').addEventListener('keydown', e => {
    if (e.target.id === 'describe' && (e.ctrlKey || e.metaKey) && e.key === 'Enter' && !e.isComposing) parseInput();
  });
  if (native) {
    onHostMessage(msg => {
      if (typeof msg !== 'string') return;
      if (msg === 'saved') {
        if (waitingPlanWrite) { notice('已安排，到点提醒你'); waitingPlanWrite = false; }
        syncAlarms(true);
        if (holdLogin !== null) { send(holdLogin ? 'login:on' : 'login:off'); holdLogin = null; }
      }
      if (msg === 'saveError') { holdLogin = null; waitingPlanWrite = false; notice('保存没有成功，请检查本机空间'); }
      if (msg.startsWith('login:')) {
        if (msg === 'login:error') {
          const error = isMacHost ? '无法更新登录项，请检查 ~/Library/LaunchAgents 目录权限。' : '无法更新启动设置，请检查 Windows 启动文件夹的权限。';
          if (byId('startupHint')) byId('startupHint').textContent = error;
          else notice(error);
          return;
        }
        const changed = startupMode !== msg.slice(6);
        startupMode = msg.slice(6);
        resumeLogin = startupMode === 'on' || startupMode === 'always';
        refreshStartupControls();
        if (changed && draftPlan) delete draftPlan.login;
        if (changed && page === 'schedule') renderSchedule();
        if (byId('planLogin')) byId('planLogin').checked = draftPlan?.login ?? resumeLogin;
      }
    });
    syncAlarms(true);
  }
  setInterval(pulsePlans, 1500);
}
