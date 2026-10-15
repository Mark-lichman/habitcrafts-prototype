/* ============================================================================
   HabitCrafts — views/study-anims.js
   THE DIAGRAMS THAT MOVE.                                              [E4]

   An animation earns its place in a lesson only when the motion IS the idea:
   a cycle that turns, a molecule that splits, a curve that decays and then
   decays more slowly after each review. Animations that decorate (confetti, a
   mascot, a bouncing title) measurably hurt learning, so there are none here.

   Each diagram is inline SVG, tokens only, and plays imperatively through the
   Web Animations API, never by re-rendering. Under reduced motion every
   animation runs at zero duration, so the student gets the finished diagram,
   still and complete, with nothing missing.

     markup(id)        → the SVG string for a card
     play(el, id, o)   → start it inside `el`; returns a cancel function
   ========================================================================= */

import { html, raw } from '../ui.js';

const reduced = () => !!(window.HC && window.HC.reducedMotion && window.HC.reducedMotion());

/* One helper so every timing respects reduced motion in one place. */
function runner(still) {
  const timers = [];
  const anims = [];
  const r = still || reduced();
  return {
    at(ms, fn) { timers.push(setTimeout(fn, r ? 0 : ms)); },
    go(el, frames, opts) {
      if (!el) return null;
      const a = el.animate(frames, Object.assign({ fill: 'forwards', easing: 'cubic-bezier(0.2, 0, 0, 1)' },
        opts, r ? { duration: 0, delay: 0, iterations: 1 } : {}));
      anims.push(a);
      return a;
    },
    cancel() { timers.forEach(clearTimeout); anims.forEach((a) => a.cancel()); },
  };
}

/* --------------------------------------------------------------------------
   SPLIT — glycolysis: one six-carbon glucose becomes two three-carbon pyruvate
-------------------------------------------------------------------------- */

const HEX = [[150, 40], [176, 55], [176, 85], [150, 100], [124, 85], [124, 55]];
const SPLIT_TO = [[70, 60], [96, 75], [70, 90], [204, 60], [230, 75], [204, 90]];

function splitMarkup() {
  return html`
    <svg class="anim anim--split" viewBox="0 0 300 170" role="img"
         aria-label="Glucose, a ring of six carbons, splits into two pyruvate molecules of three carbons each, making a net 2 ATP and 2 NADH">
      <text class="anim__label" x="150" y="20" text-anchor="middle" data-a="glucose-label">Glucose · 6 carbons</text>
      ${HEX.map(([x, y], i) => html`<circle class="anim__carbon" cx="${x}" cy="${y}" r="10" data-a="c${i}"/>`)}
      <text class="anim__label anim__hide" x="83" y="122" text-anchor="middle" data-a="pyr1">Pyruvate</text>
      <text class="anim__label anim__hide" x="217" y="122" text-anchor="middle" data-a="pyr2">Pyruvate</text>
      <g class="anim__hide" data-a="yield">
        <rect class="anim__chip anim__chip--atp" x="62" y="138" width="80" height="24" rx="12"/>
        <text class="anim__chip-text" x="102" y="155" text-anchor="middle">net 2 ATP</text>
        <rect class="anim__chip anim__chip--nadh" x="158" y="138" width="80" height="24" rx="12"/>
        <text class="anim__chip-text" x="198" y="155" text-anchor="middle">2 NADH</text>
      </g>
    </svg>`;
}

function playSplit(el, still) {
  const R = runner(still);
  const q = (k) => el.querySelector('[data-a="' + k + '"]');
  HEX.forEach(([x, y], i) => {
    const [tx, ty] = SPLIT_TO[i];
    R.go(q('c' + i), [{ transform: 'translate(0,0)' }, { transform: `translate(${tx - x}px, ${ty - y}px)` }],
      { duration: 900, delay: 700 });
  });
  R.go(q('glucose-label'), [{ opacity: 1 }, { opacity: 0 }], { duration: 300, delay: 600 });
  ['pyr1', 'pyr2'].forEach((k) => R.go(q(k), [{ opacity: 0 }, { opacity: 1 }], { duration: 300, delay: 1700 }));
  R.go(q('yield'), [{ opacity: 0, transform: 'translateY(6px)' }, { opacity: 1, transform: 'none' }],
    { duration: 400, delay: 2200 });
  return R.cancel;
}

/* --------------------------------------------------------------------------
   CYCLE — the Krebs cycle, one turn, with what comes off it tallied
-------------------------------------------------------------------------- */

