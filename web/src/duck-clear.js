'use strict';
// Calm, Glass-Harmonized 2.5D Xiaobu Companion Duck (Pure SVG, Zero WebGL2, Zero Bitmap Bloat)
// Adapts smoothly to Light/Dark/Tone CSS variables while preserving gaze, breathing, poke & 6 gentle dances.

let duckSerial = 0;

function duckClearScene(kind = 'main') {
  const k = 'dc' + (++duckSerial) + '_';
  const dancing = kind === 'dance';
  const feet = dancing
    ? `<g fill="none">
         <path data-bird="backLeg" stroke="var(--duck-stroke)" stroke-width="12.5"/>
         <path data-bird="backFoot" stroke="var(--duck-bill)" stroke-width="6.8"/>
         <path data-bird="frontLeg" stroke="var(--duck-stroke)" stroke-width="12.5"/>
         <path data-bird="frontFoot" stroke="var(--duck-bill)" stroke-width="6.8"/>
       </g>`
    : `<path data-bird="backLeg" d="M419 333q-7 14-17 24l9 8q3 6-4 5l-21-7q-7-3-1-8l24-25Z" fill="var(--duck-bill)"/>
       <path data-bird="frontLeg" d="M450 334q8 15 19 24l12-7q10-3 7 6l-14 13q-6 5-11-1l-22-31Z" fill="var(--duck-bill)"/>`;

  const head = `<g data-bird="head">
    <g data-bird="earTufts">
      <path d="M446 164Q432 147 447 151Q441 138 457 152Z" fill="var(--duck-body)" stroke-width="3"/>
    </g>
    <g clip-path="url(#${k}headMask)">
      <g data-bird="faceBase">
        <ellipse cx="476" cy="203" rx="28" ry="22" fill="var(--duck-body)" opacity=".35" stroke="none"/>
      </g>
      <g data-bird="cheek">
        <ellipse fill="var(--duck-cheek)" stroke="none" cx="471" cy="209" rx="10" ry="5.5" opacity=".72"/>
      </g>
      <g data-bird="eyeGroup">
        <g data-bird="pupil">
          <ellipse fill="var(--duck-stroke)" stroke="none" cx="484" cy="196" rx="4.6" ry="6"/>
          <circle cx="485.4" cy="193.8" r="1.5" fill="#FFFFFF" stroke="none"/>
        </g>
        <path data-bird="smile" opacity="0" d="M477 197Q484 189 491 197" fill="none" stroke="var(--duck-stroke)" stroke-width="3.6"/>
      </g>
      <g data-bird="brow">
        <path d="M477 183Q484 180 491 183" fill="none" stroke="var(--duck-stroke)" stroke-width="2.1" opacity=".48"/>
      </g>
    </g>
    <g data-bird="beakViseme">
      <g data-bird="jaw">
        <path d="M497 213Q509 227 526 214Q529 210 524 209L500 209Z" stroke-width="2.5" fill="var(--duck-bill)"/>
        <ellipse data-bird="tongue" cx="508" cy="214" rx="4.8" ry="2" fill="#F2958B" stroke="none" opacity="0"/>
      </g>
      <path d="M508 201q3 5 16 6 12 1 3 8-14 10-30 3-6-3-1-9l6-8Z" fill="var(--duck-bill)"/>
      <path d="M500 214q12 2 20-1" stroke-width="1.7" fill="none"/>
    </g>
  </g>`;

  const sparkles = dancing
    ? `<g data-bird="burst" opacity="0">
         <path d="M416 96l13-10M422 114l20-5M423 132l12 3" fill="none" stroke="var(--emerald)" stroke-width="4.2"/>
         <circle cx="102" cy="126" r="5" fill="var(--accent)" opacity=".75"/>
         <circle cx="82" cy="154" r="3.2" fill="var(--emerald)" opacity=".85"/>
       </g>`
    : '';

  return `<svg class="duck-svg duck-${kind}" viewBox="70 40 360 320" fill="none" xmlns="http://www.w3.org/2000/svg" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
    <defs>
      <clipPath id="${k}headMask"><ellipse cx="472" cy="199" rx="54" ry="48"/></clipPath>
    </defs>
    <ellipse data-bird="shade" cx="246" cy="316" rx="92" ry="11" fill="var(--ink-1)" opacity=".08"/>
    <g class="duck-bird" stroke="var(--duck-stroke)" stroke-linecap="round" stroke-linejoin="round" stroke-width="3.2" transform="translate(248 312) scale(1.16) translate(-438 -368)">
      <g data-bird="root" style="transform-origin:434px 365px">
        ${feet}
        <g data-bird="torso">
          <path data-bird="farWing" opacity="0" stroke-width="2.8" d="M452 276Q463 271 472 277Q492 281 501 275C509 274 513 281 510 288Q510 296 494 302Q462 317 452 295Z" fill="var(--duck-shade)"/>
          <path data-bird="outline" fill="var(--duck-body)" d="M384 304Q365 279 386 265L418 248q15-13 11-36c-6-26 9-51 36-54 29-3 49 17 47 44q-1 23-28 38c-9 7-8 19-1 36 12 34-5 65-42 69q-45 6-74-22-24-26-5-23l22 4Z"/>
          <path data-bird="belly" fill="var(--duck-shade)" stroke="none" d="M370 318q51 30 102 3c-19 31-79 28-102-3Z"/>
          <path data-bird="neck" fill="var(--duck-shade)" stroke="none" d="M432 221q22 21 52 11l-8 12-2 10-44-7Z"/>
          ${head}
          <g data-bird="ends">
            <path fill="var(--duck-scarf-deep)" d="M416 249q-24-21-42-21-21-1-9 9 8 7 6 18 15 0 34 4Z"/>
            <path fill="var(--duck-scarf)" d="M418 243q-12 15-38 13-7 4 6 13 16 6 38-16Z"/>
          </g>
          <g data-bird="pack">
            <path fill="var(--duck-pack)" d="M380 305q-22-6-19-23l6-20q4-15 24-12l24 7q8 3 3 17l-12 37q-7 6-26-6Z"/>
            <path fill="var(--duck-pack-hi)" d="M373 261q-16 1-16 10l1 8q-1 7 14 7l20 1 8-27q-8-6-27 1Z"/>
            <path fill="var(--duck-bill)" stroke-width="2.3" d="M371 280l7 1-2 11-7-1Z"/>
            <path d="M402 259q32 6 25 36l-23 25-10-5 15-25q8-14-11-20Z" fill="var(--duck-pack)"/>
          </g>
          <g data-bird="collar">
            <path fill="var(--duck-scarf)" d="M424 236q23 13 55 8l4 14q-32 12-65-7Z"/>
            <path fill="var(--duck-scarf-deep)" stroke="none" d="M428 248q29 11 52 4v5q-34 10-57-6Z"/>
          </g>
          <g data-bird="wing">
            <path fill="var(--duck-body)" d="M440 278q-12-6-23 3-11 12-22 13-8 4 0 14 9 10 27 7 22-4 26-19"/>
            <path d="M393 302q5 2 8 0m1 11 5-5" stroke-width="2" fill="none"/>
          </g>
        </g>
      </g>
    </g>
    ${sparkles}
  </svg>`;
}

