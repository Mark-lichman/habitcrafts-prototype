/* ============================================================================
   HabitCrafts — views/coach-clients.js
   THE ROSTER, AND THE BILL.  #/coach/clients                    [D 2.0 §7.2]

   A seat is money, so this screen never collapses the three states:

     invited    free, unlimited, uncounted. Costs nothing to send and nothing
                to revoke. There is no data behind it because there is no seat.
     active     billed, after a free first 14 days.
     archived   free forever, read-only forever, never deleted.

   THERE IS NO SINGLE "REMOVE" BUTTON, and there must never be one. Revoking
   an invitation destroys nothing; archiving a client ends a relationship but
   keeps every word of it. A UI that offers one control for both will
   eventually throw away somebody's year.

   The bill is always reconcilable: accepted, billed, and why they differ.
   A coach who cannot predict the invoice churns.
   ========================================================================= */

import * as store from '../store.js';
import { flag } from '../config.js';
import { html, icon, on, cls } from '../ui.js';
import { refresh } from '../router.js';
import { keptStrip } from './coach-today.js';

export const meta = {
  title: 'Clients',
  nav: 'coachClients',
  level: 0,
};

const FILTERS = [
  { id: 'all',      label: 'Everyone' },
  { id: 'active',   label: 'Accepted' },
  { id: 'invited',  label: 'Invited' },
  { id: 'archived', label: 'Archived' },
];

let filter = 'all';
let inviting = false;

/* --------------------------------------------------------------------------
   ONE ROW
-------------------------------------------------------------------------- */

function seatChip(c) {
  if (c.seat === 'invited') {
    return html`<span class="seat-chip seat-chip--invited">Invited</span>`;
  }
  if (c.seat === 'archived') {
    return html`<span class="seat-chip seat-chip--archived">Archived</span>`;
  }
  const left = store.trialDaysLeft(c);
  return left !== null
    ? html`<span class="seat-chip seat-chip--trial">Free for ${left} more days</span>`
    : html`<span class="seat-chip seat-chip--active">Billing</span>`;
}

function row(c) {
  const invited = c.seat === 'invited';
  const archived = c.seat === 'archived';
  const k = invited ? null : store.keptDays(c);
  const goal = store.goalFor(c.id);

  return html`
    <li class="roster-row">
      <a class="roster-row__who" href="#/coach/client/${c.id}">
        <span class="${cls('disc', 'disc--' + c.hue)}" aria-hidden="true">${initials(c)}</span>
        <span class="roster-row__names">
          <span class="roster-row__name">${c.name}</span>
          <span class="roster-row__sub">${goal ? goal.statement : c.email}</span>
        </span>
      </a>

      <span class="roster-row__seat">${seatChip(c)}</span>

      <span class="roster-row__where t-body-sm">
        ${invited ? 'Not started' : 'Week ' + c.week + ' of ' + c.weeksTotal}
      </span>

      <span class="roster-row__kept">
        ${invited
          ? html`<span class="t-body-sm t-muted">No seat yet</span>`
          : html`${keptStrip(store.keptSeries(c))}
                 <span class="roster-row__count">${k.kept} of ${k.of}</span>`}
      </span>

      <span class="roster-row__actions">
        ${invited ? html`
          <button class="btn btn--secondary btn--sm" type="button" data-resend="${c.id}">Send again</button>
          <button class="btn btn--quiet-danger btn--sm" type="button" data-revoke="${c.id}">Revoke</button>`
        : archived ? html`
          <button class="btn btn--secondary btn--sm" type="button" data-restore="${c.id}">Restore</button>`
        : html`
          <button class="btn btn--quiet-danger btn--sm" type="button" data-archive="${c.id}">Archive</button>
          <a class="btn btn--secondary btn--sm" href="#/coach/client/${c.id}">Open</a>`}
      </span>
    </li>`;
}

function initials(c) {
  return c.name.split(' ').map((w) => w[0]).join('').slice(0, 2);
}

/* --------------------------------------------------------------------------
   RENDER
-------------------------------------------------------------------------- */

