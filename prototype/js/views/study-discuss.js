/* ============================================================================
   HabitCrafts — views/study-discuss.js
   DISCUSS WITH MARI.  #/study/discuss                         added 2026-12-19

   Canvas board NJDiscuss. The items marked for the next class, with where
   and when each was marked. Discussed removes the mark. Today shows the
   count on the practice card only while it is above 0.
   ========================================================================= */

import * as store from '../store.js';
import { html, plural } from '../ui.js';
import { backBtn, bindKit, stageLine } from './study-item.js';
import { plantSvg } from './study-run.js';

export const meta = {
  title: 'Discuss with Mari',
  nav: 'studyLibrary',
  level: 1,
};

function when(at) {
  return new Date(at + 'T12:00:00').toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
}

export function render() {
  const list = store.discussList();
  return String(html`
    <div class="page page--study">
      ${backBtn('#/study')}
      <header class="page-head">
        <div class="page-head__text">
          <h1 class="t-h1">Discuss with Mari</h1>
          <p class="page-head__sub t-body">${list.length ? plural(list.length, 'item') + ' marked for your next class.' : 'Nothing marked.'}</p>
        </div>
      </header>
      ${list.length ? html`
        <ul class="nj-items card study-panel">
          ${list.map((m) => html`
            <li class="nj-itemrow">
              <a class="nj-itemrow__link" href="#/study/item/${m.item.key}">
                ${plantSvg(store.itemGrowth(m.item))}
                <span class="nj-itemrow__text"><span lang="ja" class="nj-itemrow__jp">${m.item.jp}</span>
                  <span class="t-body-sm t-muted">${m.item.en} · ${stageLine(store.itemGrowth(m.item))}</span>
                  <span class="t-body-sm t-muted">Marked${m.from ? ' in ' + m.from : ''}, ${when(m.at)}</span></span>
              </a>
              <button type="button" class="btn btn--secondary btn--sm" data-discuss="${m.item.key}" aria-label="Discussed: ${m.item.jp}">Discussed</button>
            </li>`)}
        </ul>` : html`
        <div class="empty-state">
          <p class="empty-state__body t-body">Mark an item from a lesson page, an item page or search. It waits here for your next class.</p>
          <a class="btn btn--primary" href="#/study/search">Search</a>
        </div>`}
    </div>`);
}

export function mount(root) { bindKit(root); }
