/* ============================================================================
   HabitCrafts — views/coach-client.js
   ONE PERSON.  #/coach/client/:id                       [D 2.0 §7.3, §7.4]

   What the coach opens from the queue. Three things in order:

     1. WHAT THEY WANTED. The goal leads, because a coach does not sell habits,
        they sell an outcome somebody asked for. Habits are how, not why.
     2. WHAT HAPPENED. Kept days, material, the run that broke. Drawn, never
        scored: a percentage with no denominator on the screen is a number the
        coach cannot have an honest conversation about.
     3. WHAT THE COACH LEAVES. A proposal, never an assignment.

   THE PRIVACY FENCE IS DRAWN, NOT JUST RESPECTED. The count of private
   reflections is shown and their content is not, with the boundary named in
   words. An invisible boundary gets assumed away, and a client who suspects
   their coach is reading their journal stops writing honestly — which kills
   the product quietly and from the inside.

   MIXED BY DESIGN. `nextSession` is null for anyone in a cohort, and nothing
   on this screen may assume a session exists.
   ========================================================================= */

import * as store from '../store.js';
import { flag } from '../config.js';
import { html, icon, on, cls, plural } from '../ui.js';
import { refresh } from '../router.js';
import { keptStrip } from './coach-today.js';

export const meta = {
  title: 'Client',
  nav: 'coachClients',
  level: 1,
};

let proposing = false;
let editingGoal = false;

/* --------------------------------------------------------------------------
   RENDER
-------------------------------------------------------------------------- */

export function render(params) {
  if (!flag('coach')) return String(unavailable());
  const c = store.clientById(params && params.id);
  if (!c) return String(missing());

  const goal = store.goalFor(c.id);
  const k = store.keptDays(c);
  const silent = store.daysSilent(c);
  const session = store.nextSession(c.id);
  const pending = store.proposalsFor(c.id).filter((p) => p.state === 'pending');
  const archived = c.seat === 'archived';
  const invited = c.seat === 'invited';

  return String(html`
    <div class="page page--coach">

      <header class="client-head">
        <span class="${cls('disc', 'disc--lg', 'disc--' + c.hue)}" aria-hidden="true">
          ${c.name.split(' ').map((w) => w[0]).join('').slice(0, 2)}
        </span>
        <div class="client-head__text">
          <h1 class="t-h1">${c.name}</h1>
          <p class="t-body-sm t-muted">
            ${c.engagement === 'cohort' ? 'In a cohort' : 'One to one'}
            ${session ? ' · session ' + session.n + ' of ' + session.of + ' on ' + shortDate(session.at) : ''}
            ${invited ? ' · invited, no seat yet' : ''}
            ${archived ? ' · archived ' + c.archivedAt + ', read only' : ''}
          </p>
        </div>
        <div class="client-head__actions">
          ${archived
            ? html`<button class="btn btn--secondary" type="button" data-restore>Restore the seat</button>`
            : invited
              ? html`<button class="btn btn--secondary" type="button" data-resend>Send again</button>`
              : html`<button class="btn btn--quiet-danger" type="button" data-archive>Archive</button>`}
        </div>
      </header>

      <!-- 1 · WHAT THEY WANTED -->
      <section class="card goal-card" aria-labelledby="goal-h">
        <h2 id="goal-h" class="t-label">What they are working on</h2>
        ${editingGoal
          ? html`
            <form data-goal-form>
              <label class="field">
                <span class="visually-hidden">Their goal</span>
                <input class="input" type="text" name="statement"
                       value="${goal ? goal.statement : ''}" required>
              </label>
              <div class="goal-card__actions">
                <button class="btn btn--secondary btn--sm" type="button" data-goal-cancel>Cancel</button>
                <button class="btn btn--primary btn--sm" type="submit">Save</button>
              </div>
            </form>`
          : html`
            <p class="goal-card__statement">
              ${goal ? goal.statement : 'No goal set yet.'}
            </p>
            <div class="goal-card__meta">
              ${goal ? html`
                <span class="t-body-sm t-muted">
                  ${plural(goal.habitIds.length, 'habit')} working toward it ·
                  ${goalLine(goal)}
                </span>` : ''}
              <button class="btn btn--ghost btn--sm" type="button" data-goal-edit>
                ${goal ? 'Reword it' : 'Set a goal'}
              </button>
            </div>`}
      </section>

      ${invited ? html`
        <section class="card coach-panel">
          <p class="t-body">
            Nothing to show yet. ${c.name.split(' ')[0]} was invited
            ${c.invitedAt} and has not accepted, so there is no seat, no charge
            and no record.
          </p>
        </section>`
      : html`
        <!-- 2 · WHAT HAPPENED -->
        <section class="card" aria-labelledby="since-h">
          <div class="section-head">
            <h2 id="since-h" class="t-h3">What happened</h2>
            <span class="t-body-sm t-muted">the last 14 days</span>
          </div>

          <div class="kept-headline">
            ${keptStrip(store.keptSeries(c), 'kept-strip--lg')}
            <div class="kept-headline__text">
              <span class="kept-headline__value">${k.kept} of ${k.of}</span>
              <span class="t-body-sm t-muted">${missLine(k, silent)}</span>
            </div>
          </div>

          <ul class="fact-list">
            <li class="${cls('fact', c.weeksRead < c.week && 'fact--warn')}">
              Week ${c.week} of ${c.weeksTotal}, and has read ${c.weeksRead}.
              ${c.weeksRead < c.week ? 'The material is waiting.' : ''}
            </li>
            ${c.habits.map((h) => html`
              <li class="fact">
                <strong>${h.behavior}</strong>, ${h.prompt}.
                ${h.celebration
                  ? html`They celebrate with: <em>${h.celebration}</em>`
                  : html`<span class="t-muted">They have not written a celebration yet.</span>`}
              </li>`)}
          </ul>

          <!-- The fence, in words, on the screen. -->
          <p class="privacy-note privacy-note--boxed">
            ${icon('lock', 'icon--sm')}
            <span class="t-body-sm">
              ${c.name.split(' ')[0]} has written privately in this period. You
              cannot read it, and they were told that when they accepted the
              seat. Ask about it instead.
            </span>
          </p>
        </section>

        <!-- 3 · WHAT THE COACH LEAVES -->
        <section class="card" aria-labelledby="leave-h">
          <div class="section-head">
            <h2 id="leave-h" class="t-h3">What you leave them</h2>
            ${!proposing && !archived
              ? html`<button class="btn btn--primary btn--sm" type="button" data-propose-open>Propose a habit</button>`
              : ''}
          </div>

          ${pending.length ? html`
            <ul class="proposal-list">
              ${pending.map((p) => html`
                <li class="proposal">
                  <div class="proposal__body">
                    <span class="t-label">Waiting since ${p.sentAt}</span>
                    <strong class="proposal__behavior">${p.behavior}</strong>
                    <span class="t-body-sm t-muted">${p.prompt}</span>
                  </div>
                  <button class="btn btn--quiet-danger btn--sm" type="button"
                          data-withdraw="${p.id}">Withdraw</button>
                </li>`)}
            </ul>` : ''}

          ${proposing ? proposeForm(c) : ''}

          ${!pending.length && !proposing
            ? html`<p class="t-body-sm t-muted">Nothing is waiting on them.</p>`
            : ''}
        </section>`}
    </div>`);
}

