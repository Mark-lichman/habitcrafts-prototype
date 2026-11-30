/* ============================================================================
   HabitCrafts — views/study-commit.js
   WHEN WILL YOU STUDY?  #/study/when                                   [E4]

   THE FIRST QUESTION, NOT THE LAST. The student picks the moment before they
   bring any material. The habit is the frame and the lessons fill it: a
   student who has decided "after dinner, at my desk" has already done the hard
   part, and a sheet uploaded into that decision has somewhere to go. Asking
   after the first lesson, as the first build did, made the time an
   afterthought to the content.

   An implementation intention: a cue, a time and a place, shown back as one
   sentence before saving. Saying when and where is what turns "I should
   study" into something that happens; a reminder on its own does much less.

   THE CUE LIST ENDS WITH THE SCROLL. "When I pick up my phone to scroll" ties
   the lesson to the exact moment the evening usually goes. It is offered, not
   selected by default: naming your own weak moment is the student's choice.

   Saved as ONE ordinary habit (store.setStudyTime). Every deck's sessions
   check it in, so the streak and the fading reminders come from the habit
   layer for free. Also rendered by study-tonight.js as the front door when no
   study time exists yet.
   ========================================================================= */

import * as store from '../store.js';
import * as router from '../router.js';
import { flag } from '../config.js';
import { html, icon, on } from '../ui.js';

export const meta = {
  title: 'When will you study?',
  nav: 'study',
  level: 1,
};

let draft = null;

function ensureDraft() {
  if (draft) return draft;
  const h = store.studyHabit();
  const c = store.studyChoices();
  draft = { cue: c.cues[0], place: c.places[0], time: h ? h.time : c.times[1] };
  return draft;
}

function chips(name, values, current) {
  return html`
    <div class="chip-row" role="group" aria-labelledby="${name}-h">
      ${values.map((v) => html`
        <button class="chip" type="button" data-pick="${name}" data-value="${v}"
                aria-pressed="${v === current ? 'true' : 'false'}">${v}</button>`)}
    </div>`;
}

export function sentence(d) {
  const place = d.place === 'Wherever I am' ? '' : ', ' + d.place.toLowerCase();
  return d.cue + place + ', around ' + d.time + ', I will do one short lesson.';
}

/** `asFrontDoor`: rendered as #/study itself, so there is no back link and
    the heading speaks to someone who has not started. */
export function render(params, asFrontDoor) {
  if (!flag('studyReminders')) return String(html`<div class="page"><div class="empty-state">
    <p class="empty-state__title">Study times are off in this configuration</p></div></div>`);
  const d = ensureDraft();
  const c = store.studyChoices();
  const editing = !!store.studyHabit();

  return String(html`
    <div class="page page--read">
      ${asFrontDoor ? '' : html`<a class="page-back" href="#/study">${icon('arrow-back', 'icon--sm')} Tonight</a>`}
      <header class="page-head">
        <div class="page-head__text">
          <h1 class="t-h1">${editing ? 'Change your study time' : 'When will you study?'}</h1>
          <p class="page-head__sub t-body">
            Start with the moment, not the material. Pick when and where, then
            bring your study sheet. Your lessons will be short enough to fit.
          </p>
        </div>
      </header>

      <div class="study-commit">
        <section aria-labelledby="cue-h">
          <h2 id="cue-h" class="t-label">When</h2>
          ${chips('cue', c.cues, d.cue)}
        </section>
        <section aria-labelledby="time-h">
          <h2 id="time-h" class="t-label">Around</h2>
          ${chips('time', c.times, d.time)}
        </section>
        <section aria-labelledby="place-h">
          <h2 id="place-h" class="t-label">Where</h2>
          ${chips('place', c.places, d.place)}
        </section>

        <section class="card study-panel commit-sentence" aria-live="polite">
          <p class="t-label t-muted">Your study habit</p>
          <p class="commit-sentence__text">${sentence(d)}</p>
          <p class="t-body-sm t-muted">
            People who decide when and where follow through far more often than
            people who just mean to. We remind you twice at first, then less, then
            only if you have not started, and the reminder says this back to you.
          </p>
        </section>

        <div class="source-actions">
          <button class="btn btn--primary" type="button" data-save>
            ${editing ? 'Save changes' : 'That is my study time'}
          </button>
          ${asFrontDoor ? '' : html`<a class="btn btn--ghost" href="#/study">Not now</a>`}
        </div>
      </div>
    </div>`);
}

export function mount(root) {
  /* Bound once per root (see create.js): mount() runs again on every refresh. */
  if (root.__hcStudyCommitBound) return;
  root.__hcStudyCommitBound = true;
  on(root, 'click', '[data-pick]', (e, el) => {
    if (!draft) return;
    draft[el.getAttribute('data-pick')] = el.getAttribute('data-value');
    router.refresh();
  });
  on(root, 'click', '[data-save]', () => {
    if (!draft) return;
    const first = !store.studyHabit();
    store.setStudyTime(draft);
    draft = null;
    /* First time: the habit exists, now give it something to hold. */
    /* A learner with a goal has a lesson tonight already: go there, not to the sheet upload. */
    router.go(first && !store.activeDeck() && !store.goalLesson().cards.length ? '/study/new' : '/study');
  });
}
