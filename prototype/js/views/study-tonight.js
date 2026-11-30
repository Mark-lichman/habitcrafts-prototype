/* ============================================================================
   HabitCrafts — views/study-tonight.js
   THE STUDENT'S FRONT DOOR.  #/study                                   [E4]

   ONE QUESTION: what do I do tonight, and how long will it take? A student
   opens this in the same thumb motion that opens a feed, so the screen has to
   answer before the feed would have loaded. One loud object (the hero) says
   what is next and how many minutes it costs. Everything else is quiet.

   A FINISH LINE, NOT A FEED. Tonight's work is a short, capped list with a
   total in minutes. When it is done the hero says so and tells the student to
   close the app. There is never a "keep going" here. The thing this product is
   competing with has no bottom; this screen always has one.

   Four states, in the order a new student meets them:
     · no study time yet       → "When will you study?" (study-commit.js)
     · a time, no sheet yet    → the habit, then bring a study sheet
     · tonight has work left   → the hero, the list, the plan
     · tonight is done         → the hero says close the app

   The habit comes first on purpose: the lessons fill a moment the student
   already chose, rather than the moment being an afterthought to the content.
   ========================================================================= */

import * as store from '../store.js';
import { flag } from '../config.js';
import { html, icon, on, cls, plural } from '../ui.js';
import * as when from './study-commit.js';
import { movesPanel } from './study-quest.js';
import { today } from '../data.js';

export const meta = {
  title: 'Tonight',
  nav: 'study',
  level: 0,
};

/* --------------------------------------------------------------------------
   SHARED LABELS — exported so the deck and the player say the same words
-------------------------------------------------------------------------- */

export function itemLabel(deck, item) {
  if (item.kind === 'mixed') return 'Mixed review of everything';
  const l = store.deckLesson(deck, item.lessonId);
  const n = store.deckLessons(deck).indexOf(l) + 1;
  return item.kind === 'learn'
    ? 'Lesson ' + n + ': ' + l.title
    : 'Quick review: ' + l.title;
}

export function itemKey(item) {
  return item.kind === 'mixed' ? 'mixed' : item.kind + '-' + item.lessonId;
}

export function kindWord(item) {
  return item.kind === 'learn' ? 'New lesson' : item.kind === 'review' ? 'Review' : 'Mixed review';
}

/* --------------------------------------------------------------------------
   PIECES
-------------------------------------------------------------------------- */

function noDeck(habit) {
  return html`
    <div class="page">
      <header class="page-head">
        <div class="page-head__text">
          <h1 class="t-h1">What's your next exam?</h1>
          <p class="page-head__sub t-body">
            Bring your study sheet, whether a teacher handed it out or you made it
            yourself. It becomes lessons short enough to fit your study time, and a
            plan that runs to the exam.
          </p>
        </div>
      </header>
      ${habitPanel(habit, null)}
      <div class="empty-state">
        <svg class="illus" viewBox="0 0 120 120" role="img" aria-label="A single study sheet">
          <ellipse class="illus__ground" cx="60" cy="104" rx="30" ry="7"/>
          <path class="illus__shape" d="M36 18h36l14 14v68H36z"/>
          <path class="illus__line" d="M72 18v14h14"/>
          <path class="illus__line" d="M46 50h30M46 62h30M46 74h20"/>
          <g class="illus__drift"><circle class="illus__accent illus__accent--gold" cx="84" cy="84" r="6"/></g>
        </svg>
        <p class="empty-state__title">One sheet is enough</p>
        <p class="empty-state__body t-body">Your own notes or a teacher's handout. A photo or a PDF works.</p>
        <a class="btn btn--primary" href="#/study/new">Bring a study sheet</a>
      </div>
    </div>`;
}

