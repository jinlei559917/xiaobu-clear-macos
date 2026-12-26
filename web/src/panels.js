'use strict';
// Modals, Task Editor, Full Settings, Backup, Quick Appearance Flyout & Instant Search

let draft = null, handEdited = false, incoming = null;

function panel(title, html, foot = '', wide = false) {
  closeFlyouts();
  modal.className = 'clear-dialog grainy' + (wide ? ' wide' : '');
  const markup = `<div class="modal-head"><h2 id="title">${escHtml(title)}</h2>${btn('close', icon('close', 15), 'lg-btn-clear is-ico is-sm', 'aria-label="关闭"')}</div>
    <div class="modal-main">${html}</div>
    ${foot ? `<div class="modal-foot">${foot}</div>` : ''}`;
  setHtml(modal, markup);
  if (!modal.open) modal.showModal();
  modal.scrollTop = 0;
}

function confirmPanel(title, text, act, label = '确认') {
  panel(title, `<p class="copy-txt">${escHtml(text)}</p>`, sideBtn('close', '取消') + btn(act, escHtml(label), 'danger-btn'));
}

function stepList(t) {
  const p = progress(t.id);
  const lines = t.steps.map((s, i) => {
    const isDone = p.done.includes(i);
    const isHere = p.at === i && !p.finished;
    return btn('jump:' + t.id + ':' + i,
      `<span class="step-btn-l"><span class="step-idx">${isDone ? icon('done', 13) : i + 1}</span><span>${escHtml(s.name)}</span></span>${icon('right', 14)}`,
      'step-btn' + (isHere ? ' is-here' : '') + (isDone ? ' is-done' : ''));
  }).join('');
  const isCustom = custom(t);
  panel(t.name,
    `<div id="stepMarks" class="setting-row" style="padding:0 0 8px;"><span>我的一天 · 重要</span><div class="w-ops">${markTools(t)}</div></div>
     <p class="copy-txt">已完成 ${new Set(p.done).size} / ${t.steps.length} 步，点任意一步即可从那里开始。</p>
     <div class="step-route">${lines}</div>`,
    (isCustom && !t.plan ? txtBtn('remove:' + t.id, '删除', 'bin', 'is-danger') : '') +
    sideBtn('restart:' + t.id, '从头开始', 'refresh') +
    mainBtn((t.plan ? 'pl:edit:' : 'edit:') + t.id, t.plan ? '修改日程' : isCustom ? '编辑步骤' : '改成我的', 'edit'));
}

function timeMenu() {
  const running = progress().timer;
  const rows = timeOptions.map(n =>
    btn('duration:' + n,
      `<span class="step-btn-l">${icon(n ? 'clock' : 'leaf', 16)}<span>${escHtml(formatTime(n))}</span></span>${n === duration() ? icon('done', 16) : ''}`,
      'step-btn' + (n === duration() ? ' is-here' : ''))
  ).join('');
  panel('这一步用多久',
    `<p class="copy-txt">${running ? '换个时长会重新开始这一步的计时。' : '时间到了会停在当前步骤，随时可以提前结束或继续。'}</p>
     <div class="step-route">${rows}</div>`);
}

function recordEntry() {
  panel('记下今天做过的事',
    `<p class="copy-txt">没有提前安排的小事，做完也可以记下来。</p>
     <input type="text" id="memoryName" class="modal-input" maxlength="80" autocomplete="off" aria-label="做过的事" placeholder="比如，给窗台的植物浇了水">
     <textarea id="memoryNote" class="modal-textarea" maxlength="500" rows="3" aria-label="留一句话" placeholder="想给自己留句话吗？可以不填。"></textarea>
     <p id="memoryHelp" role="status" class="helper-txt">仅保存在这台设备上。</p>`,
    sideBtn('close', '取消') + mainBtn('record-save', '记入足迹', 'done'));
  byId('memoryName').focus();
}

function saveEntry() {
  if (!modal.open || !byId('memoryName')) return;
  const name = byId('memoryName').value.trim();
  if (!name) { byId('memoryHelp').textContent = '写一件做过的事就好。'; duoErrorShake(byId('memoryName'), byId('memoryName')); return; }
  state.log.unshift({ id: uid(), when: Date.now(), task: '随手记', name, note: byId('memoryNote').value.trim(), small: false });
  if (!save()) { state.log.shift(); byId('memoryHelp').textContent = '暂时无法保存，请先导出备份。'; return; }
  modal.close();
  renderSidebar();
  if (page === 'journal') renderJournal();
  if (page === 'now') renderNow();
  updateUpcoming(true);
  DuoAudio.playSuccess(0, false);
  notice('已经记入今天的足迹');
}

