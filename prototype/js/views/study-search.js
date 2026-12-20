/* ============================================================================
   HabitCrafts — views/study-search.js
   SEARCH.  #/study/search  #/study/search/:q                  added 2026-12-19

   Canvas board NJSearch. One box for a word, a meaning or a pattern, across
   every lesson. Each result opens its item page and carries the Discuss
   toggle; a goal skill that matches shows as a topic with Practice.

   TYPING DOES NOT RE-RENDER. A re-render would rebuild the input and drop the
   caret, so mount() fills the results imperatively from results(), a pure
   function of the store and the query. The query lives in this module, so a
   store re-render (a Discuss toggle) draws the same results back.
   ========================================================================= */

import * as store from '../store.js';
import { html, icon, on } from '../ui.js';
import { itemRow, bindKit, backBtn } from './study-item.js';

export const meta = {
  title: 'Search',
  nav: 'studyLibrary',
  level: 1,
};

let query = '';

function results(q) {
  const items = store.searchItems(q);
  const skills = store.searchSkills(q);
  if (!q.trim()) {
    return html`<p class="t-body-sm t-muted">Search every lesson you have, in Japanese or English.</p>`;
  }
  if (!items.length && !skills.length) {
    return html`<p class="t-body" role="status">Nothing matches “${q}”.</p>`;
  }
  return html`
    <p class="t-body-sm t-muted" role="status">${items.length === 30 ? 'The first 30 results' : items.length + ' results'} for “${q}”</p>
    ${skills.length ? html`<ul class="nj-items">${skills.map((s) => html`
      <li class="nj-itemrow"><span class="nj-itemrow__text"><span class="nj-row__title">${s.title}</span>
        <span class="t-body-sm t-muted">Goal skill · ${s.gap ? 'no sheet yet' : s.past + ' of ' + s.total + ' past Learning'}</span></span>
        <a class="btn btn--secondary btn--sm" href="#/study/skill/${s.id}">Practice</a></li>`)}</ul>` : ''}
    <ul class="nj-items">${items.map((r) => itemRow(r.item, 'search'))}</ul>`;
}

export function render(params) {
  if (params.q !== undefined) query = decodeURIComponent(params.q);
  return String(html`
    <div class="page page--study">
      ${backBtn('#/study')}
      <header class="page-head">
        <div class="page-head__text"><h1 class="t-h1">Search</h1></div>
      </header>
      <label class="input-with-icon nj-search">
        ${icon('search')}
        <span class="visually-hidden">A word, a meaning or a pattern</span>
        <input class="input" type="search" placeholder="A word, a meaning or a pattern" value="${query}" data-search autocomplete="off">
      </label>
      <div class="card study-panel" data-results aria-live="polite">${results(query)}</div>
      <p class="t-body-sm t-muted">Or browse every lesson in the <a class="text-link" href="#/study/library">Library</a>.</p>
    </div>`);
}

export function mount(root) {
  bindKit(root);
  if (!root.__njSearchBound) {
    root.__njSearchBound = true;
    on(root, 'input', '[data-search]', (e, el) => {
      query = el.value;
      const box = root.querySelector('[data-results]');
      if (box) box.innerHTML = String(results(query));
    });
  }
  const input = root.querySelector('[data-search]');
  if (input && !query) input.focus();
}
