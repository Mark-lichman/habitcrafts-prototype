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
  if (!right) {
    return { tone: 'bad', title: 'Not this time.', body: 'The answer: ' + rightText(tr, it) + '. No tick. ' + (r.inMisses ? 'Daily practice brings it back.' : 'It comes back in the misses round.'), miss: !r.inMisses };
  }
  if (r.repeat) return { tone: 'neutral', title: 'Right.', body: 'This lesson is done, so a repeat grows nothing.' };
  if (r.help) return { tone: 'neutral', title: 'Right, with help.', body: 'You opened help, so this try earns no tick.' };
  const f = tr.fmt;
  if (g.stage === 'seed') g.stage = 'leaves';
  if ((g.t[f] || 0) >= store.TICKS_NEEDED[f]) return { tone: 'neutral', title: 'Right.', body: 'The ' + f + ' leaf is already full.' };
  if (r.today.has(tr.key + '|' + f)) return { tone: 'neutral', title: 'Right.', body: f + ' already got its tick today. One tick per leaf per day.' };
  g.t[f] = (g.t[f] || 0) + 1;
  r.today.add(tr.key + '|' + f);
  let gain = it.jp + ' +1 ' + f + ' tick';
  if (g.stage === 'leaves' && full(g)) { g.stage = 'bud'; gain += ', every leaf full: left Learning'; }
  return { tone: 'good', title: 'Right.', body: r.inMisses ? 'Right with no help, in the misses round.' : 'Right with no help.', gain };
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
   THE TREE: one small plant per item, drawn from its growth.
-------------------------------------------------------------------------- */

