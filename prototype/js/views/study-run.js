/* ============================================================================
   HabitCrafts — views/study-run.js
   ONE LESSON, ONE TREE.  #/study/run/:id                    added 2026-12-17

   A preview of plan 2026-12-16 (lessons and the learning tree), on this
   account's own sheets. A lesson is a short cut of one sheet (store.
   learnLesson). It runs the round 3 tries: the new card, pick the meaning,
   hear and pick, build with tiles, fill the key and say it, with the rule
   one tap away and a misses round at the end.

   THE RULES IT SHOWS
     · a first-run answer, right with no help, earns a Learning tick, once per
       format per day (D3)
     · a repeat of a done lesson earns nothing
     · opening the rule or the sheet voids that try's tick
     · a misses-round answer right with no help earns the day's tick
     · no lesson answer is a surprise check: checks live in daily practice

   THE TREE BESIDE IT (D12). At 840px and up the live tree sits beside the
   session (840 is this prototype's 3-pane breakpoint; the plan allows 900 to
   1100, and this contract allows only its own breakpoints). On a phone the
   Tree button opens the same panel as a sheet.

   STATIC. The session is module state. Leaving the lesson drops it, and the
   store never changes: the tree, the lesson list and home stay as they were.
   ========================================================================= */

import * as store from '../store.js';
import * as router from '../router.js';
import { html, icon, on, cls, plural } from '../ui.js';
import { pointBody } from './study-grammar.js';

export const meta = {
  title: 'Lesson',
  nav: null,
  level: 1,
  chrome: false,
};

const STAGE_LABEL = { seed: 'Not met', leaves: 'Learning', bud: 'Left Learning', petals: 'In checks', blossom: 'Mastered' };
const TRY_LABEL = {
  new: 'New', pick: 'Pick the meaning', hear: 'Hear and pick', build: 'Build with tiles', key: 'Fill the key', say: 'Say it',
};

let run = null;

function cloneGrowth(g) { return { stage: g.stage, t: Object.assign({}, g.t), checks: g.checks, goal: g.goal }; }

function ensure(id) {
  if (run && run.id === id) return run;
  const lesson = store.learnLesson(id);
  if (!lesson) return null;
  const grow = new Map(lesson.items.map((it) => [it.key, cloneGrowth(store.itemGrowth(it))]));
  run = {
    id, lesson, tries: store.lessonTries(id), at: 0, end: false,
    repeat: lesson.done, answer: null, help: false, built: [], shown: false,
    misses: [], inMisses: false, grow, today: new Set(), gains: [], flash: null, treeOpen: false,
  };
  return run;
}

function speak(text) {
  try {
    const u = new SpeechSynthesisUtterance(text);
    u.lang = 'ja-JP';
    u.rate = 0.8;
    window.speechSynthesis.cancel();
    window.speechSynthesis.speak(u);
  } catch (e) { /* no speech here: the text stays one tap away */ }
}

function itemOf(r, key) { return r.lesson.items.find((it) => it.key === key); }
function sayText(tr, it) { return tr.sentence || it.jp; }

/* --------------------------------------------------------------------------
   GRADING. Pure over the session: it returns the verdict and edits only the
   session's own copy of each item's growth.
-------------------------------------------------------------------------- */

function rightText(tr, it) {
  if (tr.kind === 'build') return tr.answer;
  if (tr.kind === 'say') return tr.sentence;
  if (tr.pictures) return it.jp + ', ' + it.en;
  return String(tr.options[tr.correct]);
}

function full(g) { return store.FORMATS.every((f) => (g.t[f] || 0) >= store.TICKS_NEEDED[f]); }

