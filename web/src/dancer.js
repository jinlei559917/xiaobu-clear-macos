'use strict';
// Six short dances with volume-conserving squash/stretch, +55ms secondary follow-through lag,
// and velocity-preserving crossfade blending so mid-flight dance switches never snap to frame 0.
const choreography = (() => {
  const { sin, PI, max, min } = Math, turn = 2 * PI;
  const dances = [
    { name: '探头摇摆' }, { name: '扭扭尾羽' }, { name: '踢踏滑步' },
    { name: '扑棱起飞' }, { name: '左右横跳' }, { name: '歪头定格' }
  ];
  let bag = [], last = -1;
  let lastPose = null, blendFrom = null, blendStart = -1;
  const BLEND_SEC = 0.16; // 160ms interruptible state-machine crossfade (Manual §4.4)

  function draw() {
    if (!bag.length) {
      bag = dances.map((_, i) => i);
      for (let i = bag.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [bag[i], bag[j]] = [bag[j], bag[i]];
      }
      if (bag.at(-1) === last) [bag[0], bag[bag.length - 1]] = [bag.at(-1), bag[0]];
    }
    return last = bag.pop();
  }

  function notifySwitch() {
    if (lastPose) {
      blendFrom = { ...lastPose };
      blendStart = -1;
    }
  }

  const unit = x => max(0, min(1, x)), ease = x => unit(x) ** 2 * (3 - 2 * unit(x));
  const hit = (x, a, b, c, d) => ease((x - a) / (b - a)) * (1 - ease((x - c) / (d - c)));
  const mix = (a, b, f) => a + (b - a) * f;

  function rawPose(index, t, duration) {
    const total = duration > 3 ? 8 : duration > 1.8 ? 5 : 4;
    const finish = duration - (duration > 3 ? .64 : .41);
    const beat = total * min(1, t / finish), bar = Math.floor(beat), u = beat - bar, half = beat % 2;
    const side = bar % 2 ? -1 : 1, odd = bar % 2, pulse = hit(u, .04, .185, .27, .51);
    const anticipate = hit(u, .0, .14, .19, .31), stretch = hit(u, .12, .29, .4, .77);
    const fast = hit(u, .18, .285, .39, .7), swing = sin(PI * beat), left = sin(PI * u);
    const snatch = hit(u, .48, .57, .62, .82), twist = side * hit(u, .03, .27, .61, 1);
    const wind = ease(beat / .17) * (1 - ease((beat - total + .35) / .35));

    let x = 6 * swing, y = 10 * anticipate - 8 * stretch, tilt = 4 * swing, squash = .085 * anticipate - .065 * stretch;
    let hx = 0, hy = -6 * stretch, nod = 0, wing = 0, tail = 0, ruff = 0, far = 0;
    let fx = 0, fy = 0, fr = 0, bx = 0, by = 0, br = 0, blink = 0, bill = 0, look = 0, pop = 0;
    const front = (lift, kick, angle) => { fy = -lift; fx = kick; fr = angle; };
    const back = (lift, kick, angle) => { by = -lift; bx = kick; br = angle; };

    switch (index) {
      case 0: {
        const jut = fast + (odd ? .68 * snatch : 0);
        x = -17 * hit(u, .23, .43, .59, .92) + 7 * anticipate;
        hx = 21 * anticipate - 51 * jut + 9 * hit(u, .62, .8, .84, 1);
        hy = 12 * anticipate + 20 * jut - 18 * hit(u, .49, .7, .73, 1);
        nod = -13 * jut + 12 * anticipate + side * 4 * snatch;
        tilt = -7 * stretch + 4 * anticipate; tail = -22 * stretch + 10 * snatch;
        wing = -12 * fast - 9 * snatch; ruff = 16 * jut; bill = 15 * jut; look = -3 * jut;
        if (odd) front(24 * left, -20 * stretch, 21 * left); else back(21 * left, 10 * left, -15 * left);
        blink = hit(u, .69, .77, .81, .95); pop = jut;
        break;
      }
      case 1: {
        const wag = Math.tanh(2.15 * sin(PI * (beat - .06)));
        tilt = -11 * wag - 5 * fast; y = 10 * pulse - 6 * stretch + 3 * left;
        x = 15 * wag; hx = -x * .86 - 12 * snatch; hy = -17 * wag + 7 * anticipate; nod = 15 * wag;
        tail = -24 * wag - 14 * fast + 9 * snatch; wing = 6 * wag - 20 * stretch; ruff = 18 * wag;
        far = 27 * stretch; blink = odd ? hit(u, .12, .25, .55, .82) : 0;
        bill = 10 * hit(u, .25, .44, .6, .9); look = 4 * wag; pop = (odd ? snatch : fast) * .85;
        if (odd) back(24 * left, 19 * left, -27 * left); else front(17 * left, -15 * left, 16 * left);
        break;
      }
      case 2: {
        const glide = hit(half, .04, .69, 1.03, 1.71), kick = hit(u, .13, .32, .42, .86);
        x = 38 * glide - 12 * swing; tilt = 8 * twist; hx = -11 * twist - 26 * fast; hy = 9 * fast + 9 * twist;
        nod = -11 * twist; wing = -24 * kick - 8 * left; tail = 13 * twist - 6 * left;
        front(odd ? 31 * kick : 19 * left, 38 * hit(half, .14, .74, 1.05, 1.7) - 44 * kick * odd, odd ? 40 * kick : 12 * left);
        back(odd ? 15 * left : 28 * kick, 38 * hit(half, .02, .49, 1.16, 1.82) + 29 * kick * (1 - odd), odd ? 12 * left : -26 * left);
        pop = kick; blink = odd ? kick : 0; look = -3 * left; bill = 11 * snatch;
        break;
      }
      case 3: {
        const v = half * .5, flight = unit((v - .15) / .67), lift = 4 * flight * (1 - flight);
        const dip = hit(v, 0, .09, .12, .21) + hit(v, .73, .835, .86, 1);
        const flap = sin(beat * turn - .8);
        x = 12 * sin(beat * PI); y = 14 * dip - 36 * lift; squash = .14 * dip - .11 * lift; tilt = 4 * twist;
        hx = -15 * lift; hy = 14 * dip + 5 * lift; nod = 9 * lift - 3 * flap;
        wing = 9 * dip - (44 + 30 * flap) * lift; far = (61 + 24 * flap) * lift; ruff = 15 * flap * lift; tail = -15 * dip + 9 * lift;
        front(lift * 44, -23 * lift, 24 * lift); back(lift * 32, 24 * lift, -30 * lift);
        blink = dip; bill = 14 * lift; pop = lift * max(0, flap); look = 3 * flap;
        break;
      }
      case 4: {
        const air = unit((u - .19) / .61), hop = sin(PI * air);
        const target = i => i <= 0 || i >= total ? 0 : i % 2 ? -38 : 38;
        const a = target(bar), b = target(bar + 1), travel = mix(a, b, ease(air));
        x = travel; y = 10 * anticipate - 40 * hop + 10 * hit(u, .7, .82, .88, 1);
        squash = .11 * anticipate - .09 * hop + .13 * hit(u, .69, .81, .85, 1); tilt = side * hop * 10;
        hx = side * 30 * hop - 17 * fast; hy = 12 * hop + 9 * anticipate; nod = -side * 19 * hop;
        wing = -38 * hop; far = 46 * hop; tail = -14 * hop + 9 * anticipate; ruff = 14 * hop;
        front(42 * hop, travel - 19 * hop, 22 * hop); back(49 * hop, travel + 10 * hop, -21 * hop);
        look = -4 * twist; bill = 13 * hop; pop = hit(u, .64, .78, .84, 1); blink = pop;
        break;
      }
      case 5: {
        const freeze = hit(half, .02, .33, .88, 1.18), peck = hit(half, 1.04, 1.21, 1.35, 1.79);
        x = 10 * freeze - 17 * peck; tilt = 7 * freeze - 10 * peck;
        hx = 4 * freeze - 37 * peck; hy = -3 * freeze + 33 * peck;
        nod = 29 * freeze - 19 * peck; tail = -27 * peck + 9 * freeze;
        wing = -11 * freeze - 50 * peck; far = 38 * peck; ruff = 15 * peck;
        front(30 * freeze, -20 * freeze, 30 * freeze); back(15 * peck, 12 * peck, -12 * peck);
        blink = peck; look = 4 * freeze; bill = 18 * peck; pop = freeze * (1 - fast) + peck;
        break;
      }
    }
    const end = unit((t - finish) / (duration - finish)), flourish = hit(end, 0, .29, .35, .71);
    const hold = ease(end / .77), settle = ease(end / .94);
    const final = duration > 3;
    const accents = [-5, 9, 6, -8, -5, 14], wingEnd = [-5, -13, -6, -25, -15, -35], tailEnd = [-12, -19, -8, -3, -9, -14];
    const apply = (v, endVal = 0) => v * wind + endVal * hold;
    return {
      x: apply(x), y: apply(y) - 18 * flourish, tilt: apply(tilt, [1, -4, 3, 2, -3, 2][index]), squash: apply(squash) - .07 * flourish,
      hx: apply(hx, index === 0 ? -12 : 0) - 10 * flourish, hy: apply(hy, 0) + 12 * flourish,
      nod: apply(nod, accents[index]) + 9 * flourish, wing: apply(wing, wingEnd[index]) - 36 * flourish,
      far: apply(far) + 30 * flourish, tail: apply(tail, tailEnd[index]) - 11 * flourish, ruff: apply(ruff) + 8 * flourish,
      fx: apply(fx, index === 2 ? -21 : 0) - 9 * flourish, fy: apply(fy, index === 2 ? -19 : 0) - 21 * flourish, fr: apply(fr, index === 2 ? 30 : 0) + 18 * flourish,
      bx: apply(bx) + 8 * flourish, by: apply(by) - 16 * flourish, br: apply(br) - 13 * flourish,
      blink: unit(apply(blink, final && index % 2 ? 1 : 0) + flourish),
      smileArc: (final && end > 0.45) || flourish > 0.35,
      bill: apply(bill, final ? 6 : 0) + 9 * flourish,
      look: apply(look), lookX: -apply(look) * 0.18, lookY: apply(hy, 0) * 0.03,
      gaze: 0, pop: unit(pop * wind + flourish + .8 * settle), ground: unit(-y / 45)
    };
  }

  function pose(index, t, duration) {
    const primary = rawPose(index, t, duration);
    // Disney Principle #3: Secondary parts (wing, scarf ruff, tail) lag primary torso by +55ms!
    const lagT = max(0, t - 0.055);
    const lagged = rawPose(index, lagT, duration);
    primary.wing = lagged.wing;
    primary.ruff = lagged.ruff;
    primary.tail = lagged.tail;

    // Interruptible 160ms crossfade blend when switching dances mid-flight
    if (blendFrom) {
      if (blendStart < 0) blendStart = t;
      const elapsed = t - blendStart;
      if (elapsed >= 0 && elapsed < BLEND_SEC) {
        const f = ease(elapsed / BLEND_SEC);
        for (const k of Object.keys(primary)) {
          if (typeof primary[k] === 'number' && typeof blendFrom[k] === 'number') {
            primary[k] = mix(blendFrom[k], primary[k], f);
          }
        }
      } else {
        blendFrom = null;
      }
    }
    lastPose = primary;
    return primary;
  }

  return { draw, dances, pose, notifySwitch };
})();
