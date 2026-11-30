/* ============================================================================
   HabitCrafts — views/study-lesson.js
   THE DAILY JAPANESE LESSON.  #/study/lesson                            [E4]

   Tonight's cards from store.goalLesson(). The lesson never names the goal:
   it is just tonight's Japanese. The last card shows what the lesson moved on
   the goal (movesPanel), so progress is one glance after the work, never a
   lecture before it.

   One card trains one format:
     pick   see the English, pick the hiragana          (graded by the app)
     hear   hear it, pick the meaning                   (graded by the app)
     say    see the English, say it, then check         (you grade it)
     write  see the English, write it, then check       (you grade it)
   A surprise check looks like any other card, with a small label.
   ========================================================================= */

import * as store from '../store.js';
import * as router from '../router.js';
import { html, icon, on, cls, plural } from '../ui.js';
import { movesPanel } from './study-quest.js';

export const meta = {
  title: 'Tonight\'s lesson',
  nav: null,
  level: 1,
  chrome: false,
};

const FORMAT = {
  p: { word: 'Pick', ask: (c) => 'Which one means "' + c.en + '"?' },
  h: { word: 'Hear', ask: () => 'Listen. What does it mean?' },
  s: { word: 'Say', ask: (c) => 'Say it out loud: "' + c.en + '"' },
  w: { word: 'Write', ask: (c) => 'Write it in hiragana: "' + c.en + '"' },
  t: { word: 'New', ask: () => '' },
};

let session = null;

function ensure() {
  if (session) return session;
  const l = store.goalLesson();
  session = { cards: l.cards, at: 0, answers: l.cards.map(() => null), finished: !!store.goalLessonToday() };
  return session;
}

function speak(text) {
  try {
    const u = new SpeechSynthesisUtterance(text);
    u.lang = 'ja-JP';
    u.rate = 0.8;
    window.speechSynthesis.cancel();
    window.speechSynthesis.speak(u);
  } catch (e) { /* no speech in this browser: the card still works */ }
}

function nextBtn(s, i) {
  if (i !== s.at) return '';
  const last = i === s.cards.length - 1;
  return html`<div class="pcard__actions">
    <button class="btn btn--primary" type="button" data-next>${last ? 'Finish' : 'Next'} ${icon('chevron', 'icon--sm')}</button>
  </div>`;
}

function card(s, c, i) {
  const a = s.answers[i] || {};
  const f = FORMAT[c.format];
  let body;
  if (c.teach) {
    /* A completely new item: teach it before asking anything. No credit. */
    body = html`
      <h2 class="pcard__title gl-jp gl-teach__jp" lang="ja">${c.jp}</h2>
      <p class="pcard__body">${c.kind === 'pattern' ? 'Pattern' : 'Word'}: ${c.en}</p>
      <div class="pcard__actions"><button class="btn btn--secondary" type="button" data-say="${c.jp}">${icon('play', 'icon--sm')} Hear it</button></div>
      <p class="pcard__body t-muted">This one is not on your lesson sheets, so it is new. Listen, say it once, then try it on the next card.</p>
      ${nextBtn(s, i)}`;
  } else if (c.options) {
    const answered = a.picked != null;
    body = html`
      <h2 class="pcard__title">${f.ask(c)}</h2>
      ${c.format === 'h' ? html`
        <div class="pcard__actions"><button class="btn btn--secondary" type="button" data-say="${c.jp}">${icon('play', 'icon--sm')} Play</button></div>` : ''}
      <div class="pcard__options" role="group" aria-label="Choose one">
        ${c.options.map((o, k) => html`
          <button class="${cls('opt', answered && k === c.correct && 'is-right', answered && k === a.picked && k !== c.correct && 'is-wrong')}"
                  type="button" data-opt="${k}" ${answered ? 'disabled' : ''} ${c.format === 'p' ? 'lang="ja"' : ''}
                  aria-pressed="${answered && k === a.picked ? 'true' : 'false'}">${o}</button>`)}
      </div>
      ${answered ? html`
        <p class="${cls('pcard__verdict', a.picked === c.correct ? 'is-right' : 'is-wrong')}" role="status">
          ${a.picked === c.correct ? 'Right.' : 'Not quite.'} <span lang="ja">${c.jp}</span> = ${c.en}.
        </p>
        ${nextBtn(s, i)}` : ''}`;
  } else {
    body = html`
      <h2 class="pcard__title">${f.ask(c)}</h2>
      ${a.shown ? html`
        <div class="pcard__answer" role="status">
          <p class="t-label t-muted">Answer</p>
          <p class="pcard__body gl-jp" lang="ja">${c.jp}</p>
          <button class="btn btn--ghost btn--sm" type="button" data-say="${c.jp}">${icon('play', 'icon--sm')} Hear it</button>
        </div>
        ${a.grade ? html`
          <p class="${cls('pcard__verdict', a.grade === 'got' ? 'is-right' : 'is-wrong')}">
            ${a.grade === 'got' ? 'Got it.' : 'Not yet. It comes back another day.'}
          </p>
          ${nextBtn(s, i)}` : html`
          <div class="pcard__grade" role="group" aria-label="Did you get it without help?">
            <button class="btn btn--secondary" type="button" data-grade="not">Not yet</button>
            <button class="btn btn--primary" type="button" data-grade="got">Got it</button>
          </div>`}` : html`
        <p class="pcard__body t-muted">${c.format === 'w' ? 'On paper or on your keyboard. Then check.' : 'Out loud, before you look. Then check.'}</p>
        <div class="pcard__actions">
          <button class="btn btn--primary" type="button" data-show>Show answer</button>
        </div>`}`;
  }
  return html`
    <li class="${cls('pcard', 'pcard--gl')}" data-card="${i}" ${i > s.at ? 'hidden' : ''}>
      <div class="pcard__inner">
        <p class="pcard__kicker t-label">${c.check ? 'Surprise check' : c.teach ? 'New, not on your sheets' : f.word} · ${c.kind === 'pattern' ? 'Pattern' : 'Word'}</p>
        ${body}
      </div>
    </li>`;
}