function grade(r, tr, right) {
  const it = itemOf(r, tr.key);
  const g = r.grow.get(tr.key);
  /* note: a card under the verdict. gold = help was used, blue = right but
     no tick for a rule reason. Both follow the Right board's variants. */
  if (!right) {
    return { tone: 'bad', body: 'No tick. ' + (r.inMisses ? 'Daily practice brings it back.' : 'It comes back in the misses round.'), miss: !r.inMisses };
  }
  if (r.repeat) return { tone: 'neutral', note: 'blue', lead: 'A repeat:', body: 'This lesson is done, so a repeat grows nothing. Daily practice grows it now.' };
  if (r.help) return { tone: 'neutral', note: 'gold', lead: 'After help:', body: 'Nice recall. Help earns no tick, so try it without help next time.' };
  const f = tr.fmt;
  if (g.stage === 'seed') g.stage = 'leaves';
  if ((g.t[f] || 0) >= store.TICKS_NEEDED[f]) return { tone: 'neutral', note: 'blue', lead: 'Leaf full:', body: 'The ' + f + ' leaf is already full.' };
  if (r.today.has(tr.key + '|' + f)) return { tone: 'neutral', note: 'blue', lead: 'Already today:', body: f + ' got its tick today. One tick per leaf per day.' };
  g.t[f] = (g.t[f] || 0) + 1;
  r.today.add(tr.key + '|' + f);
  let gain = it.jp + ' +1 ' + f + ' tick';
  const left = g.stage === 'leaves' && full(g);
  if (left) { g.stage = 'bud'; gain += ', every leaf full: left Learning'; }
  return {
    tone: 'good', gain, left,
    tick: { f, n: Math.min(g.t[f], store.TICKS_NEEDED[f]), m: store.TICKS_NEEDED[f] },
    body: r.inMisses ? 'Right with no help, in the misses round.' : '',
  };
}

function plant(r, tr) {
  const it = itemOf(r, tr.key);
  const g = r.grow.get(tr.key);
  if (r.repeat || g.stage !== 'seed') return null;
  g.stage = 'leaves';
  return it.jp + ' planted: Not met to Learning';
}

function advance(r) {
  r.answer = null; r.help = false; r.built = []; r.shown = false;
  if (r.at + 1 < r.tries.length) { r.at += 1; return; }
  if (r.misses.length && !r.inMisses) { r.tries = r.misses; r.misses = []; r.inMisses = true; r.at = 0; return; }
  r.end = true;
}

/* --------------------------------------------------------------------------
   THE TREE: one small tree per item, drawn from its growth.
     seed      a seed in the ground (Not met)
     sapling   a thin trunk and four leaves, one per format (Learning)
     young     a full crown in a gold ring (Left Learning)
     fruit     the crown with three fruit, one per surprise check (In checks)
     full      a wide crown, roots and all three fruit ripe (Mastered)
   The stage keys in the store stay seed, leaves, bud, petals, blossom.
-------------------------------------------------------------------------- */

const CROWN = [[16, 25, 8], [32, 25, 8], [24, 15, 10], [24, 25, 9]];
const CROWN_FULL = [[12, 24, 9], [36, 24, 9], [24, 13, 12], [24, 25, 11], [16, 16, 8], [32, 16, 8]];
const FRUIT = [[17, 26], [31, 26], [24, 14]];
const SAPLING_LEAVES = [['Pick', 16, 30], ['Hear', 32, 30], ['Write', 17, 18], ['Say', 31, 18]];

export function plantSvg(g) {
  const st = g.stage;
  const leaf = (f) => {
    const n = g.t[f] || 0;
    return n >= store.TICKS_NEEDED[f] ? 'lt-tleaf is-full' : n > 0 ? 'lt-tleaf is-part' : 'lt-tleaf';
  };
  const ripe = st === 'blossom' ? 3 : st === 'petals' ? Math.min(g.checks || 0, 3) : 0;
  const crown = (cs) => cs.map(([x, y, r]) => html`<circle class="lt-crown" cx="${x}" cy="${y}" r="${r}"></circle>`);
  return html`
    <svg class="lt-plant" viewBox="0 0 48 48" aria-hidden="true">
      ${st === 'seed' ? html`<ellipse class="lt-seed" cx="24" cy="38" rx="5" ry="3.5"></ellipse>
        <path class="lt-sprout" d="M24 34 C24 30 27 28 29 28"></path>` : ''}
      ${st === 'leaves' ? html`<path class="lt-trunk" d="M22.5 44 L23.25 14 H24.75 L25.5 44 Z"></path>
        <path class="lt-twig" d="M24 32 L19 29 M24 32 L29 29 M24 21 L20 18.5 M24 21 L28 18.5"></path>
        ${SAPLING_LEAVES.map(([f, x, y]) => html`<ellipse class="${leaf(f)}" cx="${x}" cy="${y}" rx="6" ry="5"></ellipse>`)}` : ''}
      ${st === 'blossom' ? html`<path class="lt-twig" d="M22 43 C19 43.5 16 44 13 44.5 M26 43 C29 43.5 32 44 35 44.5"></path>
        <path class="lt-trunk" d="M21.75 44 L22.9 24 H25.1 L26.25 44 Z"></path>${crown(CROWN_FULL)}` : ''}
      ${st === 'bud' || st === 'petals' ? html`<path class="lt-trunk" d="M22.4 44 L23.2 22 H24.8 L25.6 44 Z"></path>${crown(CROWN)}` : ''}
      ${st === 'bud' ? html`<circle class="lt-ring" cx="24" cy="21" r="15.5"></circle>` : ''}
      ${st === 'petals' || st === 'blossom' ? FRUIT.map(([x, y], i) => html`<circle class="${cls('lt-fruit', i < ripe && 'is-on')}" cx="${x}" cy="${y}" r="3.2"></circle>`) : ''}
      <path class="lt-ground" d="M8 44.5 H40"></path>
    </svg>`;
}

