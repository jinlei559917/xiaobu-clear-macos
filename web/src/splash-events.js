'use strict';
// ~1.3s Dual-Droplet Splash, Frameless Window Integration, Scheme C Pointer Glow, and Event Boot

const systemMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
const reduceMotion = () => state.prefs.still || systemMotion.matches;

// ~1.3s Dual-Droplet Liquid Fusion & Prism Iris Splash (App Craft Clear Rule 8)
let splashTimers = [];
function closeWelcome() {
  while (splashTimers.length) clearTimeout(splashTimers.pop());
  const sp = byId('splash');
  if (!sp || sp.classList.contains('go')) return;
  sp.classList.remove('play');
  sp.classList.add('ex');
  splashTimers.push(setTimeout(() => {
    sp.classList.add('go');
    sp.classList.remove('ex');
    sp.setAttribute('aria-hidden', 'true');
  }, 260));
}

function playWelcome(preview = false) {
  if (reduceMotion()) return;
  if (!preview && (!state.prefs.welcome || window.XbHost?.silent || blocked || progress().timer?.end > Date.now() || openPlans().some(t => dueAt(t) <= Date.now()))) return;
  closeFlyouts();
  if (modal.open) modal.close();
  while (splashTimers.length) clearTimeout(splashTimers.pop());
  const sp = byId('splash');
  if (!sp) return;
  setHtml(byId('spMark'), logo);
  byId('spSub').textContent = state.log.length || state.mine.length ? '欢迎回来，先做眼前这一步' : '慢慢来，先做眼前这一步';
  sp.classList.remove('go', 'ex', 'play');
  sp.setAttribute('aria-hidden', 'false');
  void sp.offsetWidth;
  sp.classList.add('play');
  splashTimers.push(setTimeout(() => closeWelcome(), 1320));
}

// Native Frameless Window Controls (Windows) & Integrated Traffic-Light Drag (macOS)
function initNativeFrame() {
  const kbd = byId('searchKbd');
  if (kbd) kbd.textContent = isMacHost ? '⌘ K' : 'Ctrl K';
  if (!native) return;
  const root = document.documentElement;
  onHostMessage(data => {
    if (data === 'stage:sleep') document.body.classList.add('effects-suspended');
    if (data === 'stage:wake') { document.body.classList.remove('effects-suspended'); duckRig.ensureRunning(); }
  });
  if (isMacHost) {
    root.classList.add('macos');
    const isInteractive = el => !!el?.closest('button,input,textarea,select,a,label,[data-do],dialog');
    const triggerDrag = e => {
      if (e.button !== 0 || isInteractive(e.target)) return;
      if (e.detail >= 2) { send('frame:zoom'); return; }
      send('frame:drag');
    };
    for (const dragArea of [byId('bar'), document.querySelector('.brand-row')]) {
      if (dragArea) dragArea.addEventListener('mousedown', triggerDrag);
    }
    // Also allow dragging via the top 44px traffic-light clearance band of the sidebar
    const sidebar = byId('sidebar');
    if (sidebar) {
      sidebar.addEventListener('mousedown', e => {
        if (e.clientY <= 44) triggerDrag(e);
      });
    }
    return;
  }
  if (!window.XbHost.frame) return;
  root.classList.add('framed');
  const controls = document.createElement('div');
  controls.id = 'windowButtons';
  controls.setAttribute('role', 'group');
  controls.setAttribute('aria-label', '窗口控制');
  const glyph = (cmd, label, shape) => `<button type="button" data-wincmd="${cmd}" aria-label="${label}" title="${label}"><svg width="11" height="11" viewBox="0 0 12 12" fill="none" stroke="currentColor" stroke-width="1.2" stroke-linecap="round">${shape}</svg></button>`;
  setHtml(controls,
    glyph('min', '最小化', '<line x1="1.5" y1="6" x2="10.5" y2="6"/>') +
    glyph('zoom', '最大化', '<rect class="enlarge" x="1.8" y="1.8" width="8.4" height="8.4" rx="1.4"/><path class="restore" d="M3.6 3.6V2.2a.8.8 0 0 1 .8-.8h5.4a.8.8 0 0 1 .8.8v5.4a.8.8 0 0 1-.8.8H8.4M2.2 3.8h5.4a.8.8 0 0 1 .8.8v5.2a.8.8 0 0 1-.8.8H2.2a.8.8 0 0 1-.8-.8V4.6a.8.8 0 0 1 .8-.8Z"/>') +
    glyph('close', '关闭窗口', '<line x1="2" y1="2" x2="10" y2="10"/><line x1="10" y1="2" x2="2" y2="10"/>')
  );
  byId('tbRight').append(controls);
  const zoom = controls.querySelector('[data-wincmd=zoom]');
  controls.addEventListener('click', event => {
    event.stopPropagation();
    const key = event.target.closest('[data-wincmd]')?.dataset.wincmd;
    if (key && event.detail < 2) send('frame:' + key);
  });
  onHostMessage(data => {
    if (data !== 'frame:normal' && data !== 'frame:max') return;
    const big = data === 'frame:max';
    root.classList.toggle('maximized', big);
    zoom.title = big ? '还原窗口大小' : '最大化';
    zoom.setAttribute('aria-label', zoom.title);
  });
  const frame = document.createElement('div');
  frame.id = 'resizeFrame';
  frame.setAttribute('aria-hidden', 'true');
  setHtml(frame, ['n', 'e', 's', 'w', 'ne', 'se', 'sw', 'nw'].map(dir => `<i class="${dir}" style="cursor:${dir}-resize"></i>`).join(''));
  frame.addEventListener('pointerdown', e => { if (e.button === 0) { e.preventDefault(); send('frame:size'); } });
  document.body.append(frame);
  if ('showPopover' in controls) {
    const obs = new MutationObserver(() => {
      const host = [...document.querySelectorAll('dialog[open]')].at(-1);
      const targetParent = host || byId('tbRight');
      if (targetParent === controls.parentElement) return;
      if (controls.matches(':popover-open')) controls.hidePopover();
      if (host) { controls.popover = 'manual'; host.append(controls); controls.showPopover(); }
      else { controls.removeAttribute('popover'); byId('tbRight').append(controls); }
    });
    for (const node of document.querySelectorAll('dialog')) obs.observe(node, { attributes: true, attributeFilter: ['open'] });
  }
}