function hero(deck, tonight, habit) {
  if (!tonight) {
    return html`
      <section class="hero study-hero" aria-labelledby="tonight-h">
        <p class="hero__label t-label">Tonight</p>
        <h2 id="tonight-h" class="study-hero__title">Nothing planned</h2>
        <p class="hero__body t-body">The exam date has passed. Bring your next sheet when you have it.</p>
        <a class="btn btn--gold" href="#/study/new">Bring a study sheet</a>
      </section>`;
  }

  if (tonight.done) {
    return html`
      <section class="hero study-hero" aria-labelledby="tonight-h">
        <p class="hero__label t-label">Tonight</p>
        <h2 id="tonight-h" class="study-hero__title">Done. Close the app.</h2>
        <p class="hero__body t-body">
          ${plural(tonight.minutesTotal, 'minute')} and you are finished for today.
          Nothing else is waiting here.
        </p>
        ${habit
          ? html`<p class="hero__body t-body-sm">Tomorrow: ${habit.prompt || 'your usual time'}, around ${habit.time}.</p>`
          : html`<a class="btn btn--gold" href="#/study/when">Pick a time for tomorrow</a>`}
      </section>`;
  }

  const n = tonight.next;
  return html`
    <section class="hero study-hero" aria-labelledby="tonight-h">
      <p class="hero__label t-label">Tonight · ${plural(tonight.minutesLeft, 'minute')}, then you are done</p>
      <h2 id="tonight-h" class="study-hero__title">${itemLabel(deck, n)}</h2>
      <p class="hero__body t-body-sm">
        ${habit
          ? html`${icon('clock', 'icon--sm')} ${habit.prompt || 'Tonight'}, around ${habit.time}`
          : 'You have not picked a time yet. Start now, or pick one after.'}
      </p>
      <a class="btn btn--gold study-hero__go" href="#/study/play/${deck.id}/${itemKey(n)}">
        ${icon('play', 'icon--sm')} Start, ${plural(n.minutes, 'min', '')}
      </a>
    </section>`;
}

function tonightList(deck, tonight) {
  if (!tonight || tonight.day.items.length < 2) return '';
  return html`
    <section class="card study-panel" aria-labelledby="list-h">
      <h2 id="list-h" class="t-label">All of tonight</h2>
      <ol class="study-items">
        ${tonight.day.items.map((it) => html`
          <li class="${cls('study-item', it.done && 'is-done')}">
            <span class="study-item__mark" aria-hidden="true">${it.done ? icon('tick', 'icon--sm') : ''}</span>
            <span class="study-item__text">
              <span class="t-body">${itemLabel(deck, it)}</span>
              <span class="t-body-sm t-muted">${kindWord(it)} · ${plural(it.minutes, 'min', '')}${it.done ? ' · done' : ''}</span>
            </span>
          </li>`)}
      </ol>
      <p class="t-body-sm t-muted">Never more than two reviews a night, however far behind you are.</p>
    </section>`;
}

/* The plan as a strip of days to the exam. Dots, not numbers: it is ambient. */
export function planStrip(deck) {
  const plan = store.studyPlan(deck);
  return html`
    <ol class="plan-strip" aria-label="Your plan to the exam">
      ${plan.map((d) => {
        const done = d.items.length && d.items.every((x) => x.done);
        const label = d.date.toLocaleDateString('en-US', { weekday: 'short' });
        return html`
          <li class="${cls('plan-day', d.isToday && 'is-today', done && 'is-done', d.isEve && 'is-eve')}"
              aria-label="${label}: ${d.items.length ? d.items.length + ' things' : 'nothing'}${done ? ', done' : ''}">
            <span class="plan-day__dots" aria-hidden="true">
              ${d.items.map((x) => html`<span class="${cls('plan-dot', 'plan-dot--' + x.kind, x.done && 'is-done')}"></span>`)}
            </span>
            <span class="plan-day__label">${d.isToday ? 'Today' : label}</span>
          </li>`;
      })}
      <li class="plan-day plan-day--exam" aria-label="Exam day">
        <span class="plan-day__dots" aria-hidden="true">${icon('target', 'icon--sm')}</span>
        <span class="plan-day__label">Exam</span>
      </li>
    </ol>
    <p class="plan-legend" aria-hidden="true">
      <span><span class="plan-dot plan-dot--learn"></span>New lesson</span>
      <span><span class="plan-dot plan-dot--review"></span>Review</span>
      <span><span class="plan-dot plan-dot--mixed"></span>Mixed</span>
      <span><span class="plan-dot plan-dot--learn is-done"></span>Done</span>
    </p>`;
}

/* The study habit: the sentence the student chose, how many nights in a row,
   and the reminders, which fade off that streak. Shown on both the no-sheet
   state and the full Tonight, so the habit is always the frame. */