const duckJoints = new WeakMap();
function poseDuck(scene, p) {
  if (!scene) return;
  if (!duckJoints.has(scene)) {
    duckJoints.set(scene, Object.fromEntries([...scene.querySelectorAll('[data-bird]')].map(n => [n.dataset.bird, n])));
  }
  const joints = duckJoints.get(scene);
  const r = x => Math.round(x * 100) / 100;
  const xy = (x, y) => r(x) + ' ' + r(y);
  const set = (name, value, key = 'transform') => {
    const node = joints[name];
    if (node && node.getAttribute(key) !== String(value)) node.setAttribute(key, value);
  };
  const pose = (x, y, angle, cx, cy) => `translate(${xy(x, y)}) rotate(${r(angle)} ${cx} ${cy})`;
  const rad = Math.PI / 180;
  const matrix = (cx, cy, x, y, angle, sx = 1, sy = 1) => {
    const co = Math.cos(angle * rad), si = Math.sin(angle * rad);
    return (a, b) => xy(x + cx + (a - cx) * co * sx - (b - cy) * si * sy, y + cy + (b - cy) * co * sy + (a - cx) * si * sx);
  };

  const {
    x = 0, y = 0, tilt = 0, squash = 0, rootSquash = 0,
    hx = 0, hy = 0, nod = 0, tail = 0, wing = 0, far = 0, ruff = 0,
    blink = 0, bill = 0, look = 0, gaze = 0, pop = 0,
    lookX = 0, lookY = 0, visemeId = 0, browTilt = 0, browLift = 0
  } = p;

  const torsoVol = conserveVolume(1 - squash);
  const rootVol = conserveVolume(1 - rootSquash);
  const sx = torsoVol.sx, sy = torsoVol.sy;

  set('root', `translate(434 365) scale(${xy(rootVol.sx, rootVol.sy)}) translate(-434 -365)`);

  const tx = -x * 0.56, ty = y * 0.66, lean = -tilt * 0.78;
  const dx = -hx * 0.56, dy = hy * 0.56, turn = -nod * 0.88;
  const face = matrix(470, 202, dx, dy, turn), rear = matrix(392, 316, 0, 0, -tail * 0.74);
  const chin = face(484, 240), start = face(429, 212), cheek = face(511, 225);
  const chest = xy(480 + dx * 0.24, 256 + dy * 0.22), neck = xy(418 + dx * 0.18, 248 + dy * 0.17);

  set('torso', `translate(${xy(432 + tx, 332 + ty)}) rotate(${r(lean)}) scale(${xy(sx, sy)}) translate(-432 -332)`);
  set('outline', `M384 304Q365 279 386 265L${neck}Q${xy(433 + dx * 0.52, 235 + dy * 0.46)} ${start}
    C${face(423, 186)} ${face(438, 161)} ${face(465, 158)}C${face(494, 155)} ${face(514, 175)} ${face(512, 202)}Q${cheek} ${chin}
    Q${xy(475 + dx * 0.48, 247 + dy * 0.54)} ${chest}L483 276C495 310 478 341 441 345Q396 351 ${rear(367, 323)}
    Q${rear(343, 297)} ${rear(362, 300)}Z`, 'd');
  set('belly', `M${rear(370, 318)}Q421 348 472 321C453 352 393 346 ${rear(370, 318)}Z`, 'd');
  set('neck', `M${face(434, 213)}Q${face(454, 241)} ${face(482, 235)}L${xy(472 + dx * 0.25, 246 + dy * 0.21)}L${xy(474 + dx * 0.21, 253 + dy * 0.21)}L${xy(429 + dx * 0.24, 247 + dy * 0.2)}Z`, 'd');
  set('head', pose(dx, dy, turn, 470, 202));

  const para = DUO_TOKENS.parallax25D;
  const gx = Math.max(-1, Math.min(1, lookX)) * (para.maxHeadOffsetPx.x * 0.5);
  const gy = Math.max(-1, Math.min(1, lookY)) * (para.maxHeadOffsetPx.y * 0.5);
  set('earTufts', `translate(${xy(gx * para.earTuftsOrBackHair, gy * para.earTuftsOrBackHair)})`);
  set('faceBase', `translate(${xy(gx * para.faceMaskBase, gy * para.faceMaskBase)})`);
  set('cheek', `translate(${xy(gx * para.cheeks, gy * para.cheeks)})`);
  set('eyeGroup', `translate(${xy(gx * para.eyesAndPupils, gy * para.eyesAndPupils)})`);
  set('brow', `translate(${xy(gx * para.brows, gy * para.brows + browLift)}) rotate(${r(browTilt)} 484 182)`);

  const vis = DUO_TOKENS.visemes[visemeId] || { openRatio: 0, widthRatio: 1 };
  const openDeg = Math.max(bill * 0.84, vis.openRatio * 18);
  set('beakViseme', `translate(${xy(gx * para.beakOrNose, gy * para.beakOrNose)}) translate(504 207) scale(${r(vis.widthRatio)} 1) translate(-504 -207)`);
  set('jaw', pose(0, 0, openDeg, 497, 213));
  set('tongue', openDeg > 7 ? r(Math.min(0.88, (openDeg - 6.5) / 11)) : '0', 'opacity');

  set('collar', pose(dx * 0.19, dy * 0.18, -nod * 0.05, 447, 248));
  set('ends', pose(dx * 0.18, dy * 0.18, ruff * 1.4 - tail * 0.42 - wing * 0.18, 418, 247));
  set('pack', pose(-tx * 0.10, -ty * 0.13, tail * -0.26 + lean * 0.12, 408, 264));
  set('wing', pose(0, 0, -wing * 1.18, 439, 283));
  set('farWing', `rotate(${r(-far * 0.84)} 459 286)`);
  set('farWing', r(Math.min(1, far / 15)), 'opacity');

  const eyeScaleY = Math.max(0.06, 1 - blink * 0.94);
  const happyArc = p.smileArc === true;
  set('pupil', `translate(${xy(-look * 0.65 + gx * 0.26, gaze + gy * 0.26)}) translate(484 196) scale(1 ${r(eyeScaleY)}) translate(-484 -196)`);
  set('pupil', happyArc ? '0' : '1', 'opacity');
  set('smile', happyArc ? '1' : '0', 'opacity');

  if (p.fx !== undefined) {
    const hip = matrix(432, 332, tx, ty, lean, sx, sy);
    const f = matrix(469, 364, -p.fx * 0.65, p.fy * 0.66, -p.fr);
    const b = matrix(392, 359, -p.bx * 0.65, p.by * 0.66, -p.br);
    const front = `M${hip(444, 328)}Q${hip(455, 348)} ${f(467, 364)}Q${f(469, 366)} ${f(471, 365)}L${f(484, 355)}`;
    const back = `M${hip(414, 331)}Q${hip(406, 345)} ${b(392, 357)}Q${b(390, 359)} ${b(394, 361)}L${b(406, 365)}`;
    set('frontLeg', front, 'd'); set('frontFoot', front, 'd');
    set('backLeg', back, 'd'); set('backFoot', back, 'd');
  }
  const height = Math.max(0, -y) / 52;
  set('shade', `translate(${r(tx * 1.15)} 0)`);
  set('shade', r(92 - 24 * height), 'rx');
  set('shade', r(Math.max(0.02, 0.08 * (1 - 0.65 * height))), 'opacity');
  set('burst', r(pop), 'opacity');
  set('burst', `translate(${xy(tx, dy * 0.4 - 6 * pop)})`);
}

