/* ============================================================================
   HabitCrafts — views/study-deck.js
   YOUR SHEET, AS LESSONS.  #/study/deck/:id                           [E4]

   The first thing a student sees after the build, and the place they come back
   to for the whole picture. Three things, in this order:

     1. THE ASK. One loud button: start lesson 1 now, with its length in
        minutes. The best moment to do the first lesson is the moment the
        student cared enough to upload the sheet. "Pick a time instead" is the
        quiet second choice.
     2. THE LESSONS, each with the lines of the sheet it came from, so the
        student can see their own material in it and trust it.
     3. THE PLAN to the exam, day by day, and the sheet itself.
   ========================================================================= */

import * as store from '../store.js';
import { flag } from '../config.js';
import { html, icon, cls, plural } from '../ui.js';
import { itemLabel, itemKey, kindWord } from './study-tonight.js';

export const meta = {
  title: 'Lessons',
  nav: 'studySheets',
  level: 1,
};

function lessonRow(deck, l, i, m) {
  const lines = Array.from(new Set(l.cards.map((c) => c.line))).sort((a, b) => a - b);
  const qs = l.cards.filter((c) => c.kind === 'recall' || c.kind === 'check').length;
  const anim = l.cards.some((c) => c.kind === 'anim');
  return html`
    <li class="${cls('study-lesson', m.learned && 'is-done')}">
      <span class="study-lesson__n" aria-hidden="true">${m.learned ? icon('tick', 'icon--sm') : i + 1}</span>
      <span class="study-lesson__body">
        <span class="t-body study-lesson__title">${l.title}</span>
        <span class="t-body-sm t-muted">
          ${plural(l.minutes, 'min', '')} · ${plural(qs, 'question')}${anim ? ' · animated diagram' : ''}
          · from line${lines.length > 1 ? 's' : ''} ${lines.join(', ')}
        </span>
        ${m.last ? html`<span class="t-body-sm t-sage">Last time: ${m.last.right} of ${m.last.of}</span>` : ''}
      </span>
      <a class="btn btn--ghost btn--sm" href="#/study/play/${deck.id}/learn-${l.id}">
        ${m.learned ? 'Again' : 'Start'}
      </a>
    </li>`;
}

function planList(deck) {
  return html`
    <ol class="plan-list">
      ${store.studyPlan(deck).map((d) => html`
        <li class="${cls('plan-list__day', d.isToday && 'is-today')}">
          <span class="plan-list__date t-label">
            ${d.isToday ? 'Today' : d.date.toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric' })}
          </span>
          <span class="plan-list__items">
            ${d.items.length
              ? d.items.map((it) => html`
                  <span class="${cls('t-body-sm', it.done && 't-muted')}">
                    ${it.done ? icon('tick', 'icon--sm') : ''}${itemLabel(deck, it)}
                    <span class="t-muted">· ${kindWord(it).toLowerCase()}, ${plural(it.minutes, 'min', '')}</span>
                  </span>`)
              : html`<span class="t-body-sm t-muted">Day off</span>`}
          </span>
        </li>`)}
    </ol>`;
}

export function render(params) {
  if (!flag('studySheet')) return String(html`<div class="page"><div class="empty-state">
    <p class="empty-state__title">Study sheets are off in this configuration</p></div></div>`);
  const deck = store.deckById(params.id);
  if (!deck) {
    return String(html`<div class="page"><div class="empty-state">
      <p class="empty-state__title">That sheet is not here</p>
      <p class="empty-state__body t-body">Prototype data resets when the tab closes.</p>
      <a class="btn btn--primary" href="#/study/new">Bring a study sheet</a></div></div>`);
  }
  const sheet = store.sheetById(deck.sheetId);
  const lessons = store.deckLessons(deck);
  const mastery = store.deckMastery(deck);
  const tonight = store.studyTonight(deck);
  const next = tonight && tonight.next;
  const habit = store.deckHabit(deck);

  return String(html`
    <div class="page page--study">
      <a class="page-back" href="#/study">${icon('arrow-back', 'icon--sm')} Tonight</a>
      <header class="page-head">
        <div class="page-head__text">
          <p class="t-label t-muted">${deck.course} · exam in ${plural(store.daysToExam(deck), 'day')}</p>
          <h1 class="t-h1">Your sheet, as ${plural(lessons.length, 'lesson')}</h1>
          <p class="page-head__sub t-body">
            A few minutes each. Most of every lesson is questions, because testing
            yourself sticks better than reading it again.
          </p>
        </div>
      </header>

      ${next ? html`
        <section class="hero study-hero" aria-labelledby="ask-h">
          <p class="hero__label t-label">${mastery.learned ? 'Next up' : 'While you are here'}</p>
          <h2 id="ask-h" class="study-hero__title">${itemLabel(deck, next)}</h2>
          <p class="hero__body t-body-sm">${plural(next.minutes, 'minute')}. It ends on its own.</p>
          <div class="study-hero__actions">
            <a class="btn btn--gold" href="#/study/play/${deck.id}/${itemKey(next)}">
              ${icon('play', 'icon--sm')} Start now
            </a>
            ${habit ? '' : html`<a class="btn btn--ghost study-hero__alt" href="#/study/when">Pick a time instead</a>`}
          </div>
        </section>` : ''}

      <div class="study-split">
        <section class="study-split__main" aria-labelledby="lessons-h">
          <h2 id="lessons-h" class="t-h3 section-head">Lessons</h2>
          <ol class="study-lessons">
            ${lessons.map((l, i) => lessonRow(deck, l, i, mastery.lessons[i]))}
          </ol>

          <details class="card study-panel sheet-details">
            <summary class="t-label">Your sheet, line by line</summary>
            <ol class="sheet-paper sheet-paper--numbered">
              ${sheet.lines.map((l) => html`<li class="sheet-paper__line">${l}</li>`)}
            </ol>
            <p class="t-body-sm t-muted">${sheet.teacher ? 'From ' + sheet.teacher + '.' : 'Your own notes.'} Every card says which line it came from.</p>
          </details>
        </section>

        <aside class="study-split__rail">
          <section class="card study-panel" aria-labelledby="plan-h">
            <h2 id="plan-h" class="t-label">The plan to your exam</h2>
            ${planList(deck)}
            <p class="t-body-sm t-muted">
              Reviews come back after one, three and seven days. Never more than two in a night.
              The night before the exam is one mixed review.
            </p>
          </section>
        </aside>
      </div>
    </div>`);
}
