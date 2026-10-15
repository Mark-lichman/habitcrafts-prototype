/* ============================================================================
   HabitCrafts — views/study-group.js
   ONE STUDY GROUP.  #/study/group/:id                                  [E4]

   The session is the loud object: when, where, the agenda, and who is going.
   Below it, who finished today's lesson (names, not ranks), and a short
   thread. The thread is there to coordinate, so it sits under the session,
   not above it; a group screen that leads with chat becomes a chat app.
   ========================================================================= */

import * as store from '../store.js';
import { flag } from '../config.js';
import { html, icon, on, cls, plural } from '../ui.js';

export const meta = {
  title: 'Study group',
  nav: 'studyGroups',
  level: 1,
};

function who(id) {
  return id === 'me' ? { name: 'You', initial: store.state.user.initial || 'Y' } : store.studyPerson(id);
}

function ago(mins) {
  if (!mins) return 'Just now';
  const m = Math.abs(mins);
  return m < 60 ? m + ' min ago' : Math.round(m / 60) + ' h ago';
}

export function render(params) {
  if (!flag('studyGroups')) return String(html`<div class="page"><div class="empty-state">
    <p class="empty-state__title">Study groups are off in this configuration</p></div></div>`);
  const g = store.studyGroupById(params.id);
  if (!g) return String(html`<div class="page"><div class="empty-state">
    <p class="empty-state__title">That group is not here</p>
    <a class="btn btn--primary" href="#/study/groups">All groups</a></div></div>`);

  const going = g.session.going.includes('me');
  const deck = (store.state.decks || []).find((d) => d.sheetId === g.sheetId);
  const finished = g.finishedToday.slice();
  if (deck && store.studiedToday(deck)) finished.push('me');

  return String(html`
    <div class="page page--study">
      <a class="page-back" href="#/study/groups">${icon('arrow-back', 'icon--sm')} Groups</a>
      <header class="page-head">
        <div class="page-head__text">
          <p class="t-label t-muted">${g.course} · code ${g.code}</p>
          <h1 class="t-h1">${g.name}</h1>
        </div>
        ${g.joined ? '' : html`<button class="btn btn--primary" type="button" data-join>Join the group</button>`}
      </header>

      <div class="study-split">
        <div class="study-split__main">
          <section class="hero study-hero" aria-labelledby="sess-h">
            <p class="hero__label t-label">Next session · ${g.session.where}</p>
            <h2 id="sess-h" class="study-hero__title">${g.session.day} at ${g.session.time}</h2>
            <ol class="study-agenda">
              ${g.session.agenda.map((a) => html`<li class="t-body-sm">${a}</li>`)}
            </ol>
            <p class="hero__body t-body-sm">
              ${g.session.going.length
                ? g.session.going.map((p) => who(p).name).join(', ') + ' going'
                : 'Nobody has said yes yet'}
            </p>
            ${g.joined ? html`
              <div class="study-hero__actions">
                <button class="${cls('btn', going ? 'btn--ghost study-hero__alt' : 'btn--gold')}" type="button"
                        data-rsvp="${going ? 'no' : 'yes'}" aria-pressed="${going ? 'true' : 'false'}">
                  ${going ? 'You are going. Change' : 'I am in'}
                </button>
              </div>` : ''}
          </section>

          <section class="card study-panel" aria-labelledby="thread-h">
            <h2 id="thread-h" class="t-label">Thread</h2>
            <ul class="study-thread">
              ${g.messages.map((m) => html`
                <li class="study-msg">
                  <span class="avatar" aria-hidden="true">${who(m.who).initial}</span>
                  <span class="study-msg__body">
                    <span class="t-body-sm"><strong>${who(m.who).name}</strong> <span class="t-muted">${ago(m.at)}</span></span>
                    <span class="t-body">${m.text}</span>
                  </span>
                </li>`)}
            </ul>
            ${g.joined ? html`
              <form class="study-compose" data-compose>
                <label class="visually-hidden" for="msg">Message the group</label>
                <input class="input" id="msg" name="msg" placeholder="Ask the group something" autocomplete="off">
                <button class="icon-btn" type="submit" aria-label="Send">${icon('send')}</button>
              </form>` : html`<p class="t-body-sm t-muted">Join to post.</p>`}
          </section>
        </div>

        <aside class="study-split__rail">
          <section class="card study-panel" aria-labelledby="fin-h">
            <h2 id="fin-h" class="t-label">Finished today's lesson</h2>
            <ul class="study-people">
              ${g.members.map((p) => html`
                <li class="${cls('study-person', finished.includes(p) && 'is-done')}">
                  <span class="avatar" aria-hidden="true">${who(p).initial}</span>
                  <span class="t-body-sm">${who(p).name}</span>
                  ${finished.includes(p) ? html`<span class="study-person__mark">${icon('tick', 'icon--sm')}<span class="visually-hidden">finished</span></span>` : ''}
                </li>`)}
            </ul>
            <p class="t-body-sm t-muted">${finished.length} of ${plural(g.members.length, 'member')}. No scores, no ranking.</p>
          </section>
        </aside>
      </div>
    </div>`);
}

export function mount(root, params) {
  /* Bound once per root (see create.js): mount() runs again on every store
     commit here, and an unguarded compose handler would post the message once
     per accumulated copy. */
  if (root.__hcStudyGroupBound) return;
  root.__hcStudyGroupBound = true;
  on(root, 'click', '[data-join]', () => store.joinStudyGroup(params.id));
  on(root, 'click', '[data-rsvp]', (e, el) => store.rsvpStudySession(params.id, el.getAttribute('data-rsvp') === 'yes'));
  on(root, 'submit', '[data-compose]', (e, form) => {
    e.preventDefault();
    store.sendStudyMessage(params.id, new FormData(form).get('msg'));
  });
}
