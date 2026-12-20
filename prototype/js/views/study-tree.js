/* ============================================================================
   HabitCrafts — views/study-tree.js
   YOUR TREE.  #/study/tree                                   added 2026-12-17

   A preview of plan 2026-12-16 (lessons and the learning tree), board
   LTSheets, drawn as a tree (canvas 2026-12-19). The goal is the crown at the
   top. Each sheet is a limb of the trunk, and its lessons are leaf clusters
   on twigs, left and right, that fill by Learning ticks (D5). The goal's
   skills fill by items past Learning, and a skill no sheet feeds yet shows
   as a dashed gap.

   Unfinished sheets come first, in sheet order, so the next lesson is near
   the top. Studied sheets follow, newest first. Tapping a pill opens that
   lesson (study-run.js). A pill on a studied sheet opens a repeat.

   STATIC: nothing here writes. The Studied switch stays on Sheets.
   ========================================================================= */

import * as store from '../store.js';
import { html, icon, cls, plural } from '../ui.js';
import { stageChip, stageIcon } from './study-run.js';

export const meta = {
  title: 'Your tree',
  nav: 'studyLibrary',
  level: 1,
};

function cluster(l, home) {
  const fill = Math.round(100 * store.tickFill(l.items.map((it) => store.itemGrowth(it))));
  return html`
    <li class="lt-twigrow"><a class="${cls('lt-cloud', l.done && 'is-done', home && home.id === l.id && 'is-next')}"
           style="--fill: ${fill}%" href="#/study/run/${l.id}"
           aria-label="${l.label}, ${l.items.length} items, about ${l.minutes} minutes, ${l.done ? 'done, opens a repeat' : 'not finished'}, ${fill} percent of ticks">
      <span class="lt-cloud__name">${l.done ? icon('tick', 'icon--sm') : ''}${l.label.replace(/^(Lesson|Grammar) /, '')}</span>
      <span class="lt-cloud__sub">${l.minutes} min · ${fill}%</span></a></li>`;
}

function limb(sh, home) {
  const unit = sh.kind === 'words' ? 'word' : 'pattern';
  return html`
    <li class="${cls('lt-limb', !sh.studied && 'is-open')}">
      <p class="lt-limb__label"><span class="lt-limb__title">${sh.title}</span>
        <span class="t-body-sm t-muted">${plural(sh.items.length, unit)} · ${plural(sh.lessons.length, 'lesson')}${sh.studied ? ' · studied' : ''}</span></p>
      <ul class="lt-twigs">${sh.lessons.map((l) => cluster(l, home))}</ul>
    </li>`;
}

function crown() {
  const g = store.goalBranches();
  if (!g) return html`<section class="lt-crownbox" aria-labelledby="goal-h"><h2 id="goal-h" class="lt-crownbox__title">No goal yet</h2>
    <p class="t-body-sm">A goal grows at the top of the tree.</p></section>`;
  return html`
    <section class="lt-crownbox" aria-labelledby="goal-h">
      <p class="t-label">Your goal</p>
      <h2 id="goal-h" class="lt-crownbox__title">${g.quest.title}</h2>
      <ul class="lt-pills lt-crownbox__skills">
        ${g.skills.map((s) => {
          const fill = s.total ? Math.round(100 * s.past / s.total) : 0;
          return html`<li><a class="${cls('lt-pill', 'lt-pill--link', s.gap && 'is-gap', s.done && 'is-done')}" style="--fill: ${fill}%" href="#/study/skill/${s.id}">
            ${s.done ? icon('tick', 'icon--sm') : ''}${s.title}${s.gap ? ' · no sheet yet' : ' · ' + s.past + ' of ' + s.total}</a></li>`;
        })}
      </ul>
      <p class="t-body-sm">Skills fill by items past Learning. A dashed skill has no sheet behind it yet.</p>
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
      <a class="text-link qt-back" href="#/study">${icon('chev-left', 'icon--sm')} Today</a>
      <header class="page-head">
        <div class="page-head__text">
          <h1 class="t-h1">Your tree</h1>
          <p class="page-head__sub t-body">Your goal is the crown. Each sheet is a limb, and its lessons are the leaves. Every item grows from a seed to a full tree.</p>
        </div>
        <a class="btn btn--secondary btn--sm" href="#/study/sheets">Add a sheet</a>
      </header>
      <div class="lt-tree">
        ${crown()}
        <ul class="lt-limbs">${open.map((sh) => limb(sh, home))}${met.map((sh) => limb(sh, home))}</ul>
        <div class="lt-roots" aria-hidden="true"></div>
      </div>
      <section class="card study-panel" aria-labelledby="stages-h">
        <h2 id="stages-h" class="t-label">Your items by stage</h2>
        <ul class="lt-stagecount">
          ${store.STAGES.map((st) => html`<li>${stageIcon(st)}${stageChip(st)} <strong>${c[st]}</strong></li>`)}
        </ul>
        <p class="t-body-sm t-muted">Stages come from your goal items and your studied sheets. A studied item with no goal starts in Learning with no ticks on record here.</p>
        ${home ? html`<a class="btn btn--primary btn--sm" href="#/study/run/${home.id}">${icon('play', 'icon--sm')} Next lesson: ${home.label}</a>` : ''}
      </section>
    </div>`);
}
