/* ============================================================================
   HabitCrafts — views/study-parts.js
   ONE LESSON, ALL ITS PARTS.  #/study/parts/:id               added 2026-12-19

   Canvas board NJLesson. The five parts of a lesson in order (the lesson
   itself, its grammar, its words, Speak, Review these), then its items, each
   with the Discuss toggle. Today's "All 5 parts" and every Library row open
   it, so Grammar, Words and Review are two taps from Today, not four.
   ========================================================================= */

import * as store from '../store.js';
import { html, icon, plural } from '../ui.js';
import { itemRow, backBtn, bindKit } from './study-item.js';

export const meta = {
  title: 'Lesson',
  nav: 'studyLibrary',
  level: 1,
};

function part(n, title, line, href, action) {
  return html`
    <li class="nj-part">
      <span class="nj-part__n" aria-hidden="true">${n}</span>
      <span class="nj-part__text"><span class="nj-part__title">${title}</span><span class="t-body-sm t-muted">${line}</span></span>
      ${href ? html`<a class="btn btn--secondary btn--sm" href="${href}" aria-label="${action}: ${title}">${action}</a>`
        : html`<span class="t-body-sm t-muted">Not here yet</span>`}
    </li>`;
}

export function render(params) {
  const l = store.learnLesson(params.id);
  if (!l) {
    return String(html`<div class="page"><div class="empty-state"><p class="empty-state__title">That lesson is not here</p>
      <a class="btn btn--primary" href="#/study/library">Library</a></div></div>`);
  }
  const sheet = store.learnSheet(l.sheetId);
  const growths = l.items.map((it) => store.itemGrowth(it));
  const fill = Math.round(100 * store.tickFill(growths));
  const growing = growths.filter((g) => g.stage !== 'seed' && g.stage !== 'blossom').length;
  const unit = l.kind === 'words' ? 'word' : 'pattern';
  const grammar = store.grammarLesson(l.n);
  const words = l.kind === 'words' ? store.jpLesson(l.n) : null;
  const status = l.done ? 'Done' : fill ? 'Growing, ' + fill + '% of ticks' : 'Not started';
  return String(html`
    <div class="page page--study">
      ${backBtn('#/study/library')}
      <header class="page-head">
        <div class="page-head__text">
          <h1 class="t-h1">${l.label}</h1>
          <p class="page-head__sub t-body">${sheet ? sheet.title : ''} · ${plural(l.items.length, unit)} · ${status}</p>
        </div>
      </header>
      <section class="card study-panel" aria-labelledby="parts-h">
        <h2 id="parts-h" class="t-label">Five parts, in order</h2>
        <ol class="nj-parts">
          ${part(1, 'Lesson', 'Meet, try, check · about ' + plural(l.minutes, 'min', ''), '#/study/run/' + l.id, l.done ? 'Repeat' : 'Start')}
          ${part(2, 'Grammar', grammar ? 'Grammar ' + grammar.n + ': ' + grammar.title : 'No grammar lesson with this number', grammar ? '#/study/grammar/' + grammar.n : null, 'Read')}
          ${part(3, 'Words', words ? 'The words of lesson ' + l.n + ', with meanings' : 'This lesson has patterns, not a word list', words ? '#/study/jp/' + l.n : null, 'Open')}
          ${part(4, 'Speak', 'Say it cards run inside the lesson in this prototype', '#/study/run/' + l.id, 'Speak')}
          ${part(5, 'Review these', growing ? growing + ' growing, in daily practice' : 'Nothing growing yet', growing ? '#/study/lesson' : null, 'Review')}
        </ol>
      </section>
      <section class="card study-panel" aria-labelledby="items-h">
        <h2 id="items-h" class="t-label">In this lesson</h2>
        <ul class="nj-items">${l.items.map((it) => itemRow(it, 'lesson ' + l.label.replace(/^(Lesson|Grammar) /, '')))}</ul>
      </section>
    </div>`);
}

export function mount(root) { bindKit(root); }
