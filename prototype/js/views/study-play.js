/* ============================================================================
   HabitCrafts — views/study-play.js
   THE LESSON PLAYER.  #/study/play/:deck/:item                         [E4]

   item: 'learn-L2' · 'review-L1' · 'mixed'

   IT SCROLLS LIKE A FEED AND ENDS LIKE A BOOK. Cards are full height and snap
   vertically, so the gesture is the one the student's thumb already knows.
   But the feed is finite and the count is always on screen ("3 of 6"), and the
   next card does not exist until this one is done: a question has to be
   answered, an answer has to be graded. Then the last card says stop.

   MOSTLY QUESTIONS. A learn session is one or two idea cards and four or five
   questions; a review is questions only; a mixed review interleaves questions
   from every lesson so far.

   NO CELEBRATION INSIDE THE LESSON. A right answer gets one word and a colour.
   The done card is calm and tells the student what is left tonight, which is
   usually nothing. Celebration lives on the done state, not on every tap.

   FOCUS MODE. `chrome: false` removes the navigation, so there is nowhere to
   wander off to mid-lesson. The close button is always in the corner.

   ------------------------------------------------------------------------
   STATE AND RE-RENDERING
   ------------------------------------------------------------------------
   The session is module state, not store state: a half-finished lesson is not
   data. `render()` draws the whole session from that state, so any re-render
   (an interaction, or a store commit) produces the same screen. `mount()`
   restores the scroll position and plays only the card that was just
   revealed; cards already passed draw their diagrams still.
   ========================================================================= */

import * as store from '../store.js';
import * as router from '../router.js';
import { flag } from '../config.js';
import { html, icon, on, cls, plural } from '../ui.js';
import { itemLabel, itemKey } from './study-tonight.js';
import * as anims from './study-anims.js';

export const meta = {
  title: 'Lesson',
  nav: null,
  level: 1,
  chrome: false,
};

let session = null;

function parseItem(item) {
  if (item === 'mixed') return { kind: 'mixed', lessonId: null };
  const [kind, lessonId] = item.split('-');
  return { kind, lessonId };
}

function ensureSession(params) {
  const key = params.deck + '/' + params.item;
  if (session && session.key === key) return session;
  const deck = store.deckById(params.deck);
  if (!deck) return null;
  const { kind, lessonId } = parseItem(params.item);
  session = {
    key, deckId: deck.id, kind, lessonId,
    cards: store.sessionCards(deck, kind, lessonId),
    at: 0,              /* index of the furthest revealed card */
    answers: {},        /* idx → { picked } for checks, { shown, grade } for recalls */
    finished: false,
    recorded: null,     /* { right, of } once the attempt is saved */
    scrollTop: 0,
    fresh: true,        /* play the current card's animation on the next mount */
  };
  return session;
}

const isQ = (c) => c.kind === 'check' || c.kind === 'recall';

function score(s) {
  let right = 0;
  let of = 0;
  s.cards.forEach((c, i) => {
    if (!isQ(c)) return;
    of++;
    const a = s.answers[i];
    if (!a) return;
    if (c.kind === 'check' && a.picked === c.correct) right++;
    if (c.kind === 'recall' && a.grade === 'got') right++;
  });
  return { right, of };
}

/* --------------------------------------------------------------------------
   CARDS
-------------------------------------------------------------------------- */

function provenance(deck, c) {
  const sheet = store.sheetById(deck.sheetId);
  const text = sheet && sheet.lines[c.line - 1];
  if (!text) return '';
  return html`<p class="pcard__line">${icon('doc', 'icon--sm')}<span>Your sheet, line ${c.line}: ${text}</span></p>`;
}

function kicker(deck, s, c) {
  const word = c.kind === 'idea' ? 'The idea' : c.kind === 'anim' ? 'Watch' : c.kind === 'check' ? 'Question' : 'Recall';
  const where = s.kind === 'mixed' ? 'Mixed review' : store.deckLesson(deck, s.lessonId).title;
  return html`<p class="pcard__kicker t-label">${where} · ${word}</p>`;
}