/* Labels match their tallies exactly: one turn makes 3 NADH, 1 FADH2, 1 ATP
   and releases 2 CO2. Two-word labels stack on two lines so they clear the ring. */
const CYCLE_OUT = [
  { at: 0.22, lines: ['CO2', 'NADH'],  x: 214, y: 50,  anchor: 'start', tally: { co2: 1, nadh: 1 } },
  { at: 0.45, lines: ['CO2', 'NADH'],  x: 214, y: 140, anchor: 'start', tally: { co2: 1, nadh: 1 } },
  { at: 0.70, lines: ['ATP'],          x: 86,  y: 148, anchor: 'end',   tally: { atp: 1 } },
  { at: 0.92, lines: ['FADH2', 'NADH'], x: 86, y: 50,  anchor: 'end',   tally: { fadh2: 1, nadh: 1 } },
];

function cycleMarkup() {
  return html`
    <svg class="anim anim--cycle" viewBox="0 0 300 230" role="img"
         aria-label="One turn of the Krebs cycle. Acetyl-CoA enters at the top. Each turn releases 2 CO2 and makes 3 NADH, 1 FADH2 and 1 ATP">
      <text class="anim__label" x="150" y="16" text-anchor="middle">Acetyl-CoA enters</text>
      <circle class="anim__track" cx="150" cy="100" r="54"/>
      <g data-a="spinner" style="transform-origin: 150px 100px">
        <circle class="anim__runner" cx="150" cy="46" r="9"/>
      </g>
      ${CYCLE_OUT.map((o, i) => html`
        <text class="anim__out anim__hide" x="${o.x}" y="${o.y}" text-anchor="${o.anchor}" data-a="out${i}">
          ${o.lines.map((l, k) => html`<tspan x="${o.x}" dy="${k ? 17 : 0}">${l}</tspan>`)}
        </text>`)}
      <g class="anim__tally" transform="translate(0 186)">
        ${[['nadh', 'NADH', 20], ['fadh2', 'FADH2', 92], ['atp', 'ATP', 164], ['co2', 'CO2', 226]].map(([k, label, x]) => html`
          <text class="anim__tally-n" x="${x + 26}" y="20" text-anchor="middle" data-a="n-${k}">0</text>
          <text class="anim__label" x="${x + 26}" y="38" text-anchor="middle">${label}</text>`)}
      </g>
    </svg>`;
}

function playCycle(el, still) {
  const R = runner(still);
  const q = (k) => el.querySelector('[data-a="' + k + '"]');
  const DUR = 5200;
  const totals = { nadh: 0, fadh2: 0, atp: 0, co2: 0 };
  Object.keys(totals).forEach((k) => { const n = q('n-' + k); if (n) n.textContent = '0'; });
  R.go(q('spinner'), [{ transform: 'rotate(0deg)' }, { transform: 'rotate(360deg)' }],
    { duration: DUR, easing: 'linear', delay: 300 });
  CYCLE_OUT.forEach((o, i) => {
    R.at(300 + DUR * o.at, () => {
      R.go(q('out' + i), [{ opacity: 0, transform: 'scale(0.9)' }, { opacity: 1, transform: 'none' }], { duration: 260 });
      Object.entries(o.tally).forEach(([k, v]) => {
        totals[k] += v;
        const n = q('n-' + k);
        if (n) n.textContent = String(totals[k]);
      });
    });
  });
  return R.cancel;
}

/* --------------------------------------------------------------------------
   CURVE — the forgetting curve, and how each review flattens it
-------------------------------------------------------------------------- */

/* Three decays. Each starts back at the top (a review) and falls more slowly. */
const CURVES = [
  'M40 30 C 60 100, 80 120, 110 128',
  'M110 30 C 140 70, 170 90, 200 98',
  'M200 30 C 230 48, 260 58, 290 62',
];

function curveMarkup() {
  return html`
    <svg class="anim anim--curve" viewBox="0 0 300 180" role="img"
         aria-label="A forgetting curve. Memory drops steeply after learning. After a review on day 1 it drops more slowly, and after a review on day 3 more slowly still">
      <path class="anim__axis" d="M40 20 V150 H292"/>
      <text class="anim__label" x="34" y="36" text-anchor="end">100%</text>
      <text class="anim__label" x="166" y="172" text-anchor="middle">Days since you learned it</text>
      ${CURVES.map((d, i) => html`<path class="anim__curve" d="${d}" pathLength="100" data-a="curve${i}"/>`)}
      ${[110, 200].map((x, i) => html`
        <g class="anim__hide" data-a="rev${i}">
          <path class="anim__review" d="M${x} 150 V30"/>
          <text class="anim__out" x="${x}" y="22" text-anchor="middle">review</text>
        </g>`)}
    </svg>`;
}