// Scheme C Pointer-Following Glass Glow (--mx / --my) + Gentle 2.5D Duck Gaze Tracking
document.addEventListener('pointermove', e => {
  const glassBtn = e.target.closest('.lg-btn-accent, .lg-btn-clear');
  if (glassBtn) {
    const r = glassBtn.getBoundingClientRect();
    glassBtn.style.setProperty('--mx', (e.clientX - r.left).toFixed(1) + 'px');
    glassBtn.style.setProperty('--my', (e.clientY - r.top).toFixed(1) + 'px');
  }
  const hero = byId('hero');
  if (hero && page === 'now' && !compact && !modal.open) {
    const box = hero.getBoundingClientRect();
    const inside = e.clientX >= box.left && e.clientX <= box.right && e.clientY >= box.top && e.clientY <= box.bottom;
    if (inside) {
      const nx = Math.max(-1, Math.min(1, (e.clientX - (box.left + box.width * 0.72)) / Math.max(1, box.width * 0.45)));
      const ny = Math.max(-1, Math.min(1, (e.clientY - (box.top + box.height * 0.44)) / Math.max(1, box.height * 0.55)));
      duckRig.setPointerGaze(nx, ny, true);
    } else {
      duckRig.setPointerGaze(0, 0, false);
    }
  }
}, { passive: true });
document.documentElement.addEventListener('pointerleave', () => duckRig.setPointerGaze(0, 0, false), { passive: true });

// Core Task & Action Dispatch
function choose(id, jump = null, reset = false) {
  if (!lookup(id)) return;
  const old = state.active;
  if (old !== id) hold(progress(old).timer);
  state.active = id; reward = null; resting = false; rotation = 0;
  if (reset || progress().finished) state.progress[id] = initial();
  const p = progress();
  if (jump !== null) {
    p.at = jump; p.level = 0;
    p.done = p.done.filter(i => i !== jump);
    resetTime(p);
  }
  closeFlyouts();
  if (modal.open) modal.close();
  save();
  showPage('now');
}

function changeData(value) {
  if (!value) return;
  const raw = JSON.stringify(value);
  try {
    if (!native) localStorage.setItem(storeKey, raw);
    else send('reset:' + raw);
  } catch (_) { modal.close(); notice('保存空间不足，没有替换本机记录'); return; }
  scheduleTab = 'day'; dayDraft = ''; showDone = false; planText = ''; draftPlan = null; editPlan = null; planDate = tomorrow();
  state = value; blocked = false; warning(''); rotation = 0; reward = null; resting = false; group = 'all'; incoming = null;
  modal.close(); showPage('now'); notice('本机数据已更新');
}