function journalNote(id) {
  const e = state.log.find(x => x.id === id);
  if (!e) return;
  panel('留一句话',
    `<p style="font-size:14px;font-weight:500;">${escHtml(e.name)}</p>
     <textarea id="note" class="modal-textarea" aria-label="足迹留言" maxlength="500" rows="4" placeholder="刚刚有什么感受？没什么感觉也可以。">${escHtml(e.note)}</textarea>
     <p class="helper-txt">仅保存在这台设备上。</p>`,
    txtBtn('delete-entry:' + id, '删除记录', 'bin', 'is-danger') + mainBtn('save-note:' + id, '保存', 'done'));
  byId('note').focus();
}

function ideaItems() {
  const d = today();
  const eligible = t => !inDay(t, d) && !completed(t) && (!t.plan || (t.plan.status !== 'skipped' && t.plan.date <= d));
  const leftList = allTasks().filter(eligible);
  const recent = t => !!(marked(t).day && marked(t).day < d || t.plan?.date < d);
  return [
    [leftList.filter(recent), '之前未完成'],
    [leftList.filter(t => !recent(t) && starred(t)), '重要'],
    [leftList.filter(t => !recent(t) && !starred(t) && custom(t)), '清单里的小事'],
    [leftList.filter(t => !recent(t) && !starred(t) && !custom(t)).slice(0, 6), '可以从这里开始']
  ];
}

function drawIdeas() {
  const el = byId('ideaList');
  if (!el) return;
  const search = byId('searchTasks');
  const q = search?.value.trim().toLowerCase();
  const list = search
    ? [[allTasks().filter(t => !q || [t.name, t.agent?.projectTitle, ...t.steps.map(s => s.name)].some(x => x?.toLowerCase().includes(q))), '搜索结果']]
    : ideaItems();
  const html = list.filter(([items]) => items.length).map(([items, label]) =>
    `<div class="group-title" style="padding:10px 4px 4px;"><span>${escHtml(label)}</span><span>${items.length}</span></div>
     <div class="panel-group" style="padding:4px 0;">${items.map(t => todoRowMarkup(t, search ? 'list' : 'ideas')).join('')}</div>`
  ).join('');
  setHtml(el, html || '<p class="copy-txt">没有匹配的小事。</p>');
}

function openDaySuggestions(search = false) {
  panel(search ? '搜索任务' : '今天的建议',
    (search
      ? '<input id="searchTasks" class="modal-input" type="text" maxlength="90" autocomplete="off" aria-label="搜索任务" placeholder="搜名称、步骤或项目">'
      : '<p class="copy-txt">点「加入今天」挑一件放进我的一天，原来的日程与提醒会保留。</p>') +
    '<div id="ideaList"></div>',
    search ? '' : sideBtn('daytool:view', '查看我的一天', 'sun'), true);
  drawIdeas();
  if (search) byId('searchTasks').focus();
}

function refreshStartupControls() {
  const toggle = byId('autoStart');
  if (!toggle) return;
  toggle.checked = startupMode === 'always';
  toggle.disabled = !native || startupMode === 'blocked';
  const osName = isMacHost ? 'macOS' : 'Windows';
  const appHint = isMacHost ? 'macOS 版「小步.app」' : 'Windows 版「小步.exe」';
  const folderHint = isMacHost ? '~/Library/LaunchAgents 目录权限' : 'Windows 启动文件夹';
  byId('startupHint').textContent = !native ? `请在 ${appHint}里开启。` :
    startupMode === 'blocked' ? `无法管理现有启动项，请检查 ${folderHint}。` :
    startupMode === 'on' ? '当前仅在有待提醒日程时后台恢复，开启后每次登录都会显示主窗口。' :
    `登录 ${osName} 后打开小步，没有日程也会启动。`;
}

function refreshMotionControls() {
  const toggle = byId('showWelcome');
  if (!toggle) return;
  const reduced = reduceMotion();
  toggle.checked = state.prefs.welcome && !reduced;
  toggle.disabled = reduced;
  if (byId('previewWelcome')) byId('previewWelcome').disabled = reduced;
  if (byId('previewDance')) byId('previewDance').disabled = reduced || !state.prefs.dance;
  if (byId('danceHint')) byId('danceHint').textContent = reduced ? '已随减少动画暂停。' : '完成一步有小步鸭轻欢呼，可随时试播或关闭。';
  if (byId('welcomeHint')) byId('welcomeHint').textContent = reduced ? (state.prefs.still ? '已随减少动画暂停。' : '系统已开启减少动画，暂不播放。') : '打开小步时播放约 1.3 秒水滴开屏，轻点可跳过。';
}

