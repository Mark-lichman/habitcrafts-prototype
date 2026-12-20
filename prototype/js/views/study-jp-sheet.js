/* ============================================================================
   HabitCrafts — views/study-jp-sheet.js
   ONE JAPANESE LESSON SHEET.  #/study/jp/:n                             [E4]

   The words of one Minna no Nihongo lesson, in hiragana with English. A word
   a goal skill uses carries that skill's name and the word's state there, so
   the sheet shows where it feeds the goal.
   ========================================================================= */

import * as store from '../store.js';
import { html, icon, cls, on } from '../ui.js';

export const meta = {
  title: 'Lesson sheet',
  nav: 'studyLibrary',
  level: 1,
};

const STATE = { mastered: 'Mastered', waiting: 'waiting for a check', learning: 'learning' };

export function render(params) {
  const l = store.jpLesson(params.n);
  if (!l) {
    return String(html`<div class="page"><div class="empty-state"><p class="empty-state__title">That lesson is not here</p>
      <a class="btn btn--primary" href="#/study/sheets">Back to sheets</a></div></div>`);
  }
  const c = store.jpCourse();
  const i = c.lessons.indexOf(l);
  const prev = c.lessons[i - 1];
  const next = c.lessons[i + 1];
  const sum = store.jpLessonSummary(l);
  return String(html`
    <div class="page page--study">
      <a class="text-link qt-back" href="#/study/sheets">${icon('chev-left', 'icon--sm')} Sheets</a>
      <header class="page-head">
        <div class="page-head__text">
          <p class="t-label">${c.course}</p>
          <h1 class="t-h1">Lesson ${l.n}</h1>
          <p class="page-head__sub t-body">${l.items.length} words${sum.used ? ', ' + sum.used + ' of them in your goals' : ''}.</p>
        </div>
        <button class="${cls('chip', 'gl-studied', store.isStudied('words', l.n) && 'is-on')}" type="button" data-studied="words" data-n="${l.n}" aria-pressed="${store.isStudied('words', l.n) ? 'true' : 'false'}">${store.isStudied('words', l.n) ? 'Studied' : 'Not studied yet'}</button>
        ${store.studiedNoteText('words', l.n) ? html`<p class="t-body-sm gl-studied__note" role="status">${store.studiedNoteText('words', l.n)}</p>` : ''}
      </header>
      <section class="card study-panel" aria-label="Words">
        <ul class="qt-rows">
          ${l.items.map(([kana, en, img]) => {
            const uses = store.jpGoalUses(kana, en);
            return html`
              <li class="qt-row">${img ? html`<img class="gl-thumb" src="${img}" alt="" loading="lazy">` : ''}<span class="qt-row__jp" lang="ja">${kana}</span>
                <span class="qt-row__en">${en}</span>
                <span class="qt-row__tk">${uses.map((u) => html`<a class="qt-tag" href="#/study/skill/${u.skill.id}">${u.skill.title} · ${STATE[u.state] || u.state}</a>`)}</span></li>`;
          })}
        </ul>
      </section>
      <nav class="qt-nav" aria-label="Other lessons">
        ${prev ? html`<a class="btn btn--ghost btn--sm" href="#/study/jp/${prev.n}">${icon('chev-left', 'icon--sm')} Lesson ${prev.n}</a>` : html`<span></span>`}
        ${next ? html`<a class="btn btn--ghost btn--sm" href="#/study/jp/${next.n}">Lesson ${next.n} ${icon('chev-right', 'icon--sm')}</a>` : ''}
      </nav>
    </div>`);
}

export function mount(root) {
  if (!root.__hcStudiedBound) {
    root.__hcStudiedBound = true;
    on(root, 'click', '[data-studied]', (e, el) => store.toggleStudied(el.getAttribute('data-studied'), el.getAttribute('data-n')));
  }
  return function destroy() {};
}