/** The stage's own tree, for a legend: a full sapling, a first fruit. */
export function stageIcon(stage) {
  const t = stage === 'leaves' ? { Pick: 1, Hear: 3, Write: 1, Say: 0 } : Object.assign({}, store.TICKS_NEEDED);
  return plantSvg({ stage, t, checks: stage === 'petals' ? 1 : 0 });
}

export function stageChip(stage) {
  return html`<span class="${cls('lt-chip', 'lt-chip--' + stage)}">${STAGE_LABEL[stage]}</span>`;
}

function leafRow(g) {
  return html`<ul class="lt-leaves" aria-label="Leaves">
    ${store.FORMATS.map((f) => {
      const n = Math.min(g.t[f] || 0, store.TICKS_NEEDED[f]);
      const m = store.TICKS_NEEDED[f];
      return html`<li class="${cls('lt-leafpill', n >= m && 'is-full', n > 0 && n < m && 'is-part')}">${f} <span aria-label="${n} of ${m}">${'●'.repeat(n)}${'○'.repeat(m - n)}</span></li>`;
    })}
  </ul>`;
}

/* Dots as the Target Design draws them: filled for a tick, an open ring for
   none, and a halo on the tick this answer just earned. */
function dotRow(n, m, fresh = -1) {
  return Array.from({ length: m }, (_, i) => html`<i class="${cls('lt-dot', i < n && 'is-on', i === fresh && 'is-new')}"></i>`);
}

function skillStrip(g) {
  const label = store.FORMATS.map((f) => f + ' ' + Math.min(g.t[f] || 0, store.TICKS_NEEDED[f]) + ' of ' + store.TICKS_NEEDED[f]).join(', ');
  return html`<div class="lt-skills" role="img" aria-label="Progress toward Learning: ${label}">
    ${store.FORMATS.map((f) => html`<span class="lt-skill">${f}<span class="lt-dots">${dotRow(Math.min(g.t[f] || 0, store.TICKS_NEEDED[f]), store.TICKS_NEEDED[f])}</span></span>`)}
  </div>`;
}

function tickCount(r) {
  const growths = r.lesson.items.map((it) => r.grow.get(it.key));
  const ticks = growths.reduce((a, g) => a + store.FORMATS.reduce((b, f) => b + Math.min(g.t[f] || 0, store.TICKS_NEEDED[f]), 0), 0);
  const need = growths.length * store.FORMATS.reduce((a, f) => a + store.TICKS_NEEDED[f], 0);
  return { growths, ticks, need };
}