function plantSvg(g) {
  const st = g.stage;
  const leaf = (f) => {
    const n = g.t[f] || 0;
    return n >= store.TICKS_NEEDED[f] ? 'lt-leaf is-full' : n > 0 ? 'lt-leaf is-part' : 'lt-leaf';
  };
  const grown = st !== 'seed';
  const petals = st === 'blossom' ? 5 : st === 'petals' ? [0, 2, 3, 4][Math.min(g.checks, 3)] : 0;
  return html`
    <svg class="lt-plant" viewBox="0 0 48 48" aria-hidden="true">
      ${grown ? '' : html`<ellipse class="lt-seed" cx="24" cy="38" rx="5" ry="3.5"></ellipse>`}
      ${grown ? html`
        <path class="lt-stem" d="M24 44 V12"></path>
        <path class="${leaf('Pick')}" d="M24 38 C16 38 11 33 11 28 C18 28 23 32 24 38Z"></path>
        <path class="${leaf('Hear')}" d="M24 33 C32 33 37 28 37 23 C30 23 25 27 24 33Z"></path>
        <path class="${leaf('Write')}" d="M24 27 C17 27 13 23 13 18 C19 18 23 21 24 27Z"></path>
        <path class="${leaf('Say')}" d="M24 22 C31 22 35 18 35 13 C29 13 25 16 24 22Z"></path>` : ''}
      ${st === 'bud' ? html`<ellipse class="lt-bud" cx="24" cy="9" rx="5" ry="7.5"></ellipse>` : ''}
      ${st === 'petals' || st === 'blossom' ? html`<g>
        ${[0, 72, 144, 216, 288].map((a, i) => html`<ellipse class="${cls('lt-petal', i < petals && 'is-on')}" cx="24" cy="4.5" rx="4" ry="6" transform="rotate(${a} 24 11)"></ellipse>`)}
        <circle class="lt-bud" cx="24" cy="11" r="3"></circle></g>` : ''}
      <path class="lt-ground" d="M8 44.5 H40"></path>
    </svg>`;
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

function treePanel(r) {
  const tr = r.end ? null : r.tries[r.at];
  const growths = r.lesson.items.map((it) => r.grow.get(it.key));
  const fill = Math.round(100 * store.tickFill(growths));
  const ticks = growths.reduce((a, g) => a + store.FORMATS.reduce((b, f) => b + Math.min(g.t[f] || 0, store.TICKS_NEEDED[f]), 0), 0);
  const need = growths.length * store.FORMATS.reduce((a, f) => a + store.TICKS_NEEDED[f], 0);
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

function helpBlock(r, tr, it) {
  if (tr.kind === 'new' || r.answer) return '';
  const label = it.kind === 'pattern' ? 'Open the rule' : 'Look at the sheet';
  return html`
    <div class="lt-help">
      ${r.help ? html`<div class="lt-help__card" role="note">
          ${it.kind === 'pattern' ? pointBody(it.point) : html`
            ${it.image ? html`<img class="lt-pic lt-pic--sm" src="${it.image}" alt="">` : ''}
            <p class="t-body"><span lang="ja">${it.jp}</span> = ${it.en}</p>`}
          <p class="t-body-sm t-muted">You opened help, so this try earns no tick.</p>
        </div>` : html`<button class="btn btn--ghost btn--sm" type="button" data-help>${label}</button>`}
    </div>`;
}

function options(r, tr) {
  const a = r.answer;
  return html`
    <div class="${cls('pcard__options', tr.pictures && 'lt-pics')}" role="group" aria-label="Choose one">
      ${tr.options.map((o, k) => {
        const state = cls('opt', a && k === tr.correct && 'is-right', a && k === a.picked && k !== tr.correct && 'is-wrong');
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
    ${r.answer ? '' : html`<div class="pcard__actions">
      <button class="btn btn--ghost btn--sm" type="button" data-clear ${r.built.length ? '' : 'disabled'}>Clear</button>
      <button class="btn btn--primary" type="button" data-check ${r.built.length ? '' : 'disabled'}>Check</button></div>`}`;
}

function tryBody(r, tr, it) {
  if (tr.kind === 'new') {
    return html`
      ${it.image ? html`<img class="lt-pic lt-pic--new" src="${it.image}" alt="">` : ''}
      ${it.image ? html`<p class="t-body-sm t-muted">From your sheet${store.learnSheet(it.sheetId).source ? ' · ' + store.learnSheet(it.sheetId).source : ''}</p>` : ''}
      <h2 class="${cls('pcard__title', it.image ? 'lt-new__jp' : 'lt-new__jp--big')}" lang="ja">${it.jp}</h2>
      <p class="pcard__body">${it.kind === 'pattern' ? 'Pattern' : 'Word'}: ${it.en}</p>
      <div class="pcard__actions"><button class="btn btn--secondary" type="button" data-say="${it.kind === 'pattern' ? it.point.examples[0].jp : it.jp}">${icon('play', 'icon--sm')} Hear it</button></div>
      ${it.kind === 'pattern' ? html`<div class="gl-teach__point">${pointBody(it.point)}</div>` : ''}
      <div class="pcard__actions"><button class="btn btn--primary" type="button" data-gotit>Got it</button></div>`;
  }
  if (tr.kind === 'pick') {
    return html`
      <h2 class="pcard__title">What does this mean?</h2>
      <p class="lt-prompt" lang="ja">${tr.sentence || it.jp}</p>
      ${helpBlock(r, tr, it)}${options(r, tr)}`;
  }
  if (tr.kind === 'hear') {
    return html`
      <h2 class="pcard__title">${tr.pictures ? 'Tap the picture you hear' : 'Tap what you hear'}</h2>
      <div class="pcard__actions"><button class="btn btn--secondary" type="button" data-say="${sayText(tr, it)}">${icon('play', 'icon--sm')} Play</button>
        ${r.shown ? html`<span class="t-body-sm" lang="ja">${sayText(tr, it)}</span>` : html`<button class="btn btn--ghost btn--sm" type="button" data-showtext>No sound? Show the words</button>`}</div>
      ${helpBlock(r, tr, it)}${options(r, tr)}`;
  }
  if (tr.kind === 'build') {
    return html`
      <h2 class="pcard__title">${it.kind === 'pattern' ? 'Build the sentence' : 'Build the word'}</h2>
      <p class="lt-prompt">${tr.en || it.en}</p>
      ${helpBlock(r, tr, it)}${tiles(r, tr)}`;
  }
  if (tr.kind === 'key') {
    return html`
      <h2 class="pcard__title">Fill the key</h2>
      <p class="lt-prompt" lang="ja">${tr.before} <span class="lt-gap">?</span></p>
      <p class="t-body-sm t-muted">${tr.en}</p>
      ${helpBlock(r, tr, it)}${options(r, tr)}`;
  }
  /* say: the app scores the recording. Here the learner grades it. */
  return html`
    <h2 class="pcard__title">Say it in Japanese</h2>
    <p class="lt-prompt">${tr.en}</p>
    ${helpBlock(r, tr, it)}
    ${r.shown ? html`
      <div class="pcard__answer" role="status">
        <p class="t-label t-muted">Answer</p>
        <p class="pcard__body gl-jp" lang="ja">${tr.sentence}</p>
      </div>
      ${r.answer ? '' : html`<div class="pcard__grade" role="group" aria-label="Did you say it right without help?">
        <button class="btn btn--secondary" type="button" data-grade="not">Not yet</button>
        <button class="btn btn--primary" type="button" data-grade="got">Got it</button></div>`}` : html`
      <p class="t-body-sm t-muted">In the app, the Azure score grades the recording. Here, say it out loud, then check.</p>
      <div class="pcard__actions"><button class="btn btn--primary" type="button" data-showsay>Show the answer</button></div>`}`;
}

function verdict(r) {
  const a = r.answer;
  if (!a) return '';
  return html`
    <section class="${cls('lt-verdict', 'is-' + a.v.tone)}" aria-live="polite">
      <p class="lt-verdict__title">${a.v.title}</p>
      <p class="t-body">${a.v.body}</p>
      ${a.v.gain ? html`<p class="lt-gain" lang="ja">${a.v.gain}</p>` : ''}
      <div class="pcard__actions"><button class="btn btn--primary" type="button" data-next>Continue</button></div>
    </section>`;
}

function endCard(r) {
  const word = r.repeat ? 'Repeat done' : r.lesson.label + ' done';
  return html`
    <div class="pcard__inner lt-end">
      <p class="t-label t-muted">${r.lesson.label}${r.repeat ? ' · repeat' : ' · first run'}</p>
      <h2 class="pcard__title">${word}</h2>
      <h3 class="t-label">What grew</h3>
      ${r.gains.length ? html`<ul class="lt-log__list">${r.gains.map((g) => html`<li class="t-body" lang="ja">${g}</li>`)}</ul>`
        : html`<p class="t-body">Nothing grew this time.</p>`}
      <p class="lt-note t-body-sm">${r.repeat
        ? 'A repeat changes no tick and no check. Daily practice is where the tree grows next.'
        : 'Most leaves need 3 ticks on 3 days, so daily practice fills them from tomorrow. Surprise checks happen only in practice.'}</p>
      <p class="t-body-sm t-muted">This preview is static. Leaving the lesson drops these gains, and the lesson stays as it was. In the app, the first run's end is recorded.</p>
      <div class="pcard__actions">
        <a class="btn btn--secondary" href="#/study/tree">Your tree</a>
        <a class="btn btn--primary" href="#/study">Back to Tonight</a>
      </div>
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
      <header class="player__bar">
        <a class="icon-btn" href="#/study" aria-label="Close the lesson">${icon('close')}</a>
        <div class="player__meta">
          <p class="player__title t-label">${r.lesson.label} · ${mode}</p>
          <div class="lt-bar" role="progressbar" aria-label="Lesson progress" aria-valuemin="0" aria-valuemax="${total}" aria-valuenow="${r.end ? total : r.at}">
            <span class="lt-bar__fill" style="inline-size: ${pct}%"></span></div>
        </div>
        <span class="player__count t-label">${r.end ? 'Done' : (r.at + 1) + ' of ' + total}</span>
        <button class="btn btn--secondary btn--sm lt-tree__open" type="button" data-tree-open>${icon('leaf', 'icon--sm')} Tree</button>
      </header>
      <div class="lt-run__body">
        <section class="lt-run__session pcard pcard--gl">
          ${r.end ? endCard(r) : html`
            <div class="pcard__inner">
              <p class="pcard__kicker t-label">${TRY_LABEL[tr.kind]}${tr.fmt ? ' · ' + tr.fmt + ' leaf' : ' · plants a seed'} · ${it.kind === 'pattern' ? 'Pattern' : 'Word'}</p>
              ${tryBody(r, tr, it)}
              ${verdict(r)}
            </div>`}
        </section>
        ${treePanel(r)}
      </div>
    </div>`);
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
  /* A hear try plays once when it appears. */
  if (run && !run.end && !run.answer && run.tries[run.at].kind === 'hear' && run.spokeAt !== run.at + (run.inMisses ? 'm' : '')) {
    run.spokeAt = run.at + (run.inMisses ? 'm' : '');
    const tr = run.tries[run.at];
    speak(sayText(tr, itemOf(run, tr.key)));
  }
  return function destroy() { window.removeEventListener('hashchange', leave); };
}
