/* ============================================================================
   HabitCrafts — views/study-guide.js
   HOW YOUR TREE GROWS.  #/study/guide                         added 2026-12-19

   Canvas board NJGuide. The reference behind every "i": the five stages with
   their trees, then the terms the app uses. Onboarding teaches none of this;
   a learner meets each word in place, and this page is one tap away.
   ========================================================================= */

import * as store from '../store.js';
import { html } from '../ui.js';
import { stageIcon } from './study-run.js';
import { backBtn, bindKit } from './study-item.js';

export const meta = {
  title: 'How your tree grows',
  nav: 'study',
  level: 1,
};

const STAGES = [
  ['seed', 'Seed · Not met', 'On a sheet you added. You have not met it yet. A lesson plants it.'],
  ['leaves', 'Sapling · Learning', 'You met it. Each of its four leaves is one way of asking: Pick, Hear, Say or Write. Right answers fill them.'],
  ['bud', 'Young tree · Left Learning', 'Every leaf is full. Now it waits for surprise checks.'],
  ['petals', 'Fruit · In checks', 'One or two surprise checks right. Each right check ripens a fruit. A miss drops one.'],
  ['blossom', 'Full tree · Mastered', 'Three surprise checks right with no help. It stays in long review.'],
];

const TERMS = [
  ['Water', 'A review of something you know. "14 to water" means 14 reviews are due today.'],
  ['Plant', 'A new item from a lesson you started. "3 to plant" means 3 new items today.'],
  ['Tick', 'One right answer with no help. Each way of asking earns at most one tick a day. Pick needs 1 tick to fill its leaf. Hear, Say and Write need 3.'],
  ['Surprise check', 'A question with no warning, 2 to 5, then 5 to 12, then 12 to 21 days apart. Only daily practice asks them.'],
  ['Extra practice', 'More cards after today\'s practice is done. It fills leaves but never runs a check.'],
  ['Discuss with Mari', 'A mark on an item you want to raise in your next class.'],
];

export function render() {
  return String(html`
    <div class="page page--study page--read">
      ${backBtn('#/study')}
      <header class="page-head">
        <div class="page-head__text">
          <h1 class="t-h1">How your tree grows</h1>
          <p class="page-head__sub t-body">Every word or pattern grows from a seed to a full tree. Your goal is the tree they grow into.</p>
        </div>
      </header>
      <section class="card study-panel" aria-labelledby="st-h">
        <h2 id="st-h" class="t-label">Five stages</h2>
        <ul class="nj-stages">
          ${STAGES.map(([k, t, line]) => html`<li>${stageIcon(k)}<span><strong>${t}</strong><span class="t-body-sm">${line}</span></span></li>`)}
        </ul>
      </section>
      <section class="card study-panel" aria-labelledby="terms-h">
        <h2 id="terms-h" class="t-label">Words you will see</h2>
        <dl class="nj-terms">${TERMS.map(([t, d]) => html`<dt>${t}</dt><dd class="t-body-sm">${d}</dd>`)}</dl>
      </section>
    </div>`);
}

export function mount(root) { bindKit(root); }