function treePanel(r) {
  const tr = r.end ? null : r.tries[r.at];
  const { growths, ticks, need } = tickCount(r);
  const fill = Math.round(100 * store.tickFill(growths));
  /* While a try waits for an answer, the panel hides every item's kana and
     meaning, and the log too: they would hand over the answer. */
  const masked = !!(tr && tr.kind !== 'new' && !r.answer);
  return html`
    <aside class="${cls('lt-run__tree', r.treeOpen && 'is-open')}" aria-labelledby="tree-h">
      <div class="lt-tree__head">
        <h2 id="tree-h" class="t-h3">Your tree, live</h2>
        <button class="btn btn--ghost btn--sm lt-tree__close" type="button" data-tree-close>Back to the lesson</button>
      </div>
      <div class="lt-branch">
        <p class="t-label t-muted">${store.learnSheet(r.lesson.sheetId).title}</p>
        <p class="lt-pillrow"><span class="lt-pill" style="--fill: ${fill}%">${r.lesson.label}</span>
          <span class="t-body-sm">${ticks} of ${need} ticks</span></p>
      </div>
      <ul class="lt-items">
        ${r.lesson.items.map((it) => {
          const g = r.grow.get(it.key);
          const now = tr && tr.key === it.key && !r.answer;
          return html`
            <li class="${cls('lt-item', now && 'is-now', r.flash === it.key && !now && 'is-flash')}">
              <div class="lt-item__top">
                ${plantSvg(g)}
                <div class="lt-item__text">
                  ${masked ? html`<span class="lt-item__jp lt-item__jp--hid" aria-label="Hidden until you answer">・・・</span>
                  <span class="t-body-sm t-muted">Shows after you answer</span>` : html`<span class="lt-item__jp" lang="ja">${it.jp}</span>
                  <span class="t-body-sm t-muted">${it.en}</span>`}
                  ${stageChip(g.stage)}
                </div>
              </div>
              ${leafRow(g)}
              ${now ? html`<p class="lt-item__now t-body-sm">Now: ${tr.kind === 'new' ? 'planting' : tr.fmt + ' leaf'}</p>` : ''}
            </li>`;
        })}
      </ul>
      <section class="lt-log" aria-labelledby="log-h">
        <h3 id="log-h" class="t-label">What grew, newest first</h3>
        ${masked && r.gains.length ? html`<p class="t-body-sm t-muted">The log shows after you answer.</p>`
          : r.gains.length ? html`<ul class="lt-log__list">${r.gains.slice().reverse().slice(0, 10).map((g) => html`<li class="t-body-sm" lang="ja">${g}</li>`)}</ul>`
          : html`<p class="t-body-sm t-muted">Nothing yet. ${r.repeat ? 'A repeat grows nothing.' : 'A new card plants a seed. A right answer fills a leaf.'}</p>`}
      </section>
    </aside>`;
}

/* --------------------------------------------------------------------------
   ONE TRY
-------------------------------------------------------------------------- */

const CHECK_SVG = html`<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"><path d="M5 12l5 5L20 7"></path></svg>`;
const MISS_SVG = html`<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round"><path d="M7 12h10"></path></svg>`;

function helpBlock(r, tr, it) {
  if (tr.kind === 'new' || r.answer) return '';
  const label = it.kind === 'pattern' ? 'Open the rule' : 'Look at the sheet · ' + r.lesson.label;
  if (!r.help) return html`<div class="lt-links"><button class="lt-link" type="button" data-help>${label}</button></div>`;
  return html`
    <div class="lt-callout is-gold" role="note">
      <p class="lt-callout__lead">${it.kind === 'pattern' ? 'The rule' : 'From your sheet'}</p>
      ${it.kind === 'pattern' ? pointBody(it.point) : html`
        ${it.image ? html`<img class="lt-pic lt-pic--sm" src="${it.image}" alt="">` : ''}
        <p class="t-body"><span lang="ja">${it.jp}</span> = ${it.en}</p>`}
      <p class="t-body-sm">Help is open, so this try earns no tick.</p>
    </div>`;
}

function options(r, tr) {
  const a = r.answer;
  return html`
    <div class="${cls('lt-opts', tr.pictures && 'lt-pics')}" role="group" aria-label="Choose one">
      ${tr.options.map((o, k) => {
        const state = cls('opt', 'lt-opt', a && k === tr.correct && 'is-right', a && k === a.picked && k !== tr.correct && 'is-wrong');
        if (tr.pictures) {
          return html`<button class="${state} lt-picopt" type="button" data-opt="${k}" ${a ? 'disabled' : ''} aria-label="Picture ${k + 1}${a ? ': ' + o.jp + ', ' + o.en : ''}">
            <img class="lt-pic" src="${o.image}" alt="">
            ${a ? html`<span class="t-body-sm" lang="ja">${o.jp} · ${o.en}</span>` : ''}</button>`;
        }
        return html`<button class="${state}" type="button" data-opt="${k}" ${a ? 'disabled' : ''} ${tr.kind === 'key' ? 'lang="ja"' : ''}>${o}</button>`;
      })}
    </div>`;
}

