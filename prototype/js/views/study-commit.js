/* ============================================================================
   HabitCrafts — views/study-commit.js
   WHEN WILL YOU DO THE NEXT ONE?  #/study/commit/:deck                [E4]

   An implementation intention: a cue, a time and a place, chosen by the
   student and shown back to them as one sentence before they save it. Saying
   when and where is what turns "I should study" into something that happens;
   a reminder on its own does much less.

   THE CUE LIST ENDS WITH THE SCROLL. "When I pick up my phone to scroll" ties
   the lesson to the exact moment the evening usually goes, instead of to a
   clock time the phone will win. It is offered, not selected by default:
   naming your own weak moment has to be the student's choice.

   It is saved as an ordinary habit (store.commitToStudy), so the study streak
   and the fading reminders come from the habit layer for free.
   ========================================================================= */

import * as store from '../store.js';
import * as router from '../router.js';
import { flag } from '../config.js';
import { html, icon, on } from '../ui.js';

export const meta = {
  title: 'Pick a time',
  nav: 'study',
  level: 1,
};

let draft = null;

function ensureDraft(deck) {
  if (draft && draft.deckId === deck.id) return draft;
  const h = store.deckHabit(deck);
  const c = store.studyChoices();
  draft = { deckId: deck.id, cue: c.cues[0], place: c.places[0], time: h ? h.time : c.times[1] };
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

export function sentence(d, course) {
  const place = d.place === 'Wherever I am' ? '' : ', ' + d.place.toLowerCase();
  return d.cue + place + ', around ' + d.time + ', I will do one ' + course + ' lesson.';
}

export function render(params) {
  if (!flag('studyReminders')) return String(html`<div class="page"><div class="empty-state">
    <p class="empty-state__title">Study times are off in this configuration</p></div></div>`);
  const deck = store.deckById(params.deck);
  if (!deck) return String(html`<div class="page"><div class="empty-state">
    <p class="empty-state__title">That sheet is not here</p>
    <a class="btn btn--primary" href="#/study">Back to tonight</a></div></div>`);
  const d = ensureDraft(deck);
  const c = store.studyChoices();
  const editing = !!store.deckHabit(deck);

  return String(html`
    <div class="page page--read">
      <a class="page-back" href="#/study">${icon('arrow-back', 'icon--sm')} Tonight</a>
      <header class="page-head">
        <div class="page-head__text">
          <h1 class="t-h1">When will you do the next one?</h1>
          <p class="page-head__sub t-body">
            Pick the moment, not just the hour. People who decide when and where
            follow through far more often than people who just mean to.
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
          <p class="t-label t-muted">Your plan</p>
          <p class="commit-sentence__text">${sentence(d, deck.course)}</p>
          <p class="t-body-sm t-muted">
            We will remind you twice at first, then less, then only if you have
            not started. The reminder will say this sentence back to you.
          </p>
        </section>

        <div class="source-actions">
          <button class="btn btn--primary" type="button" data-save>${editing ? 'Save changes' : 'That is my plan'}</button>
          <a class="btn btn--ghost" href="#/study">Not now</a>
        </div>
      </div>
    </div>`);
}

export function mount(root, params) {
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
    store.commitToStudy(params.deck, draft);
    draft = null;
    router.go('/study');
  });
}