function settings() {
  const prefs = state.prefs;
  const chk = (id, label, help, checked) => `<label class="setting-row" style="cursor:pointer;"><span>${escHtml(label)}<small>${escHtml(help)}</small></span><input type="checkbox" id="${id}" ${checked ? 'checked' : ''}></label>`;
  panel('设置与备份',
    `<div class="panel-group">
      <div class="setting-row">
        <span>外观深浅与清晰度<small>随时切换自然天光浅色、静谧深色与实底模式。</small></span>
        ${sideBtn('appear:openFromSettings', prefs.theme === 'dark' ? '深色外观' : clearTones[prefs.tone]?.name || '浅色外观', 'sliders', 'is-sm')}
      </div>
      <label class="setting-row"><span>开机自动启动<small id="startupHint" aria-live="polite"></small></span><input type="checkbox" id="autoStart" aria-label="开机自动启动" disabled></label>
      ${native ? chk('note', '桌面便签', '在桌面显示今天的下一步，主窗口关闭后也能直接勾选完成。', !!prefs.note) : ''}
    </div>
    <div class="panel-group">
      <div class="setting-row">
        <span><label for="showWelcome">开屏欢迎动画</label> ${btn('previewWelcome', icon('play', 13) + '<span>重播</span>', 'ghost-btn', 'id="previewWelcome"')}<small id="welcomeHint"></small></span>
        <input type="checkbox" id="showWelcome">
      </div>
      <div class="setting-row">
        <span><label for="dance">完成庆祝动作</label> ${btn('demo-play', icon('play', 13) + '<span>试播</span>', 'ghost-btn', 'id="previewDance"')}<small id="danceHint"></small></span>
        <input type="checkbox" id="dance" ${prefs.dance ? 'checked' : ''}>
      </div>
      ${chk('sound', '轻柔木琴音效', '完成一步与轻点小步鸭时播放柔和木琴音，不受减少动画影响。', prefs.sound !== false)}
      ${chk('quiet', '收起首页推荐', '首页仅保留眼前这一步，想换事时去清单里挑。', prefs.quiet)}
      ${chk('still', '减少动画', '关闭开屏、页面过渡与庆祝动画，保持极静体验。', prefs.still)}
      ${chk('reduceTrans', '降低透明度（实底模式）', '关闭毛玻璃半透模糊，改用纯实底卡片，提升对比清晰度。', prefs.reduceTransparency)}
      <label class="setting-row">
        <span>默认计时</span>
        <select id="defaultTime" class="field-sel">${[-1, ...timeOptions].map(n => `<option value="${n}" ${n === prefs.defaultTime ? 'selected' : ''}>${n === -1 ? '跟随步骤' : escHtml(formatTime(n))}</option>`).join('')}</select>
      </label>
    </div>
    <div class="panel-group">
      ${btn('export', `<span class="opt-l">${icon('export', 16)}<span>导出备份（JSON）</span></span>${icon('right', 14)}`, 'opt-btn')}
      ${btn('import', `<span class="opt-l">${icon('import', 16)}<span>导入备份（兼容旧版小步）</span></span>${icon('right', 14)}`, 'opt-btn')}
      ${btn('wipe', `<span class="opt-l">${icon('bin', 16)}<span>清空本机数据</span></span>${icon('right', 14)}`, 'opt-btn is-danger')}
    </div>
    <div class="plan-help" style="margin-top:0;">${icon('shield', 16)}<span>小步完全离线运行。${native ? '记录保存在当前用户的本机应用目录。' : '记录保存在当前浏览器本地存储。'}导出备份为明文 JSON，与旧版小步互通。</span></div>`);
  refreshStartupControls();
  refreshMotionControls();
  if (native) send('login:query');
}

function editor(source) {
  handEdited = !!source;
  draft = source ? JSON.parse(JSON.stringify(source)) : { name: '', group: 'leaf', pic: 'paper', steps: [] };
  if (!source || !custom(source)) draft.id = uid();
  const title = source ? (custom(source) ? '编辑小事' : '保存为我的小事') : '添加小事';
  panel(title,
    `<div class="section-hd" style="margin-bottom:0;"><label for="name" style="font-size:13px;font-weight:500;">想做什么？</label>${source ? '' : txtBtn('batch', '一次记几件', 'list')}</div>
     <input type="text" id="name" class="modal-input" autocomplete="off" maxlength="60" placeholder="比如，洗碗、收拾桌面、写脚本" value="${escHtml(draft.name)}">
     <div id="editor-steps" ${source ? '' : 'hidden'}>
       <div class="section-hd" style="margin-top:6px;"><span style="font-size:13px;font-weight:500;">拆成小步</span>${txtBtn('suggest', '重新拆分', 'refresh')}</div>
       <div id="steps-edit" class="detail-area" style="margin-top:0;"></div>
       <p class="helper-txt" style="margin-top:8px;">按关键词在本机拆分，每一步都能直接改，也可以只留一步。</p>
     </div>
     <div id="form-error" class="form-err" role="alert"></div>`,
    sideBtn('save-task', '放进清单') + mainBtn('do-task', '现在做', 'next'), true);
  if (source) editRows();
  byId('name').focus();
}

