/* ============================================================================
   HabitCrafts — views/study-library.js
   LIBRARY.  #/study/library  #/study/library/practice         added 2026-12-19

   Canvas board NJLibrary. Everything the learner studies in one place, under
   two views. Lessons: one list of every lesson, grouped by sheet, each row
   opening the lesson's five parts. Practice: Discuss with Mari, daily and
   extra practice, and the sheets. Your tree and Search are one chip away.
   ========================================================================= */

import * as store from '../store.js';
import { html, icon, cls, plural } from '../ui.js';

export const meta = {
  title: 'Library',
  nav: 'studyLibrary',
  level: 0,
};

function chip(href, label, on) {
  return html`<a class="${cls('nj-chip', on && 'is-on')}" href="${href}" ${on ? 'aria-current="page"' : ''}>${label}</a>`;
}

function row(href, title, line) {
  return html`<li><a class="nj-row" href="${href}">
    <span class="nj-row__text"><span class="nj-row__title">${title}</span><span class="t-body-sm t-muted">${line}</span></span>
    ${icon('chev-right', 'icon--sm')}</a></li>`;
}

function lessonLine(l) {
  const fill = Math.round(100 * store.tickFill(l.items.map((it) => store.itemGrowth(it))));
  const home = store.homeLesson();
  const parts = [l.done ? 'Done' : fill ? 'Growing · ' + fill + '% of ticks' : 'Not started'];
  if (home && home.id === l.id) parts.push('suggested today');
  parts.push('about ' + plural(l.minutes, 'min', ''));
  return parts.join(' · ');
}

function lessonsView() {
  const sheets = store.learnSheets();
  const order = sheets.filter((s) => !s.studied).concat(sheets.filter((s) => s.studied).slice().reverse());
  return html`
    ${order.map((sh) => html`
      <section class="card study-panel nj-sheetgroup" aria-label="${sh.title}">
        <h2 class="t-label">${sh.title}${sh.studied ? ' · studied' : ''}</h2>
        <ul class="nj-rows">${sh.lessons.map((l) => row('#/study/parts/' + l.id, l.label, lessonLine(l)))}</ul>
      </section>`)}
    <p class="t-body-sm t-muted">One list for every lesson. Your tree draws the same lessons as leaves on its limbs.</p>`;
}

function practiceView() {
  const n = store.discussList().length;
  return html`
    <section class="card study-panel">
      <ul class="nj-rows">
        ${row('#/study/discuss', 'Discuss with Mari', n ? plural(n, 'item') + ' marked for your next class' : 'Nothing marked yet')}
        ${row('#/study/lesson', 'Daily practice', 'Today\'s reviews and new items')}
        ${row('#/study/lesson/extra', 'Extra practice', 'After today\'s practice is done')}
        ${row('#/study/sheets', 'Your sheets', 'Add a sheet, or open one you have')}
      </ul>
    </section>`;
}

export function render(params) {
  const practice = params.view === 'practice';
  return String(html`
    <div class="page page--study">
      <header class="page-head">
        <div class="page-head__text">
          <h1 class="t-h1">Library</h1>
          <p class="page-head__sub t-body">Everything you study, in one place.</p>
        </div>
        <a class="btn btn--secondary btn--sm" href="#/study/sheets">Add a sheet</a>
      </header>
      <nav class="nj-chips" aria-label="Library views">
        ${chip('#/study/library', 'Lessons', !practice)}
        ${chip('#/study/library/practice', 'Practice', practice)}
        ${chip('#/study/tree', 'Your tree', false)}
        <a class="nj-chip" href="#/study/search">${icon('search', 'icon--sm')} Search</a>
      </nav>
      ${practice ? practiceView() : lessonsView()}
    </div>`);
}