export function render() {
  if (!flag('coach')) return String(unavailable());

  const seats = store.seatCounts();
  const all = store.state.clients;
  const shown = filter === 'all' ? all : all.filter((c) => c.seat === filter);

  return String(html`
    <div class="page page--coach">
      <header class="page-head">
        <div class="page-head__text">
          <h1 class="t-h1">Clients</h1>
          <p class="page-head__sub t-body">
            ${seats.active} people have a seat.
            ${seats.invited} ${seats.invited === 1 ? 'invitation is' : 'invitations are'} still out.
          </p>
        </div>
        <button class="btn btn--primary" type="button" data-invite-open>Invite a client</button>
      </header>

      ${inviting ? inviteForm() : ''}

      <!-- The pricing mechanic, made legible. An invitation is not a seat. -->
      <section class="card seat-strip" aria-label="Seats and billing">
        <div class="seat-stat">
          <span class="seat-stat__value">${seats.invited}</span>
          <span class="seat-stat__label">Invited · free and uncounted</span>
        </div>
        <div class="seat-stat">
          <span class="seat-stat__value">${seats.active}</span>
          <span class="seat-stat__label">
            Accepted${seats.trial ? ' · ' + seats.trial + ' still in the first 14 days' : ''}
          </span>
        </div>
        <div class="seat-stat">
          <span class="seat-stat__value">${seats.archived}</span>
          <span class="seat-stat__label">Archived · free, kept forever</span>
        </div>
        <div class="seat-strip__bill">
          <span class="bill-figure">$${store.monthlyBill().toFixed(2)}</span>
          <span class="t-body-sm t-muted">next month, for ${seats.billed} of ${seats.active} seats</span>
        </div>
      </section>

      <div class="chip-row" role="group" aria-label="Filter clients">
        ${FILTERS.map((f) => html`
          <button class="${cls('chip', filter === f.id && 'is-selected')}" type="button"
                  aria-pressed="${filter === f.id ? 'true' : 'false'}"
                  data-filter="${f.id}">${f.label}</button>`)}
      </div>

      <ul class="roster">${shown.map(row)}</ul>

      <p class="privacy-note">
        ${icon('lock', 'icon--sm')}
        <span class="t-body-sm">
          What a client writes for themselves stays theirs. Reflections and
          journal entries never appear on this screen.
        </span>
      </p>
    </div>`);
}

function inviteForm() {
  return html`
    <form class="card invite-form" data-invite-form>
      <h2 class="t-h3">Invite a client</h2>
      <p class="t-body-sm t-muted">
        Invitations are free and unlimited. A seat starts, and billing starts,
        only when they accept.
      </p>
      <div class="invite-form__fields">
        <label class="field">
          <span class="field__label">Their name</span>
          <input class="input" type="text" name="name" autocomplete="off" required>
        </label>
        <label class="field">
          <span class="field__label">Email</span>
          <input class="input" type="email" name="email" autocomplete="off">
        </label>
      </div>
      <div class="invite-form__actions">
        <button class="btn btn--secondary" type="button" data-invite-cancel>Cancel</button>
        <button class="btn btn--primary" type="submit">Send the invitation</button>
      </div>
    </form>`;
}

function unavailable() {
  return html`
    <div class="page">
      <div class="empty-state">
        <p class="empty-state__title">The roster belongs to the coach product</p>
        <a class="btn btn--primary" href="#/home">Back to today</a>
      </div>
    </div>`;
}

/* --------------------------------------------------------------------------
   MOUNT
-------------------------------------------------------------------------- */

export function mount(root) {
  on(root, 'click', '[data-filter]', (e, el) => {
    filter = el.getAttribute('data-filter');
    refresh();
  });

  on(root, 'click', '[data-invite-open]', () => { inviting = true; refresh(); });
  on(root, 'click', '[data-invite-cancel]', () => { inviting = false; refresh(); });

  on(root, 'submit', '[data-invite-form]', (e, el) => {
    e.preventDefault();
    const data = new FormData(el);
    store.inviteClient({ name: data.get('name'), email: data.get('email') });
    inviting = false;
  });

  on(root, 'click', '[data-resend]', (e, el) => store.resendInvite(el.getAttribute('data-resend')));
  on(root, 'click', '[data-revoke]', (e, el) => store.revokeInvite(el.getAttribute('data-revoke')));
  on(root, 'click', '[data-archive]', (e, el) => store.archiveClient(el.getAttribute('data-archive')));
  on(root, 'click', '[data-restore]', (e, el) => store.restoreClient(el.getAttribute('data-restore')));
}