function editRows() {
  const block = byId('steps-edit');
  const rows = draft.steps.map((s, i) =>
    `<div class="step-field"><span class="step-idx">${i + 1}</span><input type="text" value="${escHtml(s.name)}" data-index="${i}" aria-label="第 ${i + 1} 步" maxlength="80" autocomplete="off" placeholder="写一个具体动作">${ib('drop:' + i, 'close', '移除第 ' + (i + 1) + ' 步', 'icon-btn', 14)}</div>`
  ).join('') + (draft.steps.length < 50 ? `<div style="margin-top:4px;">${txtBtn('add-row', '再加一步', 'plus')}</div>` : '');
  setHtml(block, rows);
}

function suggestDraft() {
  const name = byId('name').value.trim();
  byId('editor-steps').hidden = !name;
  if (!name) { draft.steps = []; handEdited = false; return; }
  Object.assign(draft, suggest(name));
  handEdited = false;
  editRows();
}

function newBatch() {
  const prev = byId('name')?.value || '';
  panel('一次记几件',
    `<p class="copy-txt">每行写一件事，先放进清单，以后挑一件就能看到拆好的步骤。</p>
     <textarea id="bulk" class="modal-textarea" rows="5" aria-label="小事清单，每行一件" maxlength="6500" placeholder="洗衣服&#10;回消息&#10;整理桌面">${escHtml(prev)}</textarea>
     <div id="form-error" class="form-err" role="alert"></div>`,
    sideBtn('close', '取消') + mainBtn('add-batch', '放进清单', 'plus'));
  byId('bulk').focus();
}

function confirmTask(now) {
  const err = byId('form-error');
  const name = byId('name').value.trim();
  if (!name) { err.textContent = '给这件事起个名字就好。'; duoErrorShake(byId('name'), byId('name')); return; }
  if (!draft.steps.length) suggestDraft();
  const steps = draft.steps.filter(s => s.name.trim()).map(s => ({ ...s, name: s.name.trim() }));
  if (!steps.length) { err.textContent = '先写下一个小动作。'; duoErrorShake(byId('steps-edit') || err); return; }
  const t = { ...draft, name, steps };
  const old = state.mine.findIndex(x => x.id === t.id);
  if (old < 0) state.mine.unshift(t);
  else {
    const prev = state.mine[old], pos = progress(t.id);
    const doneNames = new Set(pos.done.map(i => prev.steps[i].name));
    if (prev.steps.length !== steps.length || prev.steps.some((s, i) => s.name !== steps[i].name)) {
      const p = initial();
      p.done = steps.flatMap((s, i) => doneNames.has(s.name) ? [i] : []);
      const next = steps.findIndex((_, i) => !p.done.includes(i));
      if (next < 0) p.done = [];
      p.at = Math.max(next, 0);
      state.progress[t.id] = p;
    }
    state.mine[old] = t;
  }
  modal.close(); rotation = 0; reward = null;
  if (now) choose(t.id);
  else { save(); render(); notice('已经放进清单'); }
}

function addBatch() {
  const lines = byId('bulk').value.split(/\r?\n/).map(x => x.trim().replace(/^[-•]\s*/, '')).filter(Boolean);
  if (!lines.length || lines.length > 100 || lines.some(s => s.length > 60)) {
    byId('form-error').textContent = '每行写一件，每件最多 60 字，一次可放 1 到 100 件。';
    duoErrorShake(byId('bulk'), byId('bulk'));
    return;
  }
  state.mine.unshift(...lines.map(name => ({ id: uid(), ...suggest(name) })));
  rotation = 0; modal.close(); save(); showPage('library'); notice('都放进清单了，挑一件就好');
}

function exportBackup() {
  const raw = JSON.stringify(state);
  modal.close();
  if (native) send('export:' + raw);
  else {
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([raw], { type: 'application/json' }));
    a.download = '小步备份-' + today() + '.json';
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 5000);
  }
}