function appearAction(id, arg) {
  if (id === 'toggle') return toggleAppearFly();
  if (id === 'openFromSettings') { modal.close(); return toggleAppearFly(true); }
  if (id === 'dark') {
    state.prefs.theme = state.prefs.theme === 'dark' ? 'light' : 'dark';
    syncAppearance(); save(); renderAppearFly(); return;
  }
  if (id === 'tone' && Object.hasOwn(clearTones, arg)) {
    state.prefs.theme = 'light';
    state.prefs.tone = arg;
    syncAppearance(); save(); renderAppearFly(); return;
  }
  if (id === 'reduce') {
    state.prefs.reduceTransparency = !state.prefs.reduceTransparency;
    syncAppearance(); save(); renderAppearFly(); return;
  }
  if (id === 'sound') {
    state.prefs.sound = state.prefs.sound === false;
    if (state.prefs.sound) DuoAudio.playSuccess(0, false);
    save(); renderAppearFly(); return;
  }
}

function dispatch(action, node) {
  const [act, id, arg] = action.split(':');
  const p = progress(), t = current();
  switch (act) {
    case 'skipSplash': return closeWelcome();
    case 'appear': return appearAction(id, arg);
    case 'pokeDuck': return duckRig.poke();
    case 'demo-play': return showSample();
    case 'demo-close': return footlights.settle();
    case 'encore':
      if (reward?.show && canDance()) {
        if (typeof choreography.notifySwitch === 'function') choreography.notifySwitch();
        footlights.play('card', reward.show);
      }
      return;
    case 'daytool': return dayAction(id, arg, node);
    case 'pl': return planDispatch(id, arg, null, node);
    case 'page': closeFlyouts(); return showPage(id);
    case 'close': modal.close(); return;
    case 'settings': return settings();
    case 'project': return projectAction(id, arg);
    case 'toggleNote': return setNote(!state.prefs.note);
    case 'previewWelcome': return playWelcome(true);
    case 'rotate': rotation++; renderNow(); return;
    case 'group': group = id; renderLibrary(); return;
    case 'older': logLimit += 40; renderJournal(); return;
    case 'compact':
      closeFlyouts();
      if (page !== 'now') showPage('now');
      compact = !compact;
      if (native) send(compact ? 'compact:' + window.innerWidth : 'full');
      render();
      byId('workspace')?.scrollTo(0, 0);
      return;
    case 'choose':
      closeFlyouts();
      if (byId('globalSearch')) byId('globalSearch').value = '';
      if (state.active === id && !p.finished) { resting = false; showPage('now'); return; }
      return choose(id);
    case 'pick': {
      const mine = state.mine.filter(o => !o.plan && !state.progress[o.id]?.finished);
      const candidates = mine.length > 1 ? mine.filter(o => o.id !== state.active) : mine;
      if (!candidates.length) return;
      return choose(candidates[Math.floor(Math.random() * candidates.length)].id);
    }
    case 'steps': return stepList(t);
    case 'manage': return stepList(lookup(id));
    case 'jump': return choose(id, +arg);
    case 'restart': return choose(id, null, true);
    case 'again': return choose(t.id, null, true);
    case 'smaller': p.level = Math.min(2, p.level + 1); resetTime(p); DuoAudio.playTap(); break;
    case 'larger': p.level = Math.max(0, p.level - 1); resetTime(p); DuoAudio.playTap(); break;
    case 'easier': p.level = 0; resetTime(p); DuoAudio.playTap(); break;
    case 'time': return timeMenu();
    case 'duration':
      if (timeOptions.includes(+id)) {
        if (duration() !== +id) { p.seconds = +id; if (p.timer) begin(); }
        modal.close();
      }
      break;
    case 'start': begin(); DuoAudio.playTap(); duckRig.setState('thinking', 1300); break;
    case 'pause': if (p.timer) { if (p.timer.paused) resume(p.timer); else hold(p.timer); DuoAudio.playTap(); } break;
    case 'done':
      if (reward || p.finished || resting) return;
      clearTimeout(noticeTimer); byId('toast').hidden = true;
      reward = completedStep(node);
      break;
    case 'undo':
      if (!reward) return;
      state.progress[t.id] = reward.before;
      if (state.marks[t.id]) delete state.marks[t.id].finished;
      state.log = state.log.filter(e => e.id !== reward.memory.id);
      reward = null; notice('已经撤销'); break;
    case 'continue': reward = null; resting = false; DuoAudio.playTap(); break;
    case 'rest': hold(p.timer); reward = null; resting = true; duckRig.setState('encouraging', 1400); break;
    case 'back': resting = false; if (p.timer?.paused) resume(p.timer); DuoAudio.playTap(); break;
    case 'record': return recordEntry();
    case 'record-save': return saveEntry();
    case 'note': return journalNote(id);
    case 'save-note': {
      const e = state.log.find(x => x.id === id);
      if (e) e.note = byId('note').value.trim();
      modal.close(); notice('已保存'); break;
    }
    case 'delete-entry': return confirmPanel('删除这条足迹？', '会移除这条足迹和随附的留言，保留任务进度。', 'erase:' + id, '删除');
    case 'erase':
      state.log = state.log.filter(e => e.id !== id);
      if (reward?.memory.id === id) reward = null;
      modal.close(); break;
    case 'new': return editor();
    case 'edit': return editor(lookup(id));
    case 'batch': return newBatch();
    case 'add-batch': return addBatch();
    case 'save-task': return confirmTask(false);
    case 'do-task': return confirmTask(true);
    case 'suggest':
      if (handEdited) {
        setHtml(byId('form-error'), '会替换上面手写的步骤。 ' + txtBtn('resuggest', '确认重新拆分'));
        return;
      }
      return suggestDraft();
    case 'resuggest': byId('form-error').textContent = ''; return suggestDraft();
    case 'drop':
      handEdited = true;
      draft.steps.splice(+id, 1);
      if (!draft.steps.length) draft.steps.push(step(''));
      editRows(); return;
    case 'add-row':
      handEdited = true;
      if (draft.steps.length < 50) draft.steps.push(step(''));
      editRows(); modal.querySelector('[data-index="' + (draft.steps.length - 1) + '"]')?.focus(); return;
    case 'remove': return confirmPanel('从清单移除？', '会删除「' + lookup(id).name + '」和它的进度，已有足迹会保留。', 'remove-yes:' + id, '移除');
    case 'remove-yes':
      state.mine = state.mine.filter(o => o.id !== id);
      delete state.progress[id]; delete state.marks[id];
      if (id === state.active) { state.active = 'room'; reward = null; resting = false; }
      modal.close(); break;
    case 'export': return exportBackup();
    case 'import': byId('upload').click(); return;
    case 'take-import': return changeData(incoming);
    case 'wipe': return confirmPanel('清空这台设备上的记录？', '自定义小事、进度、足迹与设置将清空，无法撤销。' + (startupMode === 'always' ? '开机自动启动会保留。' : '') + '可以先导出备份。', 'wipe-yes', '确认清空');
    case 'wipe-yes': return changeData(fresh());
    default: return;
  }
  save(); render();
}

