/* ============================================================================
   HabitCrafts — views/study-goals.js
   ALL MY GOALS.  #/study/goals                                          [E4]

   The zoomed-out view. Every big goal on one page, so the learner can step
   back from one tree and see the whole picture:
     · the main Japanese goal, with its tree one tap away
     · the other Japanese goals (JLPT N4, a book), quiet, one line each
     · the life areas from the habit side (Health, Mind, Movement)
   The core skills sit in the rail because they are what connects the goals:
   a word Mastered for the coffee goal also counts toward N4.
   ========================================================================= */

import * as store from '../store.js';
import { html, icon, cls, plural } from '../ui.js';
import { fmtDate, coreDots, skillSheet } from './study-quest.js';

export const meta = {
  title: 'Goals',
  nav: 'studyGoals',
  level: 0,
};

function mainGoal(quest) {
  const sum = store.questSummary(quest);
  const skills = store.questSkills(quest);
  const growing = skills.filter((s) => ['growing', 'ready'].includes(store.skillStatus(s)));
  const habit = store.studyHabit();
  const lesson = store.goalLessonToday();
  return html`
    <li class="gl-goal gl-goal--main">
      <a class="gl-goal__link" href="#/study/quest/${quest.id}">
        <span class="qt-seal qt-seal--sm" aria-hidden="true">
          <span class="qt-seal__n">${sum.done} of ${sum.total}</span>
          <span class="qt-seal__l">skills</span>
        </span>
        <span class="gl-goal__text">
          <span class="t-label">Main goal · ${quest.subject}</span>
          <span class="gl-goal__title">${quest.title}</span>
          <span class="t-body-sm">By ${fmtDate(quest.due, false)}: ${quest.endState.charAt(0).toLowerCase() + quest.endState.slice(1)}.</span>
          <span class="t-body-sm t-muted">Now working on: ${growing.map((s) => s.title).join(', ')}</span>
          <span class="t-body-sm t-muted">${lesson
            ? 'Today\'s lesson is done.'
            : habit ? 'Your daily lesson works on it: ' + (habit.prompt || 'tonight') + ', around ' + habit.time + '.'
              : 'Your daily lesson on Tonight works on it.'}</span>
        </span>
        <span class="gl-goal__go">See the tree ${icon('chev-right', 'icon--sm')}</span>
      </a>
    </li>`;
}

function otherGoal(g) {
  return html`
    <li class="${cls('gl-goal', g.paused && 'is-paused')}">
      <span class="gl-goal__text">
        <span class="gl-goal__title gl-goal__title--sm">${g.title}</span>
        <span class="t-body-sm">${g.line}${g.note ? html` <span class="t-muted">· ${g.note}</span>` : ''}</span>
      </span>
      ${coreDots(g.cores)}
    </li>`;
}

function lifeArea(a) {
  return html`
    <li class="gl-goal">
      <a class="gl-goal__link" href="#/profile">
        <span class="gl-goal__text">
          <span class="gl-goal__title gl-goal__title--sm">${a.name}</span>
          <span class="t-body-sm">${a.habits.map((h) => h.behavior).join(' · ')}</span>
          <span class="t-body-sm t-muted">${plural(a.habits.length, 'habit')}${a.best ? ' · best streak now ' + plural(a.best, 'day') : ''}</span>
        </span>
        <span class="gl-goal__go">${icon('chev-right', 'icon--sm')}</span>
      </a>
    </li>`;
}

export function render() {
  const quest = store.quests()[0];
  const others = store.otherGoals();
  const areas = store.lifeAreas();
  return String(html`
    <div class="page page--study">
      <header class="page-head">
        <div class="page-head__text">
          <h1 class="t-h1">Your goals</h1>
          <p class="page-head__sub t-body">Every big goal in one place. Open one to see its small goals.</p>
        </div>
      </header>

      <div class="study-split">
        <div class="study-split__main">
          <section class="card study-panel" aria-labelledby="jp-h">
            <h2 id="jp-h" class="t-label">Japanese</h2>
            <ul class="gl-goals">
              ${quest ? mainGoal(quest) : ''}
              ${others.map(otherGoal)}
            </ul>
            <p class="t-body-sm t-muted">Only the main goal has a tree. The others grow from the same core skills.</p>
          </section>

          ${areas.length ? html`
            <section class="card study-panel" aria-labelledby="life-h">
              <h2 id="life-h" class="t-label">Life areas</h2>
              <ul class="gl-goals">${areas.map(lifeArea)}</ul>
            </section>` : ''}
        </div>

        <aside class="study-split__rail">
          ${skillSheet('Mastered words and patterns count toward every Japanese goal at once.')}
        </aside>
      </div>
    </div>`);
}

/* Nothing to bind: every control is a link. */
export function mount() { return function destroy() {}; }
