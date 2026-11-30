/* ============================================================================
   HabitCrafts — views/study-sheets.js
   EVERY SHEET YOU HAVE BROUGHT.  #/study/sheets                        [E4]

   A plain list. One row per exam, the date it is on, and how far through the
   lessons the student is. Tonight is about one exam; this is where the others
   live.
   ========================================================================= */

import * as store from '../store.js';
import { flag } from '../config.js';
import { html, icon, plural } from '../ui.js';

export const meta = {
  title: 'Sheets',
  nav: 'studySheets',
  level: 0,
};

/* The account's own course: one sheet per lesson, from local/accounts.js. */
function jpSection() {
  const c = store.jpCourse();
  if (!c || !c.lessons.length) return '';
  const total = c.lessons.reduce((n, l) => n + l.items.length, 0);
  return html`
    <section class="gl-course" aria-labelledby="jp-course-h">
      <h2 id="jp-course-h" class="t-h2">Japanese · ${c.course}</h2>
      <p class="t-body-sm t-muted">${c.lessons.length} lesson sheets, ${total} words, in hiragana. Lessons ${c.missing.join(', ')} are not here yet.</p>
      <ul class="gl-course__grid">
        ${c.lessons.map((l) => {
          const sum = store.jpLessonSummary(l);
          return html`
            <li><a class="card card--interactive gl-course__cell" href="#/study/jp/${l.n}">
              <span class="t-label t-muted">Lesson ${l.n}</span>
              <span class="t-body" lang="ja">${l.items.slice(0, 3).map((i) => i[0]).join('、')}</span>
              <span class="t-body-sm t-muted">${plural(sum.words, 'word')}${sum.used ? ' · ' + sum.used + ' in your goals' : ''}</span>
            </a></li>`;
        })}
      </ul>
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