function nextBtn(s, i) {
  if (i !== s.at || s.finished) return '';
  const last = i === s.cards.length - 1;
  return html`<div class="pcard__actions">
    <button class="btn btn--primary" type="button" data-next>${last ? 'Finish' : 'Next'} ${icon('chevron', 'icon--sm')}</button>
  </div>`;
}

function card(deck, s, c, i) {
  const a = s.answers[i] || {};
  let body;

  if (c.kind === 'idea') {
    body = html`
      <h2 class="pcard__title">${c.title}</h2>
      <p class="pcard__body">${c.body}</p>
      ${nextBtn(s, i)}`;
  } else if (c.kind === 'anim') {
    body = html`
      <h2 class="pcard__title">${c.title}</h2>
      <div class="pcard__anim" data-anim="${c.anim}">${anims.markup(c.anim)}</div>
      <p class="pcard__body">${c.caption}</p>
      <div class="pcard__actions">
        <button class="btn btn--ghost btn--sm" type="button" data-replay>Play again</button>
        ${i === s.at && !s.finished
          ? html`<button class="btn btn--primary" type="button" data-next>Next ${icon('chevron', 'icon--sm')}</button>` : ''}
      </div>`;
  } else if (c.kind === 'check') {
    const answered = a.picked != null;
    body = html`
      <h2 class="pcard__title">${c.prompt}</h2>
      <div class="pcard__options" role="group" aria-label="Choose one">
        ${c.options.map((o, k) => html`
          <button class="${cls('opt', answered && k === c.correct && 'is-right', answered && k === a.picked && k !== c.correct && 'is-wrong')}"
                  type="button" data-opt="${k}" ${answered ? 'disabled' : ''}
                  aria-pressed="${answered && k === a.picked ? 'true' : 'false'}">${o}</button>`)}
      </div>
      ${answered ? html`
        <p class="${cls('pcard__verdict', a.picked === c.correct ? 'is-right' : 'is-wrong')}" role="status">
          ${a.picked === c.correct ? 'Right.' : 'Not quite. It is: ' + c.options[c.correct] + '.'}
        </p>
        ${nextBtn(s, i)}` : ''}`;
  } else {
    body = html`
      <h2 class="pcard__title">${c.prompt}</h2>
      ${a.shown ? html`
        <div class="pcard__answer" role="status">
          <p class="t-label t-muted">Answer</p>
          <p class="pcard__body">${c.answer}</p>
        </div>
        ${a.grade ? html`
          <p class="${cls('pcard__verdict', a.grade === 'got' ? 'is-right' : 'is-wrong')}">
            ${a.grade === 'got' ? 'Got it.' : 'Not yet. It will come back in a review.'}
          </p>
          ${nextBtn(s, i)}` : html`
          <div class="pcard__grade" role="group" aria-label="Did you get it?">
            <button class="btn btn--secondary" type="button" data-grade="not">Not yet</button>
            <button class="btn btn--primary" type="button" data-grade="got">Got it</button>
          </div>`}` : html`
        <p class="pcard__body t-muted">Say it in your head first. Then check.</p>
        <div class="pcard__actions">
          <button class="btn btn--primary" type="button" data-show>Show answer</button>
        </div>`}`;
  }

  return html`
    <li class="${cls('pcard', 'pcard--' + c.kind)}" data-card="${i}" ${i > s.at ? 'hidden' : ''}>
      <div class="pcard__inner">
        ${kicker(deck, s, c)}
        ${body}
        ${provenance(deck, c)}
      </div>
    </li>`;
}