async function readBackup() {
  const file = byId('upload').files[0];
  if (!file) return;
  try {
    if (file.size > 16000000) throw Error('size');
    const raw = await file.text();
    incoming = restore(raw.replace(/^\uFEFF/, ''));
    if (!native && raw.length > 4500000) throw Error('size');
    confirmPanel('导入这份备份？', '备份包含 ' + incoming.mine.length + ' 件自定义小事和 ' + incoming.log.length + ' 条足迹，将替换当前记录。', 'take-import', '确认导入');
  } catch (e) {
    incoming = null;
    panel('没有导入', `<p class="copy-txt">${e.message === 'size' ? '备份太大，请使用桌面版或较小的备份。' : '请选择由小步导出的有效 JSON 备份。'}原来的记录没有改动。</p>`, sideBtn('close', '知道了'));
  }
  byId('upload').value = '';
}

// Top-Right Quiet Z2 Acrylic Quick Appearance Flyout
function renderAppearFly() {
  const p = state.prefs;
  const isDark = p.theme === 'dark';
  const tones = Object.entries(clearTones).map(([k, info]) =>
    `<button type="button" class="tone-dot${!isDark && p.tone === k ? ' is-on' : ''}" data-do="appear:tone:${k}">${escHtml(info.name)}</button>`
  ).join('');
  const markup = `
    <div class="fly-row">
      <span>深色外观<small>柔和深海空灵模式</small></span>
      <button type="button" class="sw${isDark ? ' is-on' : ''}" data-do="appear:dark" role="switch" aria-checked="${isDark}" aria-label="切换深色外观"></button>
    </div>
    <div class="fly-row" style="flex-direction:column;align-items:flex-start;gap:8px;">
      <span>浅色天光氛围</span>
      <div class="tone-swatches">${tones}</div>
    </div>
    <div class="fly-row">
      <span>通透强度<small>${Math.round((p.glassScale || 1) * 100)}%</small></span>
      <input type="range" class="clear-range" id="glassRange" min="0.6" max="1.25" step="0.05" value="${p.glassScale || 1}" aria-label="调节玻璃通透模糊度">
    </div>
    <div class="fly-row">
      <span>降低透明度<small>切换纯实底高对比卡片</small></span>
      <button type="button" class="sw${p.reduceTransparency ? ' is-on' : ''}" data-do="appear:reduce" role="switch" aria-checked="${!!p.reduceTransparency}" aria-label="降低透明度"></button>
    </div>
    <div class="fly-row">
      <span>柔和木琴音效</span>
      <button type="button" class="sw${p.sound !== false ? ' is-on' : ''}" data-do="appear:sound" role="switch" aria-checked="${p.sound !== false}" aria-label="切换音效"></button>
    </div>
    <div class="fly-row" style="padding-bottom:2px;">
      ${txtBtn('compact', native ? '置顶小窗' : '极简专注', 'mini')}
      ${txtBtn('previewWelcome', '重播开屏', 'play')}
      ${txtBtn('settings', '全部设置', 'gear')}
    </div>`;
  setHtml(byId('appearFly'), markup);
}

function toggleAppearFly(force) {
  const fly = byId('appearFly'), trig = byId('appearBtn');
  const next = typeof force === 'boolean' ? force : !fly.classList.contains('is-on');
  closeSearchFly();
  if (next) renderAppearFly();
  fly.classList.toggle('is-on', next);
  if (trig) trig.setAttribute('aria-expanded', String(next));
}

function closeSearchFly() {
  byId('searchFly')?.classList.remove('is-on');
}

function closeFlyouts() {
  byId('appearFly')?.classList.remove('is-on');
  byId('appearBtn')?.setAttribute('aria-expanded', 'false');
  closeSearchFly();
}

function renderSearchFly(query) {
  const fly = byId('searchFly');
  const q = query.trim().toLowerCase();
  if (!q) { closeSearchFly(); return; }
  const hits = allTasks().filter(t => [t.name, t.agent?.projectTitle, ...t.steps.map(s => s.name)].some(x => x?.toLowerCase().includes(q))).slice(0, 8);
  const markup = hits.length
    ? hits.map(t => `<button type="button" class="search-hit" data-do="choose:${t.id}">
        <div><b>${escHtml(t.name)}</b><small>${escHtml(nextAction(t))}</small></div>
        ${icon('right', 14)}
      </button>`).join('')
    : `<div style="padding:12px;font-size:12.5px;color:var(--ink-3);display:flex;align-items:center;justify-content:space-between;">
         <span>没有找到「${escHtml(query.trim())}」</span>
         ${sideBtn('new', '新建小事', 'plus', 'is-sm')}
       </div>`;
  setHtml(fly, markup);
  fly.classList.add('is-on');
}
