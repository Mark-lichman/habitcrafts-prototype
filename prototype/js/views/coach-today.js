/* ============================================================================
   HabitCrafts — views/coach-today.js
   THE COACH'S FRONT DOOR.  #/coach                              [D 2.0 §7.1]

   A QUEUE, NOT A DASHBOARD. A coach has about thirty minutes a week for this.
   A dashboard that shows everything is one they skim once and never open
   again — the same failure the research brief records on the shipping app's
   home screen. So the front door is a ranked list of things that want them,
   and everything else is a destination behind it.

   ONE LOUD OBJECT. Only rank 1 carries a saturated fill. Four coloured cards
   is four loud objects, which reads exactly the same as none. Rank is carried
   by a NUMBER, which is legitimate here because the list genuinely is a
   sequence: it is ordered by what breaks first.

   THE RULE IS PRINTED ON THE SCREEN, and `store.queueRule()` is the same
   source the sort uses. If the explanation and the behaviour could drift, the
   coach would stop trusting the order, and an order nobody trusts is worse
   than alphabetical.
   ========================================================================= */

import * as store from '../store.js';
import { flag } from '../config.js';
import { html, icon, on, cls } from '../ui.js';

export const meta = {
  title: 'Today',
  nav: 'coach',
  level: 0,
};

/* --------------------------------------------------------------------------
   ONE ENTRY
-------------------------------------------------------------------------- */

function card(item, i) {
  const loud = i === 0;
  return html`
    <li class="${cls('queue-card', loud && 'queue-card--loud')}">
      <span class="queue-card__rank" aria-hidden="true">${i + 1}</span>
      <div class="queue-card__body">
        <p class="queue-card__tag">${item.tag}</p>
        <h3 class="queue-card__title">${item.headline}</h3>
        <p class="queue-card__evidence">${item.evidence}</p>
      </div>
      <div class="queue-card__actions">
        <button class="btn btn--secondary btn--sm" type="button"
                data-secondary="${item.id}">${item.secondary}</button>
        <a class="btn btn--primary btn--sm" href="#/coach/client/${item.clientId}"
           data-primary="${item.id}">${item.primary}</a>
      </div>
    </li>`;
}

/* --------------------------------------------------------------------------
   THE OTHER HALF OF THE SCREEN

   Most people are fine, and saying so is what makes the queue believable. A
   queue with no denominator reads as a list of everything that is wrong.
-------------------------------------------------------------------------- */

function fineRow(c) {
  const k = store.keptDays(c);
  return html`
    <li>
      <a class="fine-row" href="#/coach/client/${c.id}">
        <span class="fine-row__name">${c.name}</span>
        ${keptStrip(store.keptSeries(c), 'kept-strip--sm')}
        <span class="fine-row__count">${k.kept} of ${k.of}</span>
      </a>
    </li>`;
}

/** The shared drawing. Blocks on the coach side because they are read straight
    down a column of rows; the client app draws the same history as dots,
    because there it is ambient rather than diagnostic. [D 2.0 §7.5] */