const duckRig = (() => {
  const POKE_LINES = [
    '一步一步来就好',
    '看一眼也算开始',
    '我在这里陪着你',
    '不用着急，慢慢来',
    '做完这步就歇歇'
  ];
  let pokeCursor = 0, stateName = 'idle', stateRevertTimer = 0;
  let visemeId = 0, visemeTimers = [], speechEl = null, speechTimer = 0;
  let pointerActive = false, pointerX = 0, pointerY = 0;
  let saccadeX = 0, saccadeY = 0, nextSaccadeAt = 0;
  let nextBlinkAt = 0, blinkQueue = [], rafId = 0, lastTs = 0;

  const lookXSpring = new Spring1D(0, DUO_TOKENS.springs.gentleSettle);
  const lookYSpring = new Spring1D(0, DUO_TOKENS.springs.gentleSettle);
  const squashSpring = new Spring1D(0, DUO_TOKENS.springs.playfulBounce);
  const hopYSpring = new Spring1D(0, DUO_TOKENS.springs.playfulBounce);
  const nodSpring = new Spring1D(0, DUO_TOKENS.springs.gentleSettle);
  const wingLagSpring = new Spring1D(0, DUO_TOKENS.springs.secondaryLag);
  const scarfLagSpring = new Spring1D(0, DUO_TOKENS.springs.secondaryLag);

  const randRange = (a, b) => a + Math.random() * (b - a);
  function canRun() {
    if (typeof page === 'undefined' || page !== 'now' || (typeof compact !== 'undefined' && compact)) return false;
    if (typeof reduceMotion === 'function' && reduceMotion()) return false;
    if (document.hidden || document.body.classList.contains('effects-suspended')) return false;
    if (document.querySelector('dialog[open]')) return false;
    if (typeof footlights !== 'undefined' && footlights.mode === 'card') return false;
    return true;
  }
  function statePoseTargets() {
    switch (stateName) {
      case 'thinking': return { nod: 7, wing: 4, scarf: 2, browTilt: -5, browLift: -1, smile: false };
      case 'happy': return { nod: -9, wing: 15, scarf: 8, browTilt: 4, browLift: -2, smile: true };
      case 'celebrate': return { nod: -13, wing: 24, scarf: 13, browTilt: 5, browLift: -2.6, smile: true };
      case 'encouraging': return { nod: 10, wing: 9, scarf: 5, browTilt: -8, browLift: -1.4, smile: false };
      default: return { nod: 0, wing: 0, scarf: 0, browTilt: 0, browLift: 0, smile: false };
    }
  }
  function stepBlink(now) {
    const idle = DUO_TOKENS.nonHarmonicIdle;
    if (!nextBlinkAt) nextBlinkAt = now + randRange(...idle.blinkIntervalRangeMs);
    if (now >= nextBlinkAt && !blinkQueue.length) {
      blinkQueue.push({ start: now, closeMs: idle.blinkCloseMs, openMs: idle.blinkOpenMs });
      if (Math.random() < idle.doubleBlinkProbability) {
        blinkQueue.push({ start: now + idle.blinkCloseMs + idle.blinkOpenMs + idle.doubleBlinkGapMs, closeMs: idle.blinkCloseMs, openMs: idle.blinkOpenMs });
      }
      nextBlinkAt = now + randRange(...idle.blinkIntervalRangeMs);
    }
    let val = 0;
    while (blinkQueue.length) {
      const b = blinkQueue[0], elapsed = now - b.start;
      if (elapsed < 0) break;
      if (elapsed >= b.closeMs + b.openMs) { blinkQueue.shift(); continue; }
      val = elapsed <= b.closeMs ? elapsed / b.closeMs : 1 - (1 - Math.pow(1 - (elapsed - b.closeMs) / b.openMs, 2.4));
      break;
    }
    return val;
  }
  function tick(now) {
    rafId = 0;
    if (!canRun()) { lastTs = 0; return; }
    const dt = lastTs ? Math.min(0.05, Math.max(0.001, (now - lastTs) / 1000)) : 0.0167;
    lastTs = now;
    const idle = DUO_TOKENS.nonHarmonicIdle;
    const breathWave = Math.sin((2 * Math.PI * now) / idle.breathingPeriodMs) * idle.breathingScaleAmplitude;
    const blink = stepBlink(now);
    if (!nextSaccadeAt) nextSaccadeAt = now + randRange(...idle.saccadeIntervalRangeMs);
    if (!pointerActive && now >= nextSaccadeAt) {
      saccadeX = randRange(-0.26, 0.26);
      saccadeY = randRange(-0.20, 0.20);
      nextSaccadeAt = now + randRange(...idle.saccadeIntervalRangeMs);
    }
    const targetLX = pointerActive ? pointerX : saccadeX;
    const targetLY = pointerActive ? pointerY : saccadeY;
    lookXSpring.setTarget(targetLX);
    lookYSpring.setTarget(targetLY);
    const st = statePoseTargets();
    nodSpring.setTarget(st.nod - targetLY * 6);
    wingLagSpring.setTarget(st.wing + Math.max(0, -targetLY) * 5 - hopYSpring.x * 0.6 + breathWave * 85);
    scarfLagSpring.setTarget(st.scarf + targetLX * 4 - hopYSpring.v * 0.02);
    lookXSpring.step(dt); lookYSpring.step(dt); squashSpring.step(dt);
    hopYSpring.step(dt); nodSpring.step(dt); wingLagSpring.step(dt); scarfLagSpring.step(dt);
    const svg = document.querySelector('#duckMount .duck-svg');
    if (svg) {
      poseDuck(svg, {
        y: hopYSpring.x, squash: squashSpring.x, rootSquash: -breathWave,
        hx: -lookXSpring.x * 6, hy: lookYSpring.x * 5.5, nod: nodSpring.x,
        look: -lookXSpring.x * 2.8, gaze: lookYSpring.x * 2.4,
        lookX: lookXSpring.x, lookY: lookYSpring.x,
        ruff: scarfLagSpring.x, wing: wingLagSpring.x, blink, visemeId,
        browTilt: st.browTilt, browLift: st.browLift, smileArc: st.smile
      });
    }
    rafId = requestAnimationFrame(tick);
  }
  function ensureRunning() { if (!rafId && canRun()) rafId = requestAnimationFrame(tick); }
  function setPointerGaze(nx, ny, active) {
    pointerActive = !!active;
    pointerX = Math.max(-1, Math.min(1, nx || 0));
    pointerY = Math.max(-1, Math.min(1, ny || 0));
    ensureRunning();
  }
  function setState(next, durationMs = 0) {
    stateName = next;
    clearTimeout(stateRevertTimer);
    if (next === 'happy' || next === 'celebrate') {
      squashSpring.x = 0.09; squashSpring.setTarget(0); squashSpring.impulse(-2.0);
      hopYSpring.setTarget(0); hopYSpring.impulse(next === 'celebrate' ? -155 : -105);
      setTimeout(() => wingLagSpring.impulse(160), DUO_TOKENS.beatsMs.wingFollowLag);
    } else if (next === 'encouraging' || next === 'thinking') {
      squashSpring.impulse(0.75);
    }
    if (durationMs > 0) stateRevertTimer = setTimeout(() => { stateName = 'idle'; ensureRunning(); }, durationMs);
    ensureRunning();
  }
  function showSpeechBubble(text) {
    const panel = document.querySelector('.duck-panel');
    if (!panel || (typeof compact !== 'undefined' && compact)) return;
    clearTimeout(speechTimer);
    if (speechEl && speechEl.isConnected) speechEl.remove();
    speechEl = document.createElement('div');
    speechEl.className = 'duck-speech';
    speechEl.setAttribute('role', 'status');
    speechEl.textContent = text;
    panel.append(speechEl);
    speechTimer = setTimeout(() => {
      if (!speechEl) return;
      const dying = speechEl; speechEl = null;
      dying.classList.add('is-exiting');
      setTimeout(() => dying.remove(), 160);
    }, 1800);
  }
  function speak(phrase, mood = 'happy') {
    while (visemeTimers.length) clearTimeout(visemeTimers.pop());
    visemeId = 0;
    setState(mood, 1600);
    showSpeechBubble(phrase);
    if (typeof reduceMotion === 'function' && reduceMotion()) return;
    let offset = 0;
    for (const f of phraseToVisemes(phrase)) {
      visemeTimers.push(setTimeout(() => { visemeId = f.id; ensureRunning(); }, offset));
      offset += f.ms;
    }
  }
  function poke() {
    const line = POKE_LINES[pokeCursor % POKE_LINES.length];
    pokeCursor++;
    DuoAudio.playPokeChirp();
    speak(line, pokeCursor % 3 === 0 ? 'celebrate' : 'happy');
  }
  function celebrate(combo) {
    setState(combo?.characterState || 'happy', 1350);
  }
  document.addEventListener('visibilitychange', () => { if (!document.hidden) ensureRunning(); });
  return { ensureRunning, setPointerGaze, setState, speak, poke, celebrate };
})();