// Global Event Listeners
document.addEventListener('click', e => {
  const b = e.target.closest('button[data-do]');
  if (b && !b.disabled) {
    if (e.detail > 1 && ['start', 'done', 'continue', 'back', 'rest', 'again', 'undo', 'smaller'].includes(b.dataset.do)) return;
    dispatch(b.dataset.do, b);
    return;
  }
  if (!e.target.closest('#appearFly, #appearBtn')) {
    byId('appearFly')?.classList.remove('is-on');
    byId('appearBtn')?.setAttribute('aria-expanded', 'false');
  }
  if (!e.target.closest('#searchFly, #searchBox')) closeSearchFly();
});

document.addEventListener('input', e => {
  const el = e.target;
  if (el.id === 'dayDraft') dayDraft = el.value;
  if (el.id === 'searchTasks') drawIdeas();
  if (el.id === 'globalSearch') renderSearchFly(el.value);
  if (el.id === 'glassRange') {
    state.prefs.glassScale = parseFloat(el.value) || 1;
    syncAppearance();
    const lbl = byId('appearFly')?.querySelector('.fly-row:nth-child(3) small');
    if (lbl) lbl.textContent = Math.round(state.prefs.glassScale * 100) + '%';
    save();
  }
});

document.addEventListener('submit', e => {
  if (e.target.id !== 'quickEntry') return;
  e.preventDefault();
  const input = e.target.querySelector('input'), name = input.value.trim();
  if (!name) { duoErrorShake(e.target, input); return; }
  const id = uid(), template = suggest(name);
  state.mine.unshift({ id, name, group: template.group, pic: template.pic, steps: [step(name)] });
  state.marks[id] = page === 'day' ? { day: today() } : { star: true };
  dayDraft = '';
  dayRefresh();
  byId('dayDraft')?.focus();
});