function doneCard(deck, s) {
  if (!s.finished) return html`<li class="pcard pcard--done" data-card="done" hidden></li>`;
  const sc = s.recorded || score(s);
  const tonight = store.studyTonight(deck);
  const next = tonight && tonight.next;
  const habit = store.deckHabit(deck);
  const missed = sc.of - sc.right;

  let actions;
  if (next) {
    actions = html`
      <p class="pcard__body">One more thing tonight: ${itemLabel(deck, next).toLowerCase()}, ${plural(next.minutes, 'minute')}.</p>
      <div class="pcard__actions">
        <a class="btn btn--ghost" href="#/study">Stop here</a>
        <a class="btn btn--primary" href="#/study/play/${deck.id}/${itemKey(next)}">Keep going</a>
      </div>`;
  } else if (!habit) {
    actions = html`
      <p class="pcard__body">That is everything for tonight. One last thing: when will you do the next one?</p>
      <div class="pcard__actions">
        <a class="btn btn--primary" href="#/study/when">Pick a time for tomorrow</a>
      </div>`;
  } else {
    actions = html`
      <p class="pcard__body">That is everything for tonight. Close the app. See you tomorrow: ${habit.prompt ? habit.prompt.charAt(0).toUpperCase() + habit.prompt.slice(1) : 'same time'}.</p>
      <div class="pcard__actions">
        <a class="btn btn--primary" href="#/study">Done</a>
      </div>`;
  }

  return html`
    <li class="pcard pcard--done" data-card="done">
      <div class="pcard__inner">
        <svg class="illus" viewBox="0 0 120 120" role="img" aria-label="A closed book resting on a stone">
          <ellipse class="illus__ground" cx="60" cy="98" rx="34" ry="9"/>
          <rect class="illus__shape" x="32" y="62" width="56" height="26" rx="3"/>
          <path class="illus__line" d="M32 70h56"/>
          <g class="illus__drift"><circle class="illus__accent illus__accent--gold" cx="60" cy="44" r="6"/></g>
        </svg>
        <h2 class="pcard__title">Done. ${sc.right} of ${sc.of} right.</h2>
        ${habit ? html`
          <p class="chip chip--sage study-kept">
            ${icon('tick', 'icon--sm')}
            <span>Study habit kept${store.streakOf(habit) > 1 ? ', ' + store.streakOf(habit) + ' nights in a row' : ''}. ${habit.celebration}</span>
          </p>` : ''}
        ${missed ? html`<p class="pcard__body t-muted">${missed === 1 ? 'The one you missed comes' : 'The ' + missed + ' you missed come'} back in a review.</p>` : ''}
        ${actions}
      </div>
    </li>`;
}

/* --------------------------------------------------------------------------
   RENDER
-------------------------------------------------------------------------- */

export function render(params) {
  if (!flag('microLessons')) return String(html`<div class="page"><div class="empty-state">
    <p class="empty-state__title">Lessons are off in this configuration</p>
    <a class="btn btn--primary" href="#/home">Back</a></div></div>`);
  const s = ensureSession(params);
  const deck = s && store.deckById(s.deckId);
  if (!s || !deck || !s.cards.length) {
    return String(html`<div class="page"><div class="empty-state">
      <p class="empty-state__title">That lesson is not here</p>
      <a class="btn btn--primary" href="#/study">Back to tonight</a></div></div>`);
  }
  const total = s.cards.length;
  const shown = s.finished ? total : s.at + 1;
  const title = s.kind === 'mixed' ? 'Mixed review'
    : (s.kind === 'learn' ? '' : 'Review: ') + store.deckLesson(deck, s.lessonId).title;

  return String(html`
    <div class="player" data-player>
      <header class="player__bar">
        <a class="icon-btn" href="#/study" aria-label="Close the lesson" data-close>${icon('close')}</a>
        <div class="player__meta">
          <p class="player__title t-label">${title}</p>
          <div class="player__progress" role="progressbar" aria-label="Lesson progress"
               aria-valuemin="0" aria-valuemax="${total}" aria-valuenow="${shown}">
            ${s.cards.map((_, i) => html`<span class="${cls('player__seg', i < shown && 'is-on')}"></span>`)}
          </div>
        </div>
        <span class="player__count t-label">${s.finished ? 'Done' : shown + ' of ' + total}</span>
      </header>
      <ol class="player__feed" data-feed>
        ${s.cards.map((c, i) => card(deck, s, c, i))}
        ${doneCard(deck, s)}
      </ol>
    </div>`);
}