function habitPanel(habit, deck) {
  if (!habit) return '';
  const streak = store.streakOf(habit);
  const r = deck ? store.reminderPlan(deck) : null;
  const note = deck ? store.studyNotification(deck) : null;
  return html`
    <section class="card study-panel" aria-labelledby="habit-h">
      <h2 id="habit-h" class="t-label">Your study habit</h2>
      <p class="study-habit__sentence">${cap(habit.prompt)}, around ${habit.time}, I do one short lesson.</p>
      <p class="t-body-sm t-muted">
        ${streak ? 'Kept ' + plural(streak, 'night') + ' in a row.' : 'Not started yet. Tonight is the first.'}
      </p>
      ${r ? html`
        <ul class="study-when" aria-label="Reminders: ${r.label}">
          ${r.when.map((w) => html`<li class="t-body-sm">${icon('bell', 'icon--sm')} ${w}</li>`)}
        </ul>
        <p class="t-body-sm t-muted">
          Reminders get quieter as this becomes yours: three nights in a row drops
          to one, a week drops to only if you have not started.
        </p>` : ''}
      <div class="study-panel__actions">
        ${note ? html`
          <button class="btn btn--ghost btn--sm" type="button" data-preview-note>
            Preview tonight's reminder
          </button>` : ''}
        <a class="btn btn--ghost btn--sm" href="#/study/when">Change the time</a>
      </div>
    </section>`;
}

function cap(s) { return s ? s.charAt(0).toUpperCase() + s.slice(1) : 'Tonight'; }

function groupPanel(deck) {
  const g = store.studyGroupForDeck(deck);
  if (!g) return '';
  const finished = g.finishedToday.map((p) => store.studyPerson(p).name);
  if (store.studiedToday(deck)) finished.push('you');
  return html`
    <section class="card study-panel" aria-labelledby="grp-h">
      <h2 id="grp-h" class="t-label">${g.name}</h2>
      <p class="t-body">${g.session.day} at ${g.session.time} · ${plural(g.session.going.length, 'person', '')} going</p>
      <p class="t-body-sm t-muted">
        ${finished.length ? finished.join(', ') + ' finished today\'s lesson.' : 'Nobody has studied yet today.'}
      </p>
      <a class="text-link" href="#/study/group/${g.id}">
        ${g.joined ? 'Open the group' : 'See the group'} ${icon('arrow', 'icon--sm')}
      </a>
    </section>`;
}

/* The mock notification. Prototype only: a real one is a push from the OS.
   It drops in at the top of the frame so a reviewer can read what the student
   would see on the lock screen. */
function notification(deck) {
  const note = store.studyNotification(deck);
  if (!note) return '';
  return html`
    <div class="study-note" data-note hidden role="status">
      <span class="study-note__app" aria-hidden="true">${icon('leaf', 'icon--sm')}</span>
      <span class="study-note__text">
        <strong>${note.title}</strong>
        <span>${note.body}</span>
      </span>
      <button class="icon-btn" type="button" aria-label="Dismiss" data-close-note>${icon('close', 'icon--sm')}</button>
    </div>`;
}

/* The daily Japanese lesson, for a learner with a goal and no exam sheet.
   The hero never names the goal. Once the lesson is done, the goal panel
   shows what it moved (movesPanel). */
function goalTonight(habit) {
  const quest = store.quests()[0];
  if (!quest) return null;
  const done = store.goalLessonToday();
  const l = store.goalLesson(quest);
  if (!done && !l.cards.length) return null;
  const practice = l.cards.filter((c) => !c.check && !c.teach && !(c.format === 'p' && l.cards.some((t) => t.teach && t.jp === c.jp)));
  const words = practice.filter((c) => c.kind === 'word').length;
  const pats = practice.filter((c) => c.kind === 'pattern').length;
  const checks = l.cards.filter((c) => c.check).length;
  const parts = [];
  if (words) parts.push(plural(words, 'word'));
  if (pats) parts.push(plural(pats, 'pattern'));
  if (l.fresh) parts.push(l.fresh + ' new');
  if (checks) parts.push(plural(checks, 'surprise check'));
  const hero = done ? html`
      <section class="hero study-hero" aria-labelledby="tonight-h">
        <p class="hero__label t-label">Tonight</p>
        <h2 id="tonight-h" class="study-hero__title">Done. Close the app.</h2>
        <p class="hero__body t-body">${done.right} of ${done.cards} right. Nothing else is waiting here.</p>
        ${habit ? html`<p class="hero__body t-body-sm">Tomorrow: ${habit.prompt || 'your usual time'}, around ${habit.time}.</p>` : ''}
      </section>` : html`
      <section class="hero study-hero" aria-labelledby="tonight-h">
        <p class="hero__label t-label">Tonight · ${plural(l.minutes, 'minute')}, then you are done</p>
        <h2 id="tonight-h" class="study-hero__title">Japanese: ${parts.join(', ')}</h2>
        <p class="hero__body t-body-sm">${habit
          ? html`${icon('clock', 'icon--sm')} ${habit.prompt || 'Tonight'}, around ${habit.time}`
          : 'You have not picked a time yet. Start now, or pick one after.'}</p>
        <a class="btn btn--gold study-hero__go" href="#/study/lesson">${icon('play', 'icon--sm')} Start, ${plural(l.minutes, 'min', '')}</a>
      </section>`;
  return html`
    <div class="page page--study">
      <header class="page-head">
        <div class="page-head__text">
          <h1 class="t-h1">Tonight</h1>
          <p class="page-head__sub t-body">${today().toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric' })}</p>
        </div>
      </header>
      <div class="study-split">
        <div class="study-split__main">
          ${hero}
          ${done ? movesPanel() : ''}
        </div>
        <aside class="study-split__rail">
          ${habitPanel(habit, null)}
          <section class="card study-panel" aria-labelledby="exam-h">
            <h2 id="exam-h" class="t-label">Have an exam?</h2>
            <p class="t-body-sm t-muted">Bring the study sheet. It gets its own lessons and plan.</p>
            <a class="btn btn--ghost btn--sm" href="#/study/new">Bring a study sheet</a>
          </section>
        </aside>
      </div>
    </div>`;
}

