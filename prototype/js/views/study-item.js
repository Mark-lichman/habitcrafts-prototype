/* ============================================================================
   HabitCrafts — views/study-item.js
   ONE ITEM.  #/study/item/:key                                added 2026-12-19

   Canvas board NJItem (page "Navigation and journeys"). A word or pattern
   with its tree, its four leaves, the lesson it comes from, Practice now and
   the Discuss with Mari toggle. Search, a lesson page and the Discuss list
   all open it, so an item is two taps from Today.

   Also exports the pieces the other navigation views share: the stage line
   and the Discuss toggle.
   ========================================================================= */

import * as store from '../store.js';
import { html, icon, cls, on } from '../ui.js';
import { plantSvg, stageChip } from './study-run.js';

export const meta = {
  title: 'Item',
  nav: 'studyLibrary',
  level: 1,
};

const STAGE_WORD = { seed: 'Not met', leaves: 'Learning', bud: 'Left Learning', petals: 'In checks', blossom: 'Mastered' };

/** "Learning, 7 of 10 ticks", from an item's growth. */
export function stageLine(g) {
  if (g.stage !== 'leaves') return STAGE_WORD[g.stage];
  const need = store.FORMATS.reduce((a, f) => a + store.TICKS_NEEDED[f], 0);
  const have = store.FORMATS.reduce((a, f) => a + Math.min(g.t[f] || 0, store.TICKS_NEEDED[f]), 0);
  return 'Learning, ' + have + ' of ' + need + ' ticks';
}

/** The Discuss with Mari toggle. `from` records where it was marked. */
export function discussBtn(it, from, big = false) {
  const marked = store.isDiscussed(it.key);
  const label = big ? (marked ? 'Marked for Discuss with Mari' : 'Discuss with Mari') : (marked ? 'Marked' : 'Discuss');
  return html`<button type="button" class="${cls('nj-discuss', big && 'nj-discuss--big', marked && 'is-on')}"
    aria-pressed="${marked ? 'true' : 'false'}" aria-label="${big ? label : (marked ? 'Unmark ' : 'Mark for Discuss with Mari: ') + it.jp}"
    data-discuss="${it.key}" data-from="${from}">${marked ? icon('tick', 'icon--sm') : ''}${label}</button>`;
}

/** A Back control that goes back in history, with a fallback route when
    the page was opened directly. */
export function backBtn(fallback) {
  return html`<button type="button" class="text-link qt-back nj-back" data-back="${fallback}">${icon('chev-left', 'icon--sm')} Back</button>`;
}

/** Wire every [data-discuss] toggle and [data-back] under root. Once per root. */
export function bindKit(root) {
  if (root.__njKitBound) return;
  root.__njKitBound = true;
  on(root, 'click', '[data-discuss]', (e, el) => store.toggleDiscuss(el.getAttribute('data-discuss'), el.getAttribute('data-from') || ''));
  on(root, 'click', '[data-back]', (e, el) => {
    if (window.history.length > 1) window.history.back();
    else window.location.hash = el.getAttribute('data-back');
  });
}

/** One item row: the tree, the word, its stage, and the Discuss toggle. */
export function itemRow(it, from) {
  const g = store.itemGrowth(it);
  return html`
    <li class="nj-itemrow">
      <a class="nj-itemrow__link" href="#/study/item/${it.key}">
        ${plantSvg(g)}
        <span class="nj-itemrow__text"><span lang="ja" class="nj-itemrow__jp">${it.jp}</span>
          <span class="t-body-sm t-muted">${it.en} · ${stageLine(g)}</span></span>
      </a>
      ${discussBtn(it, from)}
    </li>`;
}

export function render(params) {
  const found = store.learnItem(decodeURIComponent(params.key || ''));
  if (!found) {
    return String(html`<div class="page"><div class="empty-state"><p class="empty-state__title">That item is not here</p>
      <a class="btn btn--primary" href="#/study/search">Search</a></div></div>`);
  }
  const { item, lesson } = found;
  const g = store.itemGrowth(item);
  const sheet = store.learnSheet(lesson.sheetId);
  const missing = store.FORMATS.filter((f) => (g.t[f] || 0) < store.TICKS_NEEDED[f]);
  const next = g.stage === 'seed' ? 'Its lesson plants it.'
    : g.stage === 'leaves' ? 'Next tick: ' + missing[0] + ', in practice or its lesson.'
    : g.stage === 'blossom' ? 'Mastered. It stays in long review.'
    : 'Its next surprise check comes in daily practice.';
  return String(html`
    <div class="page page--study">
      ${backBtn('#/study/library')}
      <section class="card study-panel nj-item">
        <div class="nj-item__head">
          ${plantSvg(g)}
          <div>
            <h1 class="nj-item__jp" lang="ja">${item.jp}</h1>
            <p class="t-body">${item.en}</p>
          </div>
        </div>
        <p class="t-body-sm t-muted">From <a class="text-link" href="#/study/parts/${lesson.id}">${lesson.label}</a> · ${sheet ? sheet.title : ''}</p>
        <p>${stageChip(g.stage)} <span class="t-body-sm">${stageLine(g)}</span></p>
        <ul class="lt-leaves" aria-label="Leaves">
          ${store.FORMATS.map((f) => {
            const n = Math.min(g.t[f] || 0, store.TICKS_NEEDED[f]);
            const m = store.TICKS_NEEDED[f];
            return html`<li class="${cls('lt-leafpill', n >= m && 'is-full', n > 0 && n < m && 'is-part')}">${f} <span aria-label="${n} of ${m}">${'●'.repeat(n)}${'○'.repeat(m - n)}</span></li>`;
          })}
        </ul>
        <p class="t-body-sm t-muted">${next}</p>
        <a class="btn btn--primary" href="#/study/run/${lesson.id}">${icon('play', 'icon--sm')} Practice now</a>
        ${discussBtn(item, 'item page', true)}
      </section>
    </div>`);
}

export function mount(root) { bindKit(root); }