function tiles(r, tr) {
  const used = new Set(r.built);
  return html`
    <div class="lt-built" aria-label="Your answer" lang="ja">
      ${r.built.length ? r.built.map((i, k) => html`<button class="lt-tile is-placed" type="button" data-unplace="${k}" ${r.answer ? 'disabled' : ''}>${tr.tiles[i]}</button>`)
        : html`<span class="t-body-sm t-muted">Tap the tiles in order.</span>`}
    </div>
    <div class="lt-tiles" role="group" aria-label="Tiles" lang="ja">
      ${tr.tiles.map((t, i) => html`<button class="${cls('lt-tile', used.has(i) && 'is-used')}" type="button" data-place="${i}" ${used.has(i) || r.answer ? 'disabled' : ''}>${t}</button>`)}
    </div>
    ${r.answer ? '' : html`<div class="lt-row">
      <button class="btn btn--secondary" type="button" data-clear ${r.built.length ? '' : 'disabled'}>Clear</button>
      <button class="btn btn--primary" type="button" data-check ${r.built.length ? '' : 'disabled'}>Check</button></div>`}`;
}

/* The grammar cue names the rule by its meaning only. Its Japanese form can
   match a choice on a fill-the-key try, so the pill leaves it out. */
function grammarPill(it) {
  return it.kind === 'pattern' ? html`<span class="lt-gpill">Grammar · ${it.en}</span>` : '';
}

function tryBody(r, tr, it) {
  if (tr.kind === 'new') {
    const src = it.image ? store.learnSheet(it.sheetId).source : '';
    return html`
      ${it.image ? html`<img class="lt-pic lt-pic--new" src="${it.image}" alt="">` : ''}
      <p class="lt-cue">${it.kind === 'pattern' ? 'A new pattern. Read it, then hear it.' : 'A new word. Hear it, then say it to yourself.'}</p>
      <p class="lt-new__en">${it.en}</p>
      <p class="${cls('lt-new__jp', !it.image && it.kind !== 'pattern' && 'is-big')}" lang="ja">${it.jp}</p>
      ${it.kind === 'pattern' ? html`<div class="lt-panel">${pointBody(it.point)}</div>` : ''}
      <div class="lt-row">
        <button class="btn btn--secondary" type="button" data-say="${it.kind === 'pattern' ? it.point.examples[0].jp : it.jp}">${icon('play', 'icon--sm')} Hear it</button>
        <button class="btn btn--primary" type="button" data-gotit>Got it</button>
      </div>
      ${src ? html`<p class="t-body-sm t-muted">Picture from your sheet · ${src}</p>` : ''}`;
  }
  if (tr.kind === 'pick') {
    return html`
      <h2 class="lt-title">What does this mean?</h2>
      <p class="lt-prompt" lang="ja">${tr.sentence || it.jp}</p>
      ${options(r, tr)}${helpBlock(r, tr, it)}`;
  }
  if (tr.kind === 'hear') {
    return html`
      <h2 class="lt-title">${tr.pictures ? 'Tap the picture you hear.' : 'Tap what you hear.'}</h2>
      <div class="lt-row lt-row--start">
        <button class="lt-play" type="button" data-say="${sayText(tr, it)}" aria-label="Play again">${icon('play')}</button>
        ${r.shown ? html`<span class="lt-heard" lang="ja">${sayText(tr, it)}</span>` : html`<button class="lt-link" type="button" data-showtext>No sound? Show the words</button>`}</div>
      ${options(r, tr)}${helpBlock(r, tr, it)}`;
  }
  if (tr.kind === 'build') {
    return html`
      <h2 class="lt-title">${it.kind === 'pattern' ? 'Build the sentence.' : 'Build the word.'}</h2>
      ${grammarPill(it)}
      <p class="lt-prompt lt-prompt--en">${tr.en || it.en}</p>
      ${tiles(r, tr)}${helpBlock(r, tr, it)}`;
  }
  if (tr.kind === 'key') {
    return html`
      <p class="lt-cue">Fill in the missing part</p>
      ${grammarPill(it)}
      <p class="lt-prompt" lang="ja">${tr.before} <span class="lt-gap" aria-label="blank">&#8203;</span></p>
      <p class="t-body-sm t-muted">${tr.en}</p>
      ${options(r, tr)}${helpBlock(r, tr, it)}`;
  }
  /* say: the app scores the recording. Here the learner grades it. */
  return html`
    <h2 class="lt-title">Say it in Japanese.</h2>
    ${grammarPill(it)}
    <p class="lt-prompt lt-prompt--en">${tr.en}</p>
    ${r.shown ? html`
      <section class="lt-panel" role="status">
        <p class="lt-eyebrow">Answer</p>
        <p class="lt-answer" lang="ja">${tr.sentence}</p>
        <button class="lt-link" type="button" data-say="${tr.sentence}">Play the answer</button>
      </section>
      ${r.answer ? '' : html`<div class="lt-row" role="group" aria-label="Did you say it right without help?">
        <button class="btn btn--secondary" type="button" data-grade="not">Not yet</button>
        <button class="btn btn--primary" type="button" data-grade="got">Got it</button></div>`}` : html`
      <div class="lt-row">
        <button class="btn lt-btn--clay" type="button" data-showsay>${icon('play', 'icon--sm')} I said it. Show the answer</button></div>
      <p class="t-body-sm t-muted">In the app, Azure scores your recording. Here, say it out loud first.</p>`}
    ${helpBlock(r, tr, it)}`;
}