/* --------------------------------------------------------------------------
   MOUNT
-------------------------------------------------------------------------- */

export function mount(root, params) {
  if (!session || !root.querySelector('[data-player]')) return;
  const s = session;
  const feed = root.querySelector('[data-feed]');
  const reduced = !!(window.HC && window.HC.reducedMotion && window.HC.reducedMotion());
  const cancels = [];

  /* Restore where the student was, then bring the newest card into view. */
  feed.scrollTop = s.scrollTop;
  const target = s.finished ? feed.querySelector('[data-card="done"]') : feed.querySelector('[data-card="' + s.at + '"]');
  if (target && s.fresh) {
    requestAnimationFrame(() => target.scrollIntoView({ behavior: reduced ? 'auto' : 'smooth', block: 'start' }));
  }

  /* Diagrams: the newly revealed one plays; the rest draw still. */
  feed.querySelectorAll('[data-anim]').forEach((el) => {
    const idx = Number(el.closest('[data-card]').getAttribute('data-card'));
    const still = !(s.fresh && idx === s.at && !s.finished);
    cancels.push(anims.play(el, el.getAttribute('data-anim'), { still }));
  });
  s.fresh = false;
  liveCancels = cancels;

  /* Bound ONCE per root, the create.js pattern. router.refresh() calls mount()
     again on the same element after every answer, so unguarded handlers would
     stack, and the oldest copy would read a feed innerHTML had already
     replaced. Every handler re-reads the session and re-queries the DOM. */
  if (!root.__hcStudyPlayBound) {
    root.__hcStudyPlayBound = true;
    bind(root);
  }

  /* Leaving the route ends the session. Coming back to the same lesson later
     starts it fresh rather than dropping the student mid-card. */
  const leave = () => {
    if (!location.hash.startsWith('#/study/play/' + params.deck + '/' + params.item)) session = null;
  };
  window.addEventListener('hashchange', leave);

  return function destroy() {
    cancels.forEach((c) => c && c());
    window.removeEventListener('hashchange', leave);
  };
}

let liveCancels = [];

function bind(root) {
  const cardIndex = (el) => Number(el.closest('[data-card]').getAttribute('data-card'));
  const update = (fresh) => {
    const feed = root.querySelector('[data-feed]');
    if (!session || !feed) return;
    session.scrollTop = feed.scrollTop;
    session.fresh = !!fresh;
    router.refresh();
  };

  const finish = () => {
    const s = session;
    s.finished = true;
    if (s.recorded) { update(true); return; }
    const sc = score(s);
    s.recorded = sc;
    s.scrollTop = root.querySelector('[data-feed]').scrollTop;
    s.fresh = true;
    /* The commit re-renders this view on the next frame, from session state,
       with the done card showing what is left tonight after this one. */
    store.recordAttempt(s.deckId, { kind: s.kind, lessonId: s.lessonId, right: sc.right, of: sc.of });
  };

  on(root, 'click', '[data-next]', () => {
    if (!session) return;
    if (session.at >= session.cards.length - 1) { finish(); return; }
    session.at += 1;
    update(true);
  });

  on(root, 'click', '[data-opt]', (e, el) => {
    const i = cardIndex(el);
    if (!session || session.answers[i]) return;
    session.answers[i] = { picked: Number(el.getAttribute('data-opt')) };
    update(false);
  });

  on(root, 'click', '[data-show]', (e, el) => {
    if (!session) return;
    session.answers[cardIndex(el)] = { shown: true };
    update(false);
  });

  on(root, 'click', '[data-grade]', (e, el) => {
    if (!session) return;
    const i = cardIndex(el);
    session.answers[i] = Object.assign({}, session.answers[i], { grade: el.getAttribute('data-grade') });
    update(false);
  });

  on(root, 'click', '[data-replay]', (e, el) => {
    const box = el.closest('[data-card]').querySelector('[data-anim]');
    if (box) liveCancels.push(anims.play(box, box.getAttribute('data-anim')));
  });
}
