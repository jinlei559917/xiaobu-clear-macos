'use strict';
// Lightweight physics, emerald starburst feedback, and Web Audio marimba (decoupled from reduceMotion)

const DUO_TOKENS = Object.freeze({
  springs: Object.freeze({
    tactilePop: Object.freeze({ stiffness: 520, damping: 28, mass: 1.0 }),
    playfulBounce: Object.freeze({ stiffness: 360, damping: 20, mass: 1.0 }),
    gentleSettle: Object.freeze({ stiffness: 300, damping: 26, mass: 1.0 }),
    secondaryLag: Object.freeze({ stiffness: 200, damping: 16, mass: 1.1 })
  }),
  errorShake: Object.freeze({ amplitudePx: 7, frequencyHz: 14, decayLambda: 9, durationMs: 300 }),
  parallax25D: Object.freeze({
    beakOrNose: 1.3,
    brows: 1.1,
    eyesAndPupils: 1.0,
    cheeks: 0.85,
    faceMaskBase: 0.35,
    earTuftsOrBackHair: -0.35,
    maxHeadOffsetPx: Object.freeze({ x: 12, y: 9 })
  }),
  nonHarmonicIdle: Object.freeze({
    breathingPeriodMs: 3400,
    breathingScaleAmplitude: 0.022,
    blinkIntervalRangeMs: Object.freeze([2800, 6000]),
    doubleBlinkProbability: 0.16,
    doubleBlinkGapMs: 140,
    blinkCloseMs: 55,
    blinkOpenMs: 95,
    saccadeIntervalRangeMs: Object.freeze([2000, 4400])
  }),
  visemes: Object.freeze([
    Object.freeze({ id: 0, openRatio: 0.00, widthRatio: 1.00 }),
    Object.freeze({ id: 1, openRatio: 0.06, widthRatio: 1.06 }),
    Object.freeze({ id: 2, openRatio: 0.18, widthRatio: 0.96 }),
    Object.freeze({ id: 3, openRatio: 0.40, widthRatio: 1.02 }),
    Object.freeze({ id: 4, openRatio: 0.36, widthRatio: 1.12 }),
    Object.freeze({ id: 5, openRatio: 0.86, widthRatio: 1.04 }),
    Object.freeze({ id: 6, openRatio: 0.68, widthRatio: 0.88 }),
    Object.freeze({ id: 7, openRatio: 0.30, widthRatio: 0.80 }),
    Object.freeze({ id: 8, openRatio: 0.26, widthRatio: 0.98 })
  ]),
  comboLadder: Object.freeze([
    Object.freeze({ combo: 1, tier: 'crisp', label: '轻快起步', particles: 8, characterState: 'happy', semitoneShift: 0 }),
    Object.freeze({ combo: 3, tier: 'momentum', label: '顺手推进', particles: 10, characterState: 'happy', semitoneShift: 2 }),
    Object.freeze({ combo: 5, tier: 'on-fire', label: '步步生风', particles: 12, characterState: 'celebrate', semitoneShift: 4 }),
    Object.freeze({ combo: 10, tier: 'milestone', label: '今日高光', particles: 16, characterState: 'celebrate', semitoneShift: 7 })
  ]),
  beatsMs: Object.freeze({ audioAttack: 16, characterReact: 90, particleBurst: 110, wingFollowLag: 55 })
});

class Spring1D {
  constructor(initial = 0, preset = DUO_TOKENS.springs.tactilePop) {
    this.x = initial;
    this.v = 0;
    this.target = initial;
    this.stiffness = preset.stiffness ?? 520;
    this.damping = preset.damping ?? 28;
    this.mass = preset.mass ?? 1;
  }
  setTarget(next) { this.target = next; return this; }
  impulse(dv) { this.v += dv; return this; }
  get settled() { return Math.abs(this.x - this.target) < 0.0008 && Math.abs(this.v) < 0.005; }
  step(dtSec) {
    let rem = Math.min(Math.max(0, dtSec), 0.064);
    while (rem > 0) {
      const h = Math.min(rem, 0.008);
      const accel = (-this.stiffness * (this.x - this.target) - this.damping * this.v) / this.mass;
      this.v += accel * h;
      this.x += this.v * h;
      rem -= h;
    }
    if (this.settled) { this.x = this.target; this.v = 0; return false; }
    return true;
  }
}