function verdict(r, tr, it) {
  const a = r.answer;
  if (!a) return '';
  const v = a.v;
  const right = v.tone !== 'bad';
  return html`
    <section class="${cls('lt-verdict', 'is-' + v.tone)}" aria-live="polite">
      <div class="lt-verdict__mark" aria-hidden="true">${right ? CHECK_SVG : MISS_SVG}</div>
      <p class="lt-verdict__title">${right ? html`<span lang="ja">正解!</span> Nice.` : 'Not this time.'}</p>
      ${v.tick ? html`<p class="lt-verdict__tick">+1 toward Learning · ${v.tick.f}
        <span class="lt-dots lt-dots--lg" role="img" aria-label="${v.tick.f}: ${v.tick.n} of ${v.tick.m}">${dotRow(v.tick.n, v.tick.m, v.tick.n - 1)}</span></p>` : ''}
      ${v.left ? html`<p class="lt-verdict__up">Every leaf is full. <span lang="ja">${it.jp}</span> leaves Learning.</p>` : ''}
      <p class="lt-verdict__line" lang="ja">${right ? '' : 'The answer: '}${rightText(tr, it)}</p>
      ${v.body && !v.note ? html`<p class="t-body-sm">${v.body}</p>` : ''}
      <button class="btn btn--primary btn--block" type="button" data-next>Next</button>
    </section>
    ${v.note ? html`<div class="${cls('lt-callout', 'is-' + v.note)}"><strong>${v.lead}</strong> ${v.body}</div>` : ''}`;
}

function gainKind(g) {
  if (g.includes('left Learning')) return 'up';
  if (g.includes('planted')) return 'plant';
  return 'tick';
}

function endCard(r) {
  const { ticks, need } = tickCount(r);
  const pct = need ? Math.round(100 * ticks / need) : 0;
  return html`
    <div class="pcard__inner lt-end">
      <p class="lt-eyebrow lt-eyebrow--sage">${r.repeat ? 'Repeat done' : 'Lesson done · first run'}</p>
      <h1 class="lt-end__title">${r.lesson.label}: ${ticks} of ${need} ticks</h1>
      <div class="lt-meter" role="progressbar" aria-label="Ticks in this lesson" aria-valuemin="0" aria-valuemax="${need}" aria-valuenow="${ticks}"><span style="inline-size: ${pct}%"></span></div>
      <p class="t-body">${need - ticks} to go before every leaf in this lesson is full.</p>
      <ul class="lt-endlist">
        ${r.gains.length ? [
          ['plant', 'planted, Not met to Learning', 'item'],
          ['tick', 'toward Learning', 'tick'],
          ['up', 'left Learning, every leaf full', 'item'],
        ].map(([k, what, unit]) => {
          const n = r.gains.filter((g) => gainKind(g) === k || (k === 'tick' && gainKind(g) === 'up')).length;
          return n ? html`<li><span class="${cls('lt-endlist__dot', 'is-' + k)}" aria-hidden="true"></span>${k === 'tick' ? '+' + plural(n, unit) : plural(n, unit)} ${what}</li>` : '';
        }) : html`<li><span class="lt-endlist__dot is-none" aria-hidden="true"></span>Nothing grew this time.</li>`}
      </ul>
      ${r.gains.length ? html`<details class="lt-endmore"><summary>What grew, item by item</summary>
        <ul class="lt-log__list">${r.gains.map((g) => html`<li class="t-body-sm" lang="ja">${g}</li>`)}</ul></details>` : ''}
      <div class="lt-callout is-gold"><strong>${r.repeat ? 'A repeat.' : 'Next.'}</strong> ${r.repeat
        ? 'A repeat changes no tick and no check. Daily practice is where the tree grows next.'
        : 'Most leaves need 3 ticks on 3 days, so daily practice fills them from tomorrow. Surprise checks happen only in practice.'}</div>
      <p class="t-body-sm t-muted">This preview is static. Leaving the lesson drops these gains. In the app, the first run's end is recorded.</p>
      <a class="btn btn--primary btn--block" href="#/study">Back to Today</a>
      <a class="lt-link lt-link--center" href="#/study/tree">Your tree</a>
    </div>`;
}