function right(c, a) {
  if (c.teach) return null;
  if (!a) return false;
  return c.options ? a.picked === c.correct : a.grade === 'got';
}

function doneCard(s) {
  if (!s.finished) return '';
  const l = store.goalLessonToday();
  const habit = store.studyHabit();
  return html`
    <li class="pcard pcard--done" data-card="done">
      <div class="pcard__inner">
        <h2 class="pcard__title">Done. ${l ? l.right + ' of ' + l.cards + ' right.' : ''}</h2>
        ${habit ? html`<p class="pcard__body">That is everything for today. Close the app. See you tomorrow, around ${habit.time}.</p>`
          : html`<p class="pcard__body">That is everything for today.</p>`}
        <div class="gl-after">${movesPanel()}</div>
        <div class="pcard__actions"><a class="btn btn--primary" href="#/study">Done</a></div>
      </div>
    </li>`;
}

export function render() {
  const s = ensure();
  if (!s.cards.length && !s.finished) {
    return String(html`<div class="page"><div class="empty-state">
      <p class="empty-state__title">Nothing to learn today</p>
      <p class="empty-state__body t-body">Every word in your growing skills has left Learning. Add a small goal for more.</p>
      <a class="btn btn--primary" href="#/study/goals">Your goals</a></div></div>`);
  }
  const total = s.cards.length;
  const shown = s.finished ? total : s.at + 1;
  return String(html`
    <div class="player" data-player>
      <header class="player__bar">
        <a class="icon-btn" href="#/study" aria-label="Close the lesson">${icon('close')}</a>
        <div class="player__meta">
          <p class="player__title t-label">Japanese · ${plural(total, 'card')}</p>
          <div class="player__progress" role="progressbar" aria-label="Lesson progress"
               aria-valuemin="0" aria-valuemax="${total}" aria-valuenow="${shown}">
            ${s.cards.map((_, i) => html`<span class="${cls('player__seg', i < shown && 'is-on')}"></span>`)}
          </div>
        </div>
        <span class="player__count t-label">${s.finished ? 'Done' : shown + ' of ' + total}</span>
      </header>
      <ol class="player__feed" data-feed>
        ${s.finished ? '' : s.cards.map((c, i) => card(s, c, i))}
        ${doneCard(s)}
      </ol>
    </div>`);
}

export function mount(root) {
  const leave = () => { if (!location.hash.startsWith('#/study/lesson')) session = null; };
  window.addEventListener('hashchange', leave);
  const feed = root.querySelector('[data-feed]');
  if (feed && session && !session.finished) {
    const el = feed.querySelector('[data-card="' + session.at + '"]');
    if (el) requestAnimationFrame(() => el.scrollIntoView({ block: 'start' }));
  }
  if (!root.__hcLessonBound) {
    root.__hcLessonBound = true;
    const idx = (el) => Number(el.closest('[data-card]').getAttribute('data-card'));
    on(root, 'click', '[data-say]', (e, el) => speak(el.getAttribute('data-say')));
    on(root, 'click', '[data-opt]', (e, el) => {
      const i = idx(el);
      if (!session || session.answers[i]) return;
      session.answers[i] = { picked: Number(el.getAttribute('data-opt')) };
      router.refresh();
    });
    on(root, 'click', '[data-show]', (e, el) => {
      if (!session) return;
      const i = idx(el);
      session.answers[i] = { shown: true };
      speak(session.cards[i].jp);
      router.refresh();
    });
    on(root, 'click', '[data-grade]', (e, el) => {
      if (!session) return;
      const i = idx(el);
      session.answers[i] = Object.assign({}, session.answers[i], { grade: el.getAttribute('data-grade') });
      router.refresh();
    });
    on(root, 'click', '[data-next]', () => {
      if (!session) return;
      if (session.at < session.cards.length - 1) { session.at += 1; router.refresh(); return; }
      session.finished = true;
      store.finishGoalLesson(session.cards.map((c, i) => ({
        skillId: c.skillId, jp: c.jp, format: c.format, check: c.check, teach: !!c.teach, right: right(c, session.answers[i]),
      })));
    });
  }
  return function destroy() { window.removeEventListener('hashchange', leave); };
}
