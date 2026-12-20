/* ============================================================================
   HabitCrafts — views/study-grammar.js
   ONE GRAMMAR LESSON.  #/study/grammar/:n                               [E4]

   The account's grammar lesson: each point with what it is for, what it
   means, how to build it and two examples. The same content opens a teach
   card when a goal pattern is new.
   ========================================================================= */

import * as store from '../store.js';
import { html, icon, cls, on } from '../ui.js';

export const meta = {
  title: 'Grammar lesson',
  nav: 'studyLibrary',
  level: 1,
};

/* The course writes patterns with Japanese grammar terms ("ふつうForm").
   The learner sees the plain English name for each term (gap review 11/30). */
const TERMS = [['ふつうForm', 'plain form'], ['じしょForm', 'dictionary form'], ['ぎもんし', 'question word'],
  ['めいし', 'noun'], ['どうし', 'verb'], ['いけいようし', 'い-adjective'], ['なけいようし', 'な-adjective']];
export function plainPattern(p) {
  let s = String(p || '');
  TERMS.forEach(([a, b]) => { s = s.split(a).join(' ' + b + ' '); });
  return s.replace(/([ぁ-ゟ])Form/g, '$1-form').replace(/[＋+]/g, ' + ').replace(/\s+/g, ' ').trim();
}

export function pointBody(pt) {
  return html`
    <p class="t-body">${pt.explain}</p>
    ${pt.form ? html`<p class="gl-form" lang="ja">${plainPattern(pt.form)}</p>` : ''}
    ${pt.examples.length ? html`<ul class="gl-examples">${pt.examples.map((e) => html`
      <li><span class="t-body" lang="ja">${e.jp}</span><span class="t-body-sm t-muted">${e.en}</span></li>`)}</ul>` : ''}
    ${pt.note ? html`<p class="t-body-sm t-muted">${pt.note}</p>` : ''}`;
}

export function render(params) {
  const g = store.grammarLesson(params.n);
  if (!g) {
    return String(html`<div class="page"><div class="empty-state"><p class="empty-state__title">That lesson is not here</p>
      <a class="btn btn--primary" href="#/study/sheets">Back to sheets</a></div></div>`);
  }
  const all = store.jpGrammar();
  const i = all.indexOf(g);
  const prev = all[i - 1];
  const next = all[i + 1];
  const on2 = store.isStudied('grammar', g.n);
  return String(html`
    <div class="page page--study">
      <a class="text-link qt-back" href="#/study/sheets">${icon('chev-left', 'icon--sm')} Sheets</a>
      <header class="page-head">
        <div class="page-head__text">
          <p class="t-label">Grammar · Lesson ${g.n}</p>
          <h1 class="t-h1">${g.title}</h1>
          ${g.status === 'draft' ? html`<p class="page-head__sub t-body-sm t-muted">Draft: not reviewed yet.</p>` : ''}
        </div>
        <button class="${cls('chip', 'gl-studied', on2 && 'is-on')}" type="button" data-studied="grammar" data-n="${g.n}" aria-pressed="${on2 ? 'true' : 'false'}">${on2 ? 'Studied' : 'Not studied yet'}</button>
      </header>
      ${store.studiedNoteText('grammar', g.n) ? html`<p class="t-body-sm gl-studied__note" role="status">${store.studiedNoteText('grammar', g.n)}</p>` : ''}
      ${g.points.map((pt) => html`
        <section class="card study-panel gl-point" aria-label="${pt.goal || pt.pattern}">
          <h2 class="t-h3">${pt.goal || plainPattern(pt.pattern)}</h2>
          <p class="t-body gl-point__pattern" lang="ja">${plainPattern(pt.pattern)}</p>
          ${pointBody(pt)}
        </section>`)}
      <nav class="qt-nav" aria-label="Other lessons">
        ${prev ? html`<a class="btn btn--ghost btn--sm" href="#/study/grammar/${prev.n}">${icon('chev-left', 'icon--sm')} Lesson ${prev.n}</a>` : html`<span></span>`}
        ${next ? html`<a class="btn btn--ghost btn--sm" href="#/study/grammar/${next.n}">Lesson ${next.n} ${icon('chev-right', 'icon--sm')}</a>` : ''}
      </nav>
    </div>`);
}

export function mount(root) {
  if (!root.__hcStudiedBound) {
    root.__hcStudiedBound = true;
    on(root, 'click', '[data-studied]', (e, el) => store.toggleStudied(el.getAttribute('data-studied'), el.getAttribute('data-n')));
  }
  return function destroy() {};
}