modal.addEventListener('input', e => {
  const el = e.target, idx = el.dataset.index;
  if (el.id === 'name' && !handEdited) suggestDraft();
  if (idx != null && draft) { handEdited = true; draft.steps[+idx] = step(el.value); }
  if (byId('form-error')) byId('form-error').textContent = '';
});

modal.addEventListener('change', e => {
  const id = e.target.id;
  if (id === 'note' && native && e.target.type === 'checkbox') return setNote(e.target.checked);
  if (id === 'autoStart' && native) { e.target.disabled = true; send(e.target.checked ? 'startup:on' : 'startup:off'); return; }
  if (id === 'reduceTrans') { state.prefs.reduceTransparency = e.target.checked; syncAppearance(); save(); return; }
  if (id === 'quiet' || id === 'still' || id === 'showWelcome' || id === 'dance' || id === 'sound') {
    state.prefs[id === 'showWelcome' ? 'welcome' : id] = e.target.checked;
    if (id === 'sound' && e.target.checked) DuoAudio.playSuccess(0, false);
    refreshMotionControls();
    duckRig.ensureRunning();
  } else if (id === 'defaultTime') state.prefs.defaultTime = +e.target.value;
  else return;
  save(); render();
});

modal.addEventListener('keydown', e => {
  if (e.isComposing || e.key !== 'Enter') return;
  if (e.target.id === 'memoryName') { e.preventDefault(); return saveEntry(); }
  if (e.target.id === 'name') { e.preventDefault(); confirmTask(true); }
  if (e.target.dataset.index != null) {
    e.preventDefault();
    const i = +e.target.dataset.index + 1;
    if (i < draft.steps.length) modal.querySelector('[data-index="' + i + '"]')?.focus();
    else dispatch('add-row');
  }
  if ((e.ctrlKey || e.metaKey) && e.target.id === 'bulk') addBatch();
});

modal.addEventListener('click', e => {
  if (e.target !== modal) return;
  const r = modal.getBoundingClientRect();
  if (e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom) modal.close();
});

byId('splash').addEventListener('click', () => closeWelcome());

document.addEventListener('keydown', e => {
  if (e.key === 'Escape') {
    if (!byId('splash').classList.contains('go')) { e.preventDefault(); closeWelcome(); return; }
    if (byId('appearFly').classList.contains('is-on') || byId('searchFly').classList.contains('is-on')) { closeFlyouts(); return; }
    if (['toast', 'card'].includes(footlights.mode) && !footlights.idle) { e.preventDefault(); footlights.settle(); return; }
    if (compact && !modal.open) { e.preventDefault(); dispatch('compact'); return; }
  }
  if (byId('danceDemo').open) return;
  if (!modal.open && (e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k' && !compact) {
    e.preventDefault();
    const inp = byId('globalSearch');
    if (inp && inp.offsetParent) { inp.focus(); inp.select(); }
    else openDaySuggestions(true);
    return;
  }
  if (modal.open || e.isComposing || e.metaKey || e.altKey || e.ctrlKey) return;
  if (e.key.toLowerCase() === 'n' && !compact && !e.target.closest('input,textarea,select,[contenteditable]')) {
    e.preventDefault();
    editor();
  }
});

byId('upload').addEventListener('change', readBackup);
systemMotion.addEventListener('change', () => {
  if (reduceMotion()) closeWelcome();
  refreshMotionControls();
});

if (native) {
  onHostMessage(data => {
    if (data === 'saved') warning('');
    if (data === 'saveError') warning('没能写入本机记录，请在设置里导出备份。');
    if (data === 'exported') notice('备份已导出');
    if (data === 'exportError') notice('导出未成功，请换一个位置重试');
    if (data === 'full') { compact = false; render(); }
  });
} else {
  window.addEventListener('storage', e => {
    if (e.key !== storeKey || !e.newValue) return;
    try { state = restore(e.newValue); reward = null; resting = false; render(); }
    catch (_) { warning('其他窗口写入的记录无法读取，请先备份。'); }
  });
}

// Mount static shell icons & boot
setHtml(byId('brandIco'), logo);
setHtml(byId('compactBrandIco'), logo);
setHtml(byId('searchIco'), icon('search', 14));
setHtml(byId('appearBtn'), icon('sliders', 15));
setHtml(byId('settingsBtn'), icon('gear', 15));
setHtml(byId('expandBtn'), icon('expand', 15));
setHtml(byId('demoCloseBtn'), icon('close', 14));

initNativeFrame();
render();
setupPlanner();
setupAgent();
setInterval(() => tick(), 300);
playWelcome();
