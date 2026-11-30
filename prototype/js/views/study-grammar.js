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
  nav: 'studySheets',
  level: 1,
};

export function pointBody(pt) {
  return html`
    <p class="t-body">${pt.explain}</p>
    ${pt.form ? html`<p class="gl-form" lang="ja">${pt.form}</p>` : ''}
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
      ${g.points.map((pt) => html`
        <section class="card study-panel gl-point" aria-label="${pt.pattern}">
          <h2 class="t-h3" lang="ja">${pt.pattern}</h2>
          ${pt.goal ? html`<p class="t-label t-muted">${pt.goal}</p>` : ''}
          ${pointBody(pt)}
        </section>`)}
      <nav class="qt-nav" aria-label="Other lessons">
        ${prev ? html`<a class="btn btn--ghost btn--sm" href="#/study/grammar/${prev.n}">${icon('chev-left', 'icon--sm')} Lesson ${prev.n}</a>` : html`<span></span>`}
        ${next ? html`<a class="btn btn--ghost btn--sm" href="#/study/grammar/${next.n}">Lesson ${next.n} ${icon('chev-right', 'icon--sm')}</a>` : ''}
      </nav>
    </div>`);
}

export function mount(root) {
  if (!root.__hcGrammarBound) {
    root.__hcGrammarBound = true;
    on(root, 'click', '[data-studied]', (e, el) => store.toggleStudied(el.getAttribute('data-studied'), el.getAttribute('data-n')));
  }
  return function destroy() {};
}