// Lightweight Pure-SVG Celebration Stage (No WebGL2)
const footlights = (() => {
  const miniWin = byId('miniWin');
  const miniStage = byId('miniStage');
  const miniCaption = byId('miniCaption');
  const demo = byId('danceDemo');
  const demoStage = byId('demoStage');
  let mode = 'off', show = null, rafId = 0, began = 0, hideTimer = 0, seq = 0, activeSvg = null;

  function stop() {
    if (rafId) cancelAnimationFrame(rafId);
    rafId = 0; clearTimeout(hideTimer); show = null; mode = 'off'; seq++; activeSvg = null;
    miniWin.hidden = true;
    miniStage.replaceChildren();
    if (demo.open) demo.close();
    demoStage.replaceChildren();
    if (typeof duckRig !== 'undefined') duckRig.ensureRunning();
  }
  function step(stamp) {
    rafId = 0;
    if (mode === 'off' || !show || !activeSvg || !activeSvg.isConnected) { stop(); return; }
    const elapsed = Math.max(0, (stamp - began) / 1000);
    const done = elapsed >= show.duration;
    const pose = choreography.pose(show.index, Math.min(elapsed, show.duration), show.duration);
    poseDuck(activeSvg, pose);
    if (!done) rafId = requestAnimationFrame(step);
  }
  function play(where, info) {
    stop();
    if (reduceMotion() || !state.prefs.dance || document.hidden) return;
    const token = seq;
    mode = where;
    show = info;
    const dance = choreography.dances[info.index];
    if (where === 'card') {
      const mount = byId('duckMount');
      if (!mount) { mode = 'off'; return; }
      setHtml(mount, duckClearScene('dance'));
      activeSvg = mount.querySelector('.duck-svg');
    } else if (where === 'toast') {
      setHtml(miniStage, duckClearScene('dance'));
      activeSvg = miniStage.querySelector('.duck-svg');
      miniCaption.textContent = dance.name + ' · 已记入足迹';
      miniWin.hidden = false;
      hideTimer = setTimeout(() => { if (seq === token) stop(); }, info.duration * 1000 + 260);
    } else if (where === 'demo') {
      setHtml(demoStage, duckClearScene('dance'));
      activeSvg = demoStage.querySelector('.duck-svg');
      byId('demoDance').textContent = dance.name;
      if (!demo.open) demo.showModal();
    }
    began = performance.now();
    rafId = requestAnimationFrame(step);
  }
  function settle() {
    if (mode === 'demo' || mode === 'toast') { stop(); return; }
    if (mode === 'card' && show && activeSvg) {
      if (rafId) cancelAnimationFrame(rafId);
      rafId = 0;
      poseDuck(activeSvg, choreography.pose(show.index, show.duration, show.duration));
      mode = 'idle';
    }
  }
  function ambient() {
    if (mode === 'demo' || mode === 'toast') return;
    if (mode === 'card' && reward && reward.memory.id === show?.key && state.prefs.dance) return;
    if (mode === 'card') {
      if (rafId) cancelAnimationFrame(rafId);
      rafId = 0; show = null; mode = 'off';
    }
    duckRig.ensureRunning();
  }
  demo.addEventListener('cancel', e => { e.preventDefault(); settle(); });
  return {
    play, stop, settle, ambient,
    get mode() { return mode; },
    get idle() { return !rafId; },
    get show() { return show; }
  };
})();
