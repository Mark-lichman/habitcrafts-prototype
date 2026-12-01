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
import { pointBody } from './study-grammar.js';
import { toHiragana, answerForm } from '../romaji.js';

/* The item's picture from the account's word lists, or ''. */
function pic(c) {
  const info = store.sheetInfo(c);
  return info && info.image ? html`<img class="gl-card-pic" src="${info.image}" alt="">` : '';
}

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

/* mode 'extra': practice after the daily lesson. It counts toward Learning,
   with no surprise checks (store.goalLesson). */
function ensure(mode) {
  const extra = mode === 'extra';
  if (session && session.extra === extra) return session;
  const l = store.goalLesson(undefined, { extra });
  session = { extra, cards: l.cards, at: 0, answers: l.cards.map(() => null), help: l.cards.map(() => null), peek: null,
    finished: !extra && !!store.goalLessonToday(), record: null };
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

/* HELP. Two ways to get unstuck, both one tap from the card:
     Hint             the first hiragana, then "…" (the partial hint)
     Look at it       the lesson sheet the item is on, or the small goal's
                      list when it is not on a sheet, with the item marked
   Either one means the answer earns no credit today. It is not a miss. */
function hintText(c) {
  const chars = Array.from(c.jp.replace(/^[〜~]/, ''));
  return (c.jp.startsWith('〜') ? '〜' : '') + chars[0] + ' …';
}

function helpRow(s, c, i, answered) {
  if (answered || c.teach || i !== s.at) return '';
  const h = s.help[i] || {};
  const lesson = store.jpLessonOf(c);
  return html`
    <div class="gl-help">
      ${h.hint ? html`<p class="gl-help__hint" lang="ja">${hintText(c)}</p>` : html`
        <button class="btn btn--ghost btn--sm" type="button" data-hint>Hint</button>`}
      <button class="btn btn--ghost btn--sm" type="button" data-peek>${lesson ? 'Look at lesson ' + lesson.n : 'Look at the word list'}</button>
    </div>
    ${h.hint || h.peek ? html`<p class="t-body-sm t-muted">With help, this one earns no tick today. It is not a miss.</p>` : ''}`;
}

/* The sheet panel. It sits over the card, so closing it lands back on the card. */
function peekPanel(s) {
  if (s.peek == null) return '';
  const c = s.cards[s.peek];
  const lesson = store.jpLessonOf(c);
  const skill = store.skillById(c.skillId);
  const norm = (k) => k.replace(/\[.*?\]/g, '').replace(/[〜~]/g, '').trim();
  const rows = lesson ? lesson.items.map(([jp, en]) => ({ jp, en }))
    : store.skillItems(skill).map((x) => ({ jp: x.jp, en: x.en }));
  return html`
    <div class="gl-peek" role="dialog" aria-modal="true" aria-labelledby="peek-h">
      <div class="gl-peek__inner">
        <header class="gl-peek__head">
          <div>
            <p class="t-label t-muted">${lesson ? store.jpCourse().course : 'Not on your sheets'}</p>
            <h2 id="peek-h" class="t-h2">${lesson ? 'Lesson ' + lesson.n : skill.title}</h2>
          </div>
          <button class="btn btn--primary btn--sm" type="button" data-unpeek>Back to the card</button>
        </header>
        <ul class="qt-rows gl-peek__rows">
          ${rows.map((r) => html`
            <li class="${cls('qt-row', norm(r.jp) === norm(c.jp) && 'is-target')}" ${norm(r.jp) === norm(c.jp) ? 'data-target' : ''}>
              <span class="qt-row__jp" lang="ja">${r.jp}</span><span class="qt-row__en">${r.en}</span></li>`)}
        </ul>
      </div>
    </div>`;
}

function card(s, c, i) {
  const a = s.answers[i] || {};
  const f = FORMAT[c.format];
  let body;
  if (c.teach) {
    /* A completely new item: teach it before asking anything. No credit. */
    const info = store.sheetInfo(c);
    const point = info && info.kind === 'grammar' ? info.point : null;
    body = html`
      ${pic(c)}
      <h2 class="pcard__title gl-jp gl-teach__jp" lang="ja">${c.jp}</h2>
      <p class="pcard__body">${c.kind === 'pattern' ? 'Pattern' : 'Word'}: ${c.en}</p>
      <div class="pcard__actions">
        <button class="btn btn--secondary" type="button" data-say="${c.jp}">${icon('play', 'icon--sm')} Hear it</button>
        <button class="${cls('btn', 'btn--secondary', 'gl-speak__btn', a.mic && 'is-on')}" type="button" data-mic aria-pressed="${a.mic ? 'true' : 'false'}">${icon('mic')} ${a.mic ? 'Listening…' : 'Speak'}</button>
      </div>
      ${a.mic ? html`<p class="t-body-sm t-muted gl-design-note">In the app, speech recognition hears you say it once. On a teach card it never grades: it only plays back what it heard.</p>` : ''}
      ${point ? html`<div class="gl-teach__point">${pointBody(point)}</div>` : ''}
      <p class="pcard__body t-muted">${info
        ? 'This one is in a lesson you have not marked as studied, so it is new.'
        : 'This one is not on your lesson sheets, so it is new.'} Listen, say it once, then try it on the next card.</p>
      ${nextBtn(s, i)}`;
  } else if (c.options) {
    const answered = a.picked != null;
    body = html`
      <h2 class="pcard__title">${f.ask(c)}</h2>
      ${c.format === 'h' ? html`
        <div class="pcard__actions"><button class="btn btn--secondary" type="button" data-say="${c.jp}">${icon('play', 'icon--sm')} Play</button></div>` : ''}
      ${helpRow(s, c, i, answered)}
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
  } else if (c.format === 'w' && !a.shown) {
    body = html`
      ${pic(c)}
      <h2 class="pcard__title">${f.ask(c)}</h2>
      <form class="gl-type" data-typeform>
        <label class="field"><span class="field__label">Type it with the Japanese keyboard or in romaji.</span>
          <input class="input" name="answer" autocomplete="off" autocapitalize="off" spellcheck="false" lang="ja" data-typed value="${a.typed || ''}"></label>
        <button class="btn btn--primary" type="submit">Check</button>
      </form>
      <div class="gl-help">
        <button class="btn btn--secondary btn--sm" type="button" data-jpkb><span lang="ja" aria-hidden="true">あ</span> Japanese keyboard</button>
      </div>
      ${a.jpkb ? html`<p class="t-body-sm t-muted gl-design-note">In the app, this opens the phone's Japanese keyboard. Hiragana and katakana answers are checked. A kanji answer from the keyboard goes to "check it yourself", never a miss.</p>` : ''}
      <p class="gl-type__kana" lang="ja" data-kana>${a.typed ? toHiragana(a.typed) : ''}</p>
      ${a.retry ? html`<p class="pcard__verdict is-wrong" role="status">Not quite. One more try.</p>` : ''}
      ${helpRow(s, c, i, false)}
      <div class="pcard__actions"><button class="btn btn--ghost btn--sm" type="button" data-show>Show answer</button></div>`;
  } else {
    body = html`
      ${c.format === 's' && !a.shown ? pic(c) : ''}
      <h2 class="pcard__title">${f.ask(c)}</h2>
      ${a.shown ? html`
        <div class="pcard__answer" role="status">
          <p class="t-label t-muted">Answer</p>
          <p class="pcard__body gl-jp" lang="ja">${c.jp}</p>
          <button class="btn btn--ghost btn--sm" type="button" data-say="${c.jp}">${icon('play', 'icon--sm')} Hear it</button>
        </div>
        ${a.grade ? html`
          <p class="${cls('pcard__verdict', a.grade === 'got' ? 'is-right' : 'is-wrong')}">
            ${a.grade === 'got' ? (s.help[i] ? 'Got it, with help. No tick today.' : a.typedRight ? 'Right.' : 'Got it.') : a.typedWrong ? 'Not this time. It comes back another day.' : 'Not yet. It comes back another day.'}
          </p>
          ${nextBtn(s, i)}` : html`
          <div class="pcard__grade" role="group" aria-label="Did you get it without help?">
            <button class="btn btn--secondary" type="button" data-grade="not">Not yet</button>
            <button class="btn btn--primary" type="button" data-grade="got">Got it</button>
          </div>`}` : html`
        <p class="pcard__body t-muted">${c.format === 's' ? 'Tap Speak and say it. The app listens and checks.' : 'Out loud, before you look. Then check.'}</p>
        ${c.format === 's' ? html`
          <div class="pcard__actions gl-speak">
            <button class="${cls('btn', 'btn--primary', 'gl-speak__btn', a.mic && 'is-on')}" type="button" data-mic aria-pressed="${a.mic ? 'true' : 'false'}">${icon('mic')} ${a.mic ? 'Listening…' : 'Speak'}</button>
          </div>
          ${a.mic ? html`<p class="t-body-sm t-muted gl-design-note">In the app, speech recognition (it turns your voice into text) checks your answer: right, close or not yet. If it cannot check, you check it yourself, and it is never a miss. Here, use Show answer.</p>` : ''}` : ''}
        ${helpRow(s, c, i, false)}
        <div class="pcard__actions">
          <button class="${cls('btn', c.format === 's' ? 'btn--ghost btn--sm' : 'btn--primary')}" type="button" data-show>Show answer</button>
        </div>`}`;
  }
  return html`
    <li class="${cls('pcard', 'pcard--gl')}" data-card="${i}" ${i > s.at ? 'hidden' : ''}>
      <div class="pcard__inner">
        <p class="pcard__kicker t-label">${c.check ? 'Surprise check' : c.teach ? 'New, not on your sheets' : f.word} · ${c.kind === 'pattern' ? 'Pattern' : 'Word'}${c.skillId === store.SHEET_SKILL_ID && store.jpLessonOf(c) ? ' · from lesson ' + store.jpLessonOf(c).n : ''}</p>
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
  if (s.extra) {
    const r = s.record;
    return html`
    <li class="pcard pcard--done" data-card="done">
      <div class="pcard__inner">
        <h2 class="pcard__title">Extra practice done. ${r ? r.right + ' of ' + r.cards + ' right.' : ''}</h2>
        <p class="pcard__body">It counts toward Learning, like the daily lesson.</p>
        <div class="pcard__actions"><a class="btn btn--primary" href="#/study">Back to Tonight</a></div>
      </div>
    </li>`;
  }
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

export function render(params = {}) {
  const s = ensure(params.mode);
  if (!s.cards.length && !s.finished) {
    return String(html`<div class="page"><div class="empty-state">
      <p class="empty-state__title">${s.extra ? 'Nothing more to practice today' : 'Nothing to learn today'}</p>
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
          <p class="player__title t-label">Japanese · ${s.extra ? 'Extra practice · ' : ''}${plural(total, 'card')}</p>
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
      ${s.finished ? '' : peekPanel(s)}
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
      if (!session || (session.answers[i] && session.answers[i].picked != null)) return;
      session.answers[i] = Object.assign({}, session.answers[i], { picked: Number(el.getAttribute('data-opt')) });
      router.refresh();
    });
    on(root, 'click', '[data-show]', (e, el) => {
      if (!session) return;
      const i = idx(el);
      session.answers[i] = Object.assign({}, session.answers[i], { shown: true },
        session.cards[i].format === 'w' ? { grade: 'not', revealed: true } : {});
      speak(session.cards[i].jp);
      router.refresh();
    });
    on(root, 'click', '[data-grade]', (e, el) => {
      if (!session) return;
      const i = idx(el);
      session.answers[i] = Object.assign({}, session.answers[i], { grade: el.getAttribute('data-grade') });
      router.refresh();
    });
    on(root, 'input', '[data-typed]', (e, el) => {
      if (!session) return;
      const i = idx(el);
      session.answers[i] = Object.assign({}, session.answers[i], { typed: el.value });
      const k = el.closest('[data-card]').querySelector('[data-kana]');
      if (k) k.textContent = toHiragana(el.value);
    });
    on(root, 'submit', '[data-typeform]', (e, el) => {
      e.preventDefault();
      if (!session) return;
      const i = idx(el);
      const c = session.cards[i];
      const typed = el.querySelector('input').value;
      const a = Object.assign({}, session.answers[i], { typed });
      if (!answerForm(typed)) return;
      if (answerForm(typed) === answerForm(c.jp)) {
        Object.assign(a, { shown: true, grade: 'got', typedRight: true, retry: false });
      } else if (!a.retry) {
        Object.assign(a, { retry: true });
      } else {
        Object.assign(a, { shown: true, grade: 'not', typedWrong: true, retry: false });
      }
      session.answers[i] = a;
      router.refresh();
      requestAnimationFrame(() => { const inp = root.querySelector('[data-card="' + i + '"] [data-typed]'); if (inp) inp.focus(); });
    });
    /* Design stubs: the app has both. The prototype shows the buttons only. */
    on(root, 'click', '[data-mic]', (e, el) => {
      if (!session) return;
      const i = idx(el);
      session.answers[i] = Object.assign({}, session.answers[i], { mic: !(session.answers[i] || {}).mic });
      router.refresh();
    });
    on(root, 'click', '[data-jpkb]', (e, el) => {
      if (!session) return;
      const i = idx(el);
      session.answers[i] = Object.assign({}, session.answers[i], { jpkb: true });
      router.refresh();
      requestAnimationFrame(() => { const inp = root.querySelector('[data-card="' + i + '"] [data-typed]'); if (inp) inp.focus(); });
    });
    on(root, 'click', '[data-hint]', () => {
      if (!session) return;
      session.help[session.at] = Object.assign({}, session.help[session.at], { hint: true });
      router.refresh();
    });
    on(root, 'click', '[data-peek]', () => {
      if (!session) return;
      session.help[session.at] = Object.assign({}, session.help[session.at], { peek: true });
      session.peek = session.at;
      router.refresh();
      requestAnimationFrame(() => {
        const t = root.querySelector('.gl-peek [data-target]');
        if (t) t.scrollIntoView({ block: 'center' });
      });
    });
    on(root, 'click', '[data-unpeek]', () => {
      if (!session) return;
      session.peek = null;
      router.refresh();
    });
    on(root, 'click', '[data-next]', () => {
      if (!session) return;
      if (session.at < session.cards.length - 1) { session.at += 1; router.refresh(); return; }
      session.finished = true;
      session.record = store.finishGoalLesson(session.cards.map((c, i) => ({
        skillId: c.skillId, jp: c.jp, format: c.format, check: c.check, teach: !!c.teach, help: !!session.help[i], right: session.help[i] ? false : right(c, session.answers[i]),
      })), undefined, { extra: session.extra });
    });
  }
  return function destroy() { window.removeEventListener('hashchange', leave); };
}