/* --------------------------------------------------------------------------
   RENDER
-------------------------------------------------------------------------- */

export function render() {
  if (!flag('studySheet')) return String(unavailable());
  const habit = store.studyHabit();
  if (!habit && flag('studyReminders')) return when.render({}, true);
  const deck = store.activeDeck();
  if (!deck) return String(goalTonight(habit) || noDeck(habit));

  const tonight = store.studyTonight(deck);
  const days = store.daysToExam(deck);
  const m = store.deckMastery(deck);

  return String(html`
    <div class="page page--study">
      ${notification(deck)}
      <header class="page-head">
        <div class="page-head__text">
          <h1 class="t-h1">${deck.course} exam in ${plural(days, 'day')}</h1>
          <p class="page-head__sub t-body">${deck.title}</p>
        </div>
      </header>

      <div class="study-split">
        <div class="study-split__main">
          ${hero(deck, tonight, habit)}
          ${tonightList(deck, tonight)}
        </div>

        <aside class="study-split__rail">
          <section class="card study-panel" aria-labelledby="plan-h">
            <h2 id="plan-h" class="t-label">Your plan</h2>
            ${planStrip(deck)}
            <p class="t-body-sm t-muted">${m.learned} of ${m.of} lessons learned. Reviews are spaced out so they stick.</p>
            <a class="text-link" href="#/study/deck/${deck.id}">See every lesson ${icon('arrow', 'icon--sm')}</a>
          </section>
          ${habitPanel(habit, deck)}
          ${groupPanel(deck)}
        </aside>
      </div>
    </div>`);
}

function unavailable() {
  return html`
    <div class="page">
      <div class="empty-state">
        <p class="empty-state__title">Study belongs to the student product</p>
        <p class="empty-state__body t-body">
          Switch to <strong>E4 · Students</strong> at the top of the screen to see it.
        </p>
        <a class="btn btn--primary" href="#/home">Back to today</a>
      </div>
    </div>`;
}

/* --------------------------------------------------------------------------
   MOUNT — the notification preview is shown imperatively, so opening it does
   not re-render the screen underneath.
-------------------------------------------------------------------------- */

let noteTimer = null;

export function mount(root) {
  /* Before a study time exists this screen IS the "when will you study?"
     screen, so it borrows that view's handlers. Saving navigates away, so the
     two sets of handlers never share a root. */
  if (!store.studyHabit() && flag('studyReminders')) return when.mount(root);
  /* Bound once per root (see create.js): mount() runs again on every refresh. */
  if (!root.__hcStudyTonightBound) {
    root.__hcStudyTonightBound = true;
    const note = () => root.querySelector('[data-note]');
    on(root, 'click', '[data-preview-note]', () => {
      const n = note();
      if (!n) return;
      n.hidden = false;
      clearTimeout(noteTimer);
      noteTimer = setTimeout(() => { const m = note(); if (m) m.hidden = true; }, 6000);
    });
    on(root, 'click', '[data-close-note]', () => {
      const n = note();
      if (n) n.hidden = true;
      clearTimeout(noteTimer);
    });
  }
  return function destroy() { clearTimeout(noteTimer); };
}