function conserveVolume(scaleY) {
  const sy = Math.min(1.22, Math.max(0.80, scaleY));
  return { sx: Math.round((1 / sy) * 10000) / 10000, sy: Math.round(sy * 10000) / 10000 };
}

function duoComboFor(stepCount, isFinalRound = false) {
  const ladder = DUO_TOKENS.comboLadder;
  if ((isFinalRound && stepCount >= 5) || stepCount >= 10) return ladder[3];
  if (stepCount >= 5 || (isFinalRound && stepCount >= 3)) return ladder[2];
  if (stepCount >= 3 || isFinalRound) return ladder[1];
  return ladder[0];
}

function phraseToVisemes(text) {
  const pattern = [5, 3, 4, 6, 1, 5, 7, 4, 8, 5, 6, 0];
  const chars = Array.from(String(text || '').replace(/[，。！？～、\s·]/g, ''));
  const frames = [];
  for (let i = 0; i < chars.length; i++) {
    const vis = pattern[(chars[i].charCodeAt(0) + i * 3) % (pattern.length - 1)] || 5;
    frames.push({ id: vis, ms: 90 }, { id: i % 3 === 1 ? 1 : 3, ms: 42 });
  }
  frames.push({ id: 0, ms: 120 });
  return frames;
}

const activeShakes = new WeakMap();
function duoErrorShake(element, focusElement = null) {
  const target = element || focusElement;
  if (focusElement && typeof focusElement.focus === 'function') focusElement.focus();
  setTimeout(() => DuoAudio.playGentleError(), DUO_TOKENS.beatsMs.audioAttack);
  if (typeof duckRig !== 'undefined') setTimeout(() => duckRig.setState('encouraging', 1100), 60);
  if (!target || (typeof reduceMotion === 'function' && reduceMotion())) return;
  const prev = activeShakes.get(target);
  if (prev) cancelAnimationFrame(prev);
  const { amplitudePx, frequencyHz, decayLambda, durationMs } = DUO_TOKENS.errorShake;
  const start = performance.now();
  const tick = now => {
    const elapsedMs = now - start;
    if (elapsedMs >= durationMs || !target.isConnected) {
      target.style.removeProperty('transform');
      activeShakes.delete(target);
      return;
    }
    const t = elapsedMs / 1000;
    const x = amplitudePx * Math.exp(-decayLambda * t) * Math.sin(2 * Math.PI * frequencyHz * t);
    target.style.transform = `translate3d(${x.toFixed(2)}px, 0, 0)`;
    activeShakes.set(target, requestAnimationFrame(tick));
  };
  activeShakes.set(target, requestAnimationFrame(tick));
}

// App Craft Clear Rule 8: Delicate 8-dot Emerald Starburst around completed checkboxes/buttons
function spawnEmeraldStarburst(anchorEl, count = 8) {
  if (!anchorEl || (typeof reduceMotion === 'function' && reduceMotion())) return;
  const rect = anchorEl.getBoundingClientRect();
  if (!rect.width && !rect.height) return;
  const cx = rect.left + rect.width / 2;
  const cy = rect.top + rect.height / 2;
  for (let i = 0; i < count; i++) {
    const dot = document.createElement('span');
    dot.className = 'sp';
    const angle = (Math.PI * 2 * i) / count + (i % 2 ? 0.12 : -0.1);
    const dist = 16 + (i % 3) * 8;
    dot.style.left = cx + 'px';
    dot.style.top = cy + 'px';
    dot.style.setProperty('--dx', (Math.cos(angle) * dist).toFixed(1) + 'px');
    dot.style.setProperty('--dy', (Math.sin(angle) * dist).toFixed(1) + 'px');
    document.body.append(dot);
    setTimeout(() => dot.remove(), 460);
  }
}

