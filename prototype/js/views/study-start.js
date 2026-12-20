/* ============================================================================
   HabitCrafts — views/study-start.js
   WHAT WILL YOU STUDY?  #/study/start                         added 2026-12-19

   Canvas boards NJStart and NJOnboard. The whole first run is one question
   with a sensible default, then the first lesson. A goal, a study time and
   the tree all wait until the learner wants them; each term is explained in
   place, with an "i" and How your tree grows.

   The radios are native, so picking one re-renders nothing. Start reads the
   checked one, records it (store.startStudy) and opens the lesson.
   ========================================================================= */

import * as store from '../store.js';
import * as router from '../router.js';
import { html, icon, on } from '../ui.js';

export const meta = {
  title: 'Start',
  nav: null,
  level: 0,
};

const OPTIONS = [
  ['zero', 'Start from zero', 'Hiragana and first words. Best if Japanese is new to you.'],
  ['sample', 'Try a sample sheet', 'A real class sheet, cut into short lessons.'],
  ['own', 'Add your own sheet', 'From your teacher or your course.'],
];

export function render() {
  const pick = (store.studyStart() || {}).pick || 'zero';
  const first = store.homeLesson();
  return String(html`
    <div class="page page--study page--read">
      <header class="page-head">
        <div class="page-head__text">
          <p class="t-label">HabitCrafts · Japanese</p>
          <h1 class="t-h1">What will you study?</h1>
          <p class="page-head__sub t-body">Pick one. You can add more sheets later.</p>
        </div>
      </header>
      <form class="nj-start" data-start>
        <fieldset class="nj-start__set">
          <legend class="visually-hidden">What will you study?</legend>
          ${OPTIONS.map(([id, title, line]) => html`
            <label class="nj-option">
              <input type="radio" name="pick" value="${id}" ${id === pick ? 'checked' : ''}>
              <span class="nj-option__text"><span class="nj-option__title">${title}</span><span class="t-body-sm t-muted">${line}</span></span>
            </label>`)}
        </fieldset>
        <button class="btn btn--primary" type="submit">${icon('play', 'icon--sm')} Start my first lesson${first ? ' · ' + first.minutes + ' min' : ''}</button>
      </form>
      <p class="t-body-sm t-muted">Goals, a study habit and your tree can wait. Set them in Goals when you want. Studied some lessons already? Mark them in the Library.</p>
    </div>`);
}

export function mount(root) {
  if (root.__njStartBound) return;
  root.__njStartBound = true;
  on(root, 'submit', '[data-start]', (e, el) => {
    e.preventDefault();
    const picked = el.querySelector('input[name="pick"]:checked');
    const pick = picked ? picked.value : 'zero';
    store.startStudy(pick);
    if (pick === 'own') { router.go('/study/new'); return; }
    const first = store.homeLesson();
    router.go(first ? '/study/run/' + first.id : '/study');
  });
}
