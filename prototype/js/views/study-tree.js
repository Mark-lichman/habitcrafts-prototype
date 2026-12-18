/* ============================================================================
   HabitCrafts — views/study-tree.js
   YOUR TREE.  #/study/tree                                   added 2026-12-17

   A preview of plan 2026-12-16 (lessons and the learning tree), board
   LTSheets. One branch per sheet, its lessons as pills that fill by Learning
   ticks (D5). The goal's skills fill by items past Learning, and a skill no
   sheet feeds yet shows as a dashed gap.

   Unfinished sheets come first, in sheet order, so the next lesson is near
   the top. Studied sheets follow, newest first. Tapping a pill opens that
   lesson (study-run.js). A pill on a studied sheet opens a repeat.

   STATIC: nothing here writes. The Studied switch stays on Sheets.
   ========================================================================= */

import * as store from '../store.js';
import { html, icon, cls, plural } from '../ui.js';
import { stageChip } from './study-run.js';

export const meta = {
  title: 'Your tree',
  nav: 'study',
  level: 1,
};

function pill(l) {
  const fill = Math.round(100 * store.tickFill(l.items.map((it) => store.itemGrowth(it))));
  const home = store.homeLesson();
  return html`
    <li><a class="${cls('lt-pill', 'lt-pill--link', l.done && 'is-done', home && home.id === l.id && 'is-next')}"
           style="--fill: ${fill}%" href="#/study/run/${l.id}"
           aria-label="${l.label}, ${l.items.length} items, about ${l.minutes} minutes, ${l.done ? 'done, opens a repeat' : 'not finished'}, ${fill} percent of ticks">
      ${l.done ? icon('tick', 'icon--sm') : ''}${l.label.replace(/^(Lesson|Grammar) /, '')} · ${l.minutes} min</a></li>`;
}

function branch(sh) {
  const unit = sh.kind === 'words' ? 'word' : 'pattern';
  return html`
    <li class="${cls('card', 'lt-branchcard', !sh.studied && 'is-open')}">
      <div class="lt-branchcard__head">
        <span class="lt-branchcard__title">${sh.title}</span>
        <span class="t-body-sm t-muted">${plural(sh.items.length, unit)} · ${plural(sh.lessons.length, 'lesson')}${sh.studied ? ' · studied' : ''}</span>
      </div>
      <ul class="lt-pills">${sh.lessons.map(pill)}</ul>
    </li>`;
}

function goalBranch() {
  const g = store.goalBranches();
  if (!g) return '';
  return html`
    <section class="card study-panel" aria-labelledby="goal-h">
      <h2 id="goal-h" class="t-label">Goal: ${g.quest.title}</h2>
      <ul class="lt-pills">
        ${g.skills.map((s) => {
          const fill = s.total ? Math.round(100 * s.past / s.total) : 0;
          return html`<li><a class="${cls('lt-pill', 'lt-pill--link', s.gap && 'is-gap', s.done && 'is-done')}" style="--fill: ${fill}%" href="#/study/skill/${s.id}">
            ${s.done ? icon('tick', 'icon--sm') : ''}${s.title}${s.gap ? ' · no sheet yet' : ' · ' + s.past + ' of ' + s.total}</a></li>`;
        })}
      </ul>
      <p class="t-body-sm t-muted">Skill pills fill by items past Learning. A dashed skill has no sheet behind it yet.</p>
    </section>`;
}

export function render() {
  const sheets = store.learnSheets();
  if (!sheets.length) {
    return String(html`<div class="page"><div class="empty-state">
      <p class="empty-state__title">Your tree is empty</p>
      <p class="empty-state__body t-body">Add a sheet and it grows a branch, cut into short lessons.</p>
      <a class="btn btn--primary" href="#/study/sheets">Add a sheet</a></div></div>`);
  }
  const open = sheets.filter((s) => !s.studied);
  const met = sheets.filter((s) => s.studied).slice().reverse();
  const c = store.gardenCounts();
  const home = store.homeLesson();
  return String(html`
    <div class="page page--study">
      <a class="text-link qt-back" href="#/study">${icon('chev-left', 'icon--sm')} Tonight</a>
      <header class="page-head">
        <div class="page-head__text">
          <h1 class="t-h1">Your tree</h1>
          <p class="page-head__sub t-body">Every sheet is a branch. Every lesson is a pill. Every item grows from a seed to a blossom.</p>
        </div>
      </header>
      <section class="card study-panel" aria-labelledby="garden-h">
        <h2 id="garden-h" class="t-label">Your garden</h2>
        <ul class="lt-garden">
          ${store.STAGES.map((st) => html`<li>${stageChip(st)} <strong>${c[st]}</strong></li>`)}
        </ul>
        <p class="t-body-sm t-muted">Stages come from your goal items and your studied sheets. A studied item with no goal starts in Learning with no ticks on record here.</p>
        ${home ? html`<a class="btn btn--primary btn--sm" href="#/study/run/${home.id}">${icon('play', 'icon--sm')} Next lesson: ${home.label}</a>` : ''}
      </section>
      ${goalBranch()}
      ${open.length ? html`<h2 class="t-h3 lt-group">Not finished</h2><ul class="lt-branches">${open.map(branch)}</ul>` : ''}
      <h2 class="t-h3 lt-group">Studied</h2>
      <ul class="lt-branches">${met.map(branch)}</ul>
    </div>`);
}
