/* ============================================================================
   HabitCrafts — views/study-groups.js
   STUDY GROUPS.  #/study/groups                                        [E4]

   Small groups around one class. Each row shows the next session and its
   agenda's first line, because a group that meets around a lesson and some
   questions stays a study group, and one that meets "to study" drifts.

   NO LEADERBOARD. The social signal is who finished today's lesson, as names,
   never a rank or a score. A ranking turns the people most likely to fall
   behind into the people most likely to quit.
   ========================================================================= */

import * as store from '../store.js';
import * as router from '../router.js';
import { flag } from '../config.js';
import { html, icon, on, plural } from '../ui.js';

export const meta = {
  title: 'Groups',
  nav: 'studyGroups',
  level: 0,
};

let codeError = '';

function row(g) {
  return html`
    <li>
      <a class="card card--interactive study-grouprow" href="#/study/group/${g.id}">
        <span class="study-grouprow__body">
          <span class="t-label t-muted">${g.course} · ${plural(g.members.length, 'member')}</span>
          <span class="t-h3">${g.name}</span>
          <span class="t-body-sm">${icon('calendar', 'icon--sm')} ${g.session.day} at ${g.session.time} · ${g.session.agenda[0]}</span>
          <span class="t-body-sm t-muted">${g.finishedToday.length} finished today's lesson</span>
        </span>
        ${g.joined ? html`<span class="chip chip--sage">Joined</span>` : html`<span class="chip">Open</span>`}
      </a>
    </li>`;
}

export function render() {
  if (!flag('studyGroups')) return String(html`<div class="page"><div class="empty-state">
    <p class="empty-state__title">Study groups are off in this configuration</p></div></div>`);
  const groups = store.studyGroups().slice().sort((a, b) => Number(b.joined) - Number(a.joined));

  return String(html`
    <div class="page">
      <header class="page-head">
        <div class="page-head__text">
          <h1 class="t-h1">Study groups</h1>
          <p class="page-head__sub t-body">
            A few people from your class, a set time, and an agenda. Everyone does
            the lesson alone first, then you quiz each other.
          </p>
        </div>
      </header>

      <ul class="deck-list">${groups.map(row)}</ul>

      <form class="card study-panel group-code" data-code-form>
        <label class="field">
          <span class="field__label">Have a code from a classmate?</span>
          <input class="input" name="code" placeholder="BIO-4KQ" autocomplete="off" aria-describedby="code-help">
          <span id="code-help" class="field__help">${codeError || 'Try BIO-4KQ or PSY-7TM.'}</span>
        </label>
        <button class="btn btn--secondary" type="submit">Join</button>
      </form>
    </div>`);
}

export function mount(root) {
  /* Bound once per root (see create.js): mount() runs again on every refresh. */
  if (root.__hcStudyGroupsBound) return;
  root.__hcStudyGroupsBound = true;
  on(root, 'submit', '[data-code-form]', (e, form) => {
    e.preventDefault();
    const code = (new FormData(form).get('code') || '').toString().trim().toUpperCase();
    const g = store.studyGroups().find((x) => x.code === code);
    if (!g) { codeError = 'No group with that code.'; router.refresh(); return; }
    codeError = '';
    store.joinStudyGroup(g.id);
    router.go('/study/group/' + g.id);
  });
}
