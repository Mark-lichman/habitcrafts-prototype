/* ============================================================================
   HabitCrafts — views/study-sheets.js
   EVERY SHEET YOU HAVE BROUGHT.  #/study/sheets                        [E4]

   A plain list. One row per exam, the date it is on, and how far through the
   lessons the student is. Tonight is about one exam; this is where the others
   live.
   ========================================================================= */

import * as store from '../store.js';
import { flag } from '../config.js';
import { html, icon, plural, cls, on } from '../ui.js';

export const meta = {
  title: 'Sheets',
  nav: 'studyLibrary',
  level: 0,
};

/* The account's own course, from local/accounts.js: word lists and grammar
   lessons. "Studied" decides what counts as already met in the daily lesson:
   anything outside a studied lesson is new and gets a teach card first. */
function studiedBtn(kind, n) {
  const on = store.isStudied(kind, n);
  const note = store.studiedNoteText(kind, n);
  return html`<button class="${cls('chip', 'gl-studied', on && 'is-on')}" type="button" data-studied="${kind}" data-n="${n}" aria-pressed="${on ? 'true' : 'false'}">${on ? icon('tick', 'icon--sm') : ''} ${on ? 'Studied' : 'Not yet'}</button>
    ${note ? html`<p class="t-body-sm gl-studied__note" role="status">${note}</p>` : ''}`;
}

function jpSection() {
  const c = store.jpCourse();
  if (!c || !c.lessons.length) return '';
  const total = c.lessons.reduce((n, l) => n + l.items.length, 0);
  const grammar = store.jpGrammar();
  const studiedWords = c.lessons.filter((l) => store.isStudied('words', l.n)).length;
  const studiedGrammar = grammar.filter((g) => store.isStudied('grammar', g.n)).length;
  return html`
    <section class="gl-course" aria-labelledby="jp-course-h">
      <h2 id="jp-course-h" class="t-h2">Japanese · ${c.course}</h2>
      <p class="t-body-sm t-muted">Mark the lessons you studied. Their words count as already met. Anything else in your goals is new, and the lesson teaches it first.</p>

      <h3 class="t-label gl-course__sub">Word lists · ${studiedWords} of ${c.lessons.length} studied · ${total} words</h3>
      <ul class="gl-course__grid">
        ${c.lessons.map((l) => {
          const sum = store.jpLessonSummary(l);
          const pic = l.items.find((i) => i[2]);
          return html`
            <li class="gl-course__item">
              <a class="card card--interactive gl-course__cell" href="#/study/jp/${l.n}">
                ${pic ? html`<img class="gl-course__pic" src="${pic[2]}" alt="" loading="lazy">` : ''}
                <span class="t-label t-muted">Lesson ${l.n}</span>
                <span class="t-body" lang="ja">${l.items.slice(0, 3).map((i) => i[0]).join('、')}</span>
                <span class="t-body-sm t-muted">${plural(sum.words, 'word')}${sum.used ? ' · ' + sum.used + ' in your goals' : ''}</span>
              </a>
              ${studiedBtn('words', l.n)}
            </li>`;
        })}
      </ul>
      <p class="t-body-sm t-muted">Lessons ${c.missing.join(', ')} are not here yet.</p>

      ${grammar.length ? html`
        <h3 class="t-label gl-course__sub">Grammar · ${studiedGrammar} of ${grammar.length} studied</h3>
        <ul class="gl-course__grid">
          ${grammar.map((g) => html`
            <li class="gl-course__item">
              <a class="card card--interactive gl-course__cell" href="#/study/grammar/${g.n}">
                <span class="t-label t-muted">Lesson ${g.n}</span>
                <span class="t-body">${g.title}</span>
                <span class="t-body-sm t-muted">${plural(g.points.length, 'point')}</span>
              </a>
              ${studiedBtn('grammar', g.n)}
            </li>`)}
        </ul>` : ''}
    </section>`;
}

export function render() {
  if (!flag('studySheet')) return String(html`<div class="page"><div class="empty-state">
    <p class="empty-state__title">Study sheets are off in this configuration</p></div></div>`);
  const decks = (store.state.decks || []).slice().reverse();

  return String(html`
    <div class="page">
      <header class="page-head">
        <div class="page-head__text">
          <h1 class="t-h1">Your sheets</h1>
          <p class="page-head__sub t-body">Your course sheets, and one sheet per exam.</p>
        </div>
        <a class="btn btn--primary" href="#/study/new">${icon('plus', 'icon--sm')} Bring a sheet</a>
      </header>

      ${decks.length ? html`
        <ul class="deck-list">
          ${decks.map((d) => {
            const m = store.deckMastery(d);
            const days = store.daysToExam(d);
            return html`
              <li>
                <a class="card card--interactive deck-row" href="#/study/deck/${d.id}">
                  <span class="deck-row__body">
                    <span class="t-label t-muted">${d.course}</span>
                    <span class="t-h3">${d.title}</span>
                    <span class="t-body-sm t-muted">
                      ${days >= 0 ? 'Exam in ' + plural(days, 'day') : 'Exam has passed'}
                      · ${m.learned} of ${m.of} lessons learned
                    </span>
                  </span>
                  <span class="week-meter deck-row__meter" aria-hidden="true">
                    <span class="week-meter__bar"><span class="week-meter__fill"
                      style="inline-size:${Math.round((m.learned / Math.max(1, m.of)) * 100)}%"></span></span>
                  </span>
                </a>
              </li>`;
          })}
        </ul>` : html`
        <p class="t-body-sm t-muted gl-noexam">No exam sheets yet. Bring one when an exam is coming.</p>`}

      ${jpSection()}
    </div>`);
}

/* "Studied" toggles: one tap each, then the page re-renders on commit. */
export function mount(root) {
  if (!root.__hcStudiedBound) {
    root.__hcStudiedBound = true;
    on(root, 'click', '[data-studied]', (e, el) => store.toggleStudied(el.getAttribute('data-studied'), el.getAttribute('data-n')));
  }
  return function destroy() {};
}