export function render(params = {}) {
  const r = ensure(params.id);
  if (!r) {
    return String(html`<div class="page"><div class="empty-state">
      <p class="empty-state__title">That lesson is not here</p>
      <p class="empty-state__body t-body">Lessons come from your sheets. This account has none loaded.</p>
      <a class="btn btn--primary" href="#/study/tree">Your tree</a></div></div>`);
  }
  const tr = r.end ? null : r.tries[r.at];
  const it = tr ? itemOf(r, tr.key) : null;
  const total = r.tries.length;
  const pct = r.end ? 100 : Math.round(100 * r.at / total);
  const mode = r.repeat ? 'Repeat' : r.inMisses && !r.end ? 'Misses round' : 'First run';
  return String(html`
    <div class="player lt-run" data-run>
      <header class="lt-top">
        <a class="lt-top__back" href="#/study" aria-label="Close the lesson">${icon('chev-left')}</a>
        <p class="lt-top__label">${r.lesson.label} · ${r.end ? 'Done' : (r.at + 1) + ' of ' + total}${mode === 'First run' ? '' : ' · ' + mode}</p>
        <div class="lt-meter lt-meter--top" role="progressbar" aria-label="Lesson progress" aria-valuemin="0" aria-valuemax="${total}" aria-valuenow="${r.end ? total : r.at}">
          <span style="inline-size: ${pct}%"></span></div>
        <button class="btn btn--secondary btn--sm lt-tree__open" type="button" data-tree-open>${icon('leaf', 'icon--sm')} Tree</button>
      </header>
      <div class="lt-run__body">
        <section class="lt-run__session pcard">
          ${r.end ? endCard(r) : html`
            <div class="pcard__inner lt-card">
              <div class="nj-cardhead">
                <p class="lt-kicker">${TRY_LABEL[tr.kind]} · ${it.kind === 'pattern' ? 'Pattern' : 'Word'}${tr.fmt ? '' : ' · plants a seed'}</p>
                ${discussToggle(it, r.lesson)}
              </div>
              ${skillStrip(r.grow.get(tr.key))}
              ${tryBody(r, tr, it)}
              ${verdict(r, tr, it)}
            </div>`}
        </section>
        ${treePanel(r)}
      </div>
    </div>`);
}


/* Discuss with Mari on a lesson card (canvas board NJMap, task 9): the same
   toggle practice cards have. It writes a mark to the store; the run itself
   stays module state, so the re-render that follows keeps the card. */
function discussToggle(it, lesson) {
  const marked = store.isDiscussed(it.key);
  return html`<button type="button" class="${cls('nj-discuss', 'nj-cardhead__end', marked && 'is-on')}" aria-pressed="${marked ? 'true' : 'false'}"
    aria-label="${marked ? 'Unmark ' : 'Mark for Discuss with Mari: '}${it.jp}" data-discuss-run="${it.key}"
    data-from="lesson ${lesson.label.replace(/^(Lesson|Grammar) /, '')}">${marked ? icon('tick', 'icon--sm') : ''}${marked ? 'Marked' : 'Discuss'}</button>`;
}