function playCurve(el, still) {
  const R = runner(still);
  const q = (k) => el.querySelector('[data-a="' + k + '"]');
  CURVES.forEach((_, i) => {
    const p = q('curve' + i);
    if (p) { p.style.strokeDasharray = '100'; p.style.strokeDashoffset = '100'; }
    R.go(p, [{ strokeDashoffset: 100 }, { strokeDashoffset: 0 }], { duration: 1100, delay: 300 + i * 1600 });
    if (i > 0) R.go(q('rev' + (i - 1)), [{ opacity: 0 }, { opacity: 1 }], { duration: 300, delay: 300 + i * 1600 - 300 });
  });
  return R.cancel;
}

/* --------------------------------------------------------------------------
   STORES — sensory, short-term, long-term, and what survives each step
-------------------------------------------------------------------------- */

const ITEMS = [0, 1, 2, 3, 4, 5];

function storesMarkup() {
  return html`
    <svg class="anim anim--stores" viewBox="0 0 300 150" role="img"
         aria-label="Six things enter sensory memory. Two get attention and move to short-term memory. One is rehearsed and moves to long-term memory">
      ${[['Sensory', 10], ['Short-term', 110], ['Long-term', 210]].map(([label, x]) => html`
        <rect class="anim__box" x="${x}" y="30" width="80" height="80" rx="12"/>
        <text class="anim__label" x="${x + 40}" y="20" text-anchor="middle">${label}</text>`)}
      <text class="anim__out anim__hide" x="100" y="132" text-anchor="middle" data-a="attn">attention</text>
      <text class="anim__out anim__hide" x="200" y="132" text-anchor="middle" data-a="reh">rehearsal</text>
      ${ITEMS.map((i) => html`
        <circle class="anim__item" cx="${30 + (i % 3) * 20}" cy="${55 + Math.floor(i / 3) * 30}" r="7" data-a="i${i}"/>`)}
    </svg>`;
}

function playStores(el, still) {
  const R = runner(still);
  const q = (k) => el.querySelector('[data-a="' + k + '"]');
  ITEMS.forEach((i) => R.go(q('i' + i), [{ opacity: 0 }, { opacity: 1 }], { duration: 250, delay: 200 + i * 120 }));
  /* Four fade: no attention. */
  [1, 2, 3, 5].forEach((i) => R.go(q('i' + i), [{ opacity: 1 }, { opacity: 0.12 }], { duration: 500, delay: 1500 }));
  R.go(q('attn'), [{ opacity: 0 }, { opacity: 1 }], { duration: 300, delay: 1700 });
  /* Two move to short-term. */
  R.go(q('i0'), [{ transform: 'none' }, { transform: 'translate(110px, 10px)' }], { duration: 700, delay: 1900 });
  R.go(q('i4'), [{ transform: 'none' }, { transform: 'translate(110px, -10px)' }], { duration: 700, delay: 1900 });
  /* One fades, one is rehearsed into long-term. */
  R.go(q('i4'), [{ opacity: 1 }, { opacity: 0.12 }], { duration: 500, delay: 3000 });
  R.go(q('reh'), [{ opacity: 0 }, { opacity: 1 }], { duration: 300, delay: 3200 });
  R.go(q('i0'), [{ transform: 'translate(110px, 10px)' }, { transform: 'translate(210px, 10px)' }],
    { duration: 700, delay: 3400 });
  return R.cancel;
}

/* --------------------------------------------------------------------------
   REGISTRY
-------------------------------------------------------------------------- */

const ANIMS = {
  split:  { markup: splitMarkup,  play: playSplit },
  cycle:  { markup: cycleMarkup,  play: playCycle },
  curve:  { markup: curveMarkup,  play: playCurve },
  stores: { markup: storesMarkup, play: playStores },
};

export function markup(id) {
  return ANIMS[id] ? ANIMS[id].markup() : raw('');
}

/** `still: true` draws the finished diagram with no motion: used for a card the
    student has already scrolled past, so a re-render does not replay it. */
export function play(el, id, { still = false } = {}) {
  return ANIMS[id] && el ? ANIMS[id].play(el, still) : () => {};
}