export function keptStrip(series, extra) {
  return html`
    <span class="${cls('kept-strip', extra)}" aria-hidden="true">
      ${series.map((d) => html`<span class="${cls('kept-cell',
        !d.scheduled ? 'kept-cell--off' : d.kept ? 'kept-cell--kept' : 'kept-cell--miss')}"></span>`)}
    </span>`;
}

/* --------------------------------------------------------------------------
   RENDER
-------------------------------------------------------------------------- */

export function render() {
  if (!flag('coach')) return String(unavailable());

  const queue = store.coachQueue();
  const fine = store.runningWithoutYou();
  const seats = store.seatCounts();
  const rule = store.queueRule();

  return String(html`
    <div class="page page--coach">
      <header class="page-head">
        <div class="page-head__text">
          <h1 class="t-h1">${headline(queue.length)}</h1>
          <p class="page-head__sub t-body">
            Ordered by what breaks first.
            ${fine.length
              ? html`The other ${fine.length} are running without you.`
              : ''}
          </p>
        </div>
      </header>

      <div class="coach-split">
        <section class="coach-split__main" aria-labelledby="queue-h">
          <h2 id="queue-h" class="visually-hidden">Things that want you</h2>
          ${queue.length
            ? html`<ul class="queue">${queue.map(card)}</ul>`
            : html`
              <div class="empty-state">
                <svg class="illus" viewBox="0 0 120 120" role="img"
                     aria-label="An empty tray">
                  <ellipse class="illus__ground" cx="60" cy="98" rx="34" ry="9"/>
                  <path class="illus__line" d="M30 70h60"/>
                  <rect class="illus__shape" x="34" y="44" width="52" height="22" rx="3"/>
                </svg>
                <p class="empty-state__title">Nothing wants you</p>
                <p class="empty-state__body t-body">
                  Everyone with a seat is checking in and nothing has gone quiet.
                  The app will still be here on Monday.
                </p>
              </div>`}
        </section>

        <aside class="coach-split__rail">
          <section class="card coach-panel" aria-labelledby="fine-h">
            <h2 id="fine-h" class="t-label">Running without you</h2>
            ${fine.length
              ? html`<ul class="fine-list">${fine.map(fineRow)}</ul>`
              : html`<p class="t-body-sm t-muted">Everyone is in the queue today.</p>`}
            <a class="btn btn--ghost btn--sm" href="#/coach/clients">See every client</a>
          </section>

          <!-- The rule, from the same function that does the sorting. -->
          <section class="coach-panel coach-panel--sunken" aria-labelledby="why-h">
            <h2 id="why-h" class="t-label">Why this order</h2>
            <ol class="rule-list">
              ${rule.map((line) => html`<li class="t-body-sm">${line}</li>`)}
            </ol>
          </section>

          <p class="privacy-note">
            ${icon('lock', 'icon--sm')}
            <span class="t-body-sm">
              Nothing here is built from what anyone wrote privately. Only
              whether they showed up.
            </span>
          </p>

          <section class="coach-panel coach-panel--quiet" aria-labelledby="bill-h">
            <h2 id="bill-h" class="t-label">Seats</h2>
            <p class="t-body-sm t-muted">
              ${seats.active} accepted, ${seats.invited} invited,
              ${seats.archived} archived.
            </p>
            <p class="t-body-sm">
              <strong class="bill-figure">$${store.monthlyBill().toFixed(2)}</strong>
              next month, for ${seats.billed} of ${seats.active} seats.
              ${seats.trial
                ? html`${seats.trial} still inside the first 14 days.`
                : ''}
            </p>
          </section>
        </aside>
      </div>
    </div>`);
}

function headline(n) {
  if (n === 0) return 'Nothing wants you';
  if (n === 1) return 'One thing wants you';
  return n + ' things want you';
}

function unavailable() {
  return html`
    <div class="page">
      <div class="empty-state">
        <p class="empty-state__title">The queue belongs to the coach product</p>
        <p class="empty-state__body t-body">
          Switch to <strong>Coach</strong> at the top of the screen to see it.
        </p>
        <a class="btn btn--primary" href="#/home">Back to today</a>
      </div>
    </div>`;
}

/* --------------------------------------------------------------------------
   MOUNT

   Only the SECONDARY action needs wiring: every primary opens the client, and
   a link needs no handler. The secondaries are the ones that change money or
   end something, so they are the ones that must be deliberate.
-------------------------------------------------------------------------- */

export function mount(root) {
  on(root, 'click', '[data-secondary]', (e, el) => {
    const item = store.coachQueue().find((q) => q.id === el.getAttribute('data-secondary'));
    if (!item) return;
    if (item.kind === 'money' && item.id.startsWith('q-cold-')) store.revokeInvite(item.clientId);
    else if (item.kind === 'money') store.archiveClient(item.clientId);
    else if (item.proposalId) store.withdrawProposal(item.proposalId);
    else window.location.hash = '#/coach/client/' + item.clientId;
  });
}