/* A proposal has no celebration field, and the disabled row says why. This is
   the single most load-bearing detail on the screen. [D 2.0 §7.4] */
function proposeForm(c) {
  const first = c.name.split(' ')[0];
  return html`
    <form class="propose-form" data-propose-form>
      <label class="field">
        <span class="field__label">What they will do</span>
        <input class="input" type="text" name="behavior" autocomplete="off" required>
      </label>
      <label class="field">
        <span class="field__label">When</span>
        <input class="input" type="text" name="prompt" autocomplete="off"
               placeholder="After I…" required>
      </label>
      <div class="field field--locked">
        <span class="field__label">How they will celebrate</span>
        <p class="field__locked-note">
          ${first} writes this when they accept. The app hands it back to them
          at every check-in, so it has to be in their words.
        </p>
      </div>
      <div class="propose-form__actions">
        <button class="btn btn--secondary" type="button" data-propose-cancel>Cancel</button>
        <button class="btn btn--primary" type="submit">Send it to ${first}</button>
      </div>
    </form>`;
}

/* views may not import data.js, so the one date format this screen needs
   lives here rather than reaching past the store. */
function shortDate(isoDate) {
  const d = new Date(isoDate + 'T00:00:00');
  return d.getDate() + ' ' + d.toLocaleString('en-GB', { month: 'short' });
}

function goalLine(goal) {
  const p = store.goalProgress(goal.id);
  return p.of ? p.kept + ' of ' + p.of + ' days kept toward it' : 'nothing recorded yet';
}

function missLine(k, silent) {
  if (silent === null) return 'Nothing recorded yet.';
  if (silent === 0) return 'Checked in today.';
  if (k.kept === k.of) return 'Every scheduled day.';
  return 'Last checked in ' + plural(silent, 'day') + ' ago.';
}

function unavailable() {
  return html`
    <div class="page">
      <div class="empty-state">
        <p class="empty-state__title">This belongs to the coach product</p>
        <a class="btn btn--primary" href="#/home">Back to today</a>
      </div>
    </div>`;
}

function missing() {
  return html`
    <div class="page">
      <div class="empty-state">
        <p class="empty-state__title">No such client</p>
        <p class="empty-state__body t-body">
          The seat may have been revoked, which removes the invitation and
          nothing else.
        </p>
        <a class="btn btn--primary" href="#/coach/clients">Back to the roster</a>
      </div>
    </div>`;
}

/* --------------------------------------------------------------------------
   MOUNT
-------------------------------------------------------------------------- */

export function mount(root, params) {
  const id = params && params.id;

  on(root, 'click', '[data-goal-edit]', () => { editingGoal = true; refresh(); });
  on(root, 'click', '[data-goal-cancel]', () => { editingGoal = false; refresh(); });
  on(root, 'submit', '[data-goal-form]', (e, el) => {
    e.preventDefault();
    store.setGoal(id, new FormData(el).get('statement'));
    editingGoal = false;
  });

  on(root, 'click', '[data-propose-open]', () => { proposing = true; refresh(); });
  on(root, 'click', '[data-propose-cancel]', () => { proposing = false; refresh(); });
  on(root, 'submit', '[data-propose-form]', (e, el) => {
    e.preventDefault();
    const d = new FormData(el);
    store.proposeHabit(id, { behavior: d.get('behavior'), prompt: d.get('prompt') });
    proposing = false;
  });

  on(root, 'click', '[data-withdraw]', (e, el) => store.withdrawProposal(el.getAttribute('data-withdraw')));
  on(root, 'click', '[data-archive]', () => store.archiveClient(id));
  on(root, 'click', '[data-restore]', () => store.restoreClient(id));
  on(root, 'click', '[data-resend]', () => store.resendInvite(id));
}