function answer(r, right, extra) {
  const tr = r.tries[r.at];
  const v = grade(r, tr, right);
  r.answer = Object.assign({ v }, extra);
  r.flash = tr.key;
  if (v.gain) r.gains.push(v.gain);
  if (v.miss) r.misses.push(tr);
}

export function mount(root) {
  const leave = () => { if (!location.hash.startsWith('#/study/run/')) run = null; };
  window.addEventListener('hashchange', leave);
  if (!root.__hcRunBound) {
    root.__hcRunBound = true;
    const live = () => (run && !run.end ? run : null);
    on(root, 'click', '[data-say]', (e, el) => speak(el.getAttribute('data-say')));
    on(root, 'click', '[data-discuss-run]', (e, el) => store.toggleDiscuss(el.getAttribute('data-discuss-run'), el.getAttribute('data-from') || ''));
    on(root, 'click', '[data-gotit]', () => {
      const r = live(); if (!r) return;
      const g = plant(r, r.tries[r.at]);
      r.flash = r.tries[r.at].key;
      if (g) r.gains.push(g);
      advance(r);
      router.refresh();
    });
    on(root, 'click', '[data-opt]', (e, el) => {
      const r = live(); if (!r || r.answer) return;
      const k = Number(el.getAttribute('data-opt'));
      answer(r, k === r.tries[r.at].correct, { picked: k });
      router.refresh();
    });
    on(root, 'click', '[data-place]', (e, el) => {
      const r = live(); if (!r || r.answer) return;
      r.built.push(Number(el.getAttribute('data-place')));
      router.refresh();
    });
    on(root, 'click', '[data-unplace]', (e, el) => {
      const r = live(); if (!r || r.answer) return;
      r.built.splice(Number(el.getAttribute('data-unplace')), 1);
      router.refresh();
    });
    on(root, 'click', '[data-clear]', () => { const r = live(); if (!r) return; r.built = []; router.refresh(); });
    on(root, 'click', '[data-check]', () => {
      const r = live(); if (!r || r.answer) return;
      const tr = r.tries[r.at];
      answer(r, r.built.map((i) => tr.tiles[i]).join(tr.joiner) === tr.answer);
      router.refresh();
    });
    on(root, 'click', '[data-showtext]', () => { const r = live(); if (!r) return; r.shown = true; router.refresh(); });
    on(root, 'click', '[data-showsay]', () => {
      const r = live(); if (!r) return;
      r.shown = true;
      speak(r.tries[r.at].sentence);
      router.refresh();
    });
    on(root, 'click', '[data-grade]', (e, el) => {
      const r = live(); if (!r || r.answer) return;
      answer(r, el.getAttribute('data-grade') === 'got');
      router.refresh();
    });
    on(root, 'click', '[data-help]', () => { const r = live(); if (!r || r.answer) return; r.help = true; router.refresh(); });
    on(root, 'click', '[data-next]', () => { const r = live(); if (!r) return; advance(r); router.refresh(); });
    on(root, 'click', '[data-tree-open]', () => { if (!run) return; run.treeOpen = true; router.refresh(); });
    on(root, 'click', '[data-tree-close]', () => { if (!run) return; run.treeOpen = false; router.refresh(); });
  }
  /* An answer brings its verdict into view, as the Right board fills the
     screen. Reduced motion jumps instead of scrolling. */
  if (run && run.answer && run.scrolledAt !== run.at + (run.inMisses ? 'm' : '')) {
    run.scrolledAt = run.at + (run.inMisses ? 'm' : '');
    const v = root.querySelector('.lt-verdict');
    const still = window.matchMedia('(prefers-reduced-motion: reduce)').matches || document.documentElement.dataset.motion === 'reduce';
    if (v) v.scrollIntoView({ block: 'start', behavior: still ? 'auto' : 'smooth' });
  }
  /* A hear try plays once when it appears. */
  if (run && !run.end && !run.answer && run.tries[run.at].kind === 'hear' && run.spokeAt !== run.at + (run.inMisses ? 'm' : '')) {
    run.spokeAt = run.at + (run.inMisses ? 'm' : '');
    const tr = run.tries[run.at];
    speak(sayText(tr, itemOf(run, tr.key)));
  }
  return function destroy() { window.removeEventListener('hashchange', leave); };
}