// Procedural Soft Marimba Audio (decoupled from reduceMotion so sound preference works independently)
const DuoAudio = (() => {
  let ctx = null;
  function canPlay() {
    if (typeof state === 'undefined' || state.prefs?.sound === false) return false;
    if (document.hidden) return false;
    return true;
  }
  function ensureContext() {
    if (!canPlay()) return null;
    if (!ctx) {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (!AudioCtx) return null;
      try { ctx = new AudioCtx(); } catch (_) { return null; }
    }
    if (ctx.state === 'suspended') ctx.resume().catch(() => {});
    return ctx;
  }
  function marimbaNote(ac, freq, startOffsetSec, durationSec, peakGain = 0.12) {
    const t0 = ac.currentTime + Math.max(0, startOffsetSec);
    const osc = ac.createOscillator();
    const overtone = ac.createOscillator();
    const gain = ac.createGain();
    const overtoneGain = ac.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(freq, t0);
    overtone.type = 'sine';
    overtone.frequency.setValueAtTime(freq * 3.98, t0);
    gain.gain.setValueAtTime(0.0001, t0);
    gain.gain.linearRampToValueAtTime(peakGain, t0 + 0.008);
    gain.gain.exponentialRampToValueAtTime(0.0008, t0 + durationSec);
    overtoneGain.gain.setValueAtTime(0.0001, t0);
    overtoneGain.gain.linearRampToValueAtTime(peakGain * 0.22, t0 + 0.005);
    overtoneGain.gain.exponentialRampToValueAtTime(0.0001, t0 + Math.min(0.07, durationSec * 0.45));
    osc.connect(gain);
    overtone.connect(overtoneGain);
    overtoneGain.connect(gain);
    gain.connect(ac.destination);
    osc.start(t0);
    overtone.start(t0);
    osc.stop(t0 + durationSec + 0.02);
    overtone.stop(t0 + durationSec + 0.02);
  }
  function playTap() {
    const ac = ensureContext();
    if (!ac || ac.state !== 'running') return;
    const t0 = ac.currentTime;
    const osc = ac.createOscillator();
    const gain = ac.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(520, t0);
    osc.frequency.exponentialRampToValueAtTime(280, t0 + 0.02);
    gain.gain.setValueAtTime(0.0001, t0);
    gain.gain.linearRampToValueAtTime(0.022, t0 + 0.003);
    gain.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.022);
    osc.connect(gain);
    gain.connect(ac.destination);
    osc.start(t0);
    osc.stop(t0 + 0.026);
  }
  function playSuccess(semitoneShift = 0, isFinal = false) {
    const ac = ensureContext();
    if (!ac) return;
    const transpose = Math.pow(2, semitoneShift / 12);
    const base = 523.25 * transpose;
    if (isFinal) {
      marimbaNote(ac, base, 0.0, 0.24, 0.11);
      marimbaNote(ac, base * 1.2599, 0.068, 0.26, 0.12);
      marimbaNote(ac, base * 1.4983, 0.136, 0.30, 0.13);
      marimbaNote(ac, base * 2.0, 0.212, 0.42, 0.14);
    } else {
      marimbaNote(ac, base, 0.0, 0.20, 0.11);
      marimbaNote(ac, base * 1.2599, 0.070, 0.30, 0.12);
    }
  }
  function playGentleError() {
    const ac = ensureContext();
    if (!ac) return;
    marimbaNote(ac, 329.63, 0.0, 0.17, 0.075);
    marimbaNote(ac, 277.18, 0.075, 0.23, 0.065);
  }
  function playPokeChirp() {
    const ac = ensureContext();
    if (!ac) return;
    marimbaNote(ac, 587.33, 0.0, 0.13, 0.085);
    marimbaNote(ac, 783.99, 0.055, 0.19, 0.095);
  }
  return { playTap, playSuccess, playGentleError, playPokeChirp };
})();
