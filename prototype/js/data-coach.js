/* ============================================================================
   HabitCrafts — data-coach.js
   THE COACH LAYER'S FIXTURES.                                  [D 2.0 §7]

   The habit layer's `enrolments` are deliberately ANONYMOUS: an author is
   measuring a cohort, and Practice Take Rate is a number about a book, not
   about a person. A coach is the opposite case. Everything here is a named
   individual, which is why this is a second fixture file rather than a few
   more fields on `data-practices.js`.

   THREE SHAPES, AND THE RULES THAT GOVERN THEM

   client    A person with a SEAT. The seat is money, so its three states are
             never collapsed: `invited` is free, unlimited and uncounted;
             `active` is billed (first 14 days free); `archived` is free,
             read-only and kept forever. A client's `habits` use the SAME
             shape as data.js habits — `history` is an array of ISO dates and
             is the only fact. Nothing here stores a streak or a percentage.

   goal      The thing the habits are FOR. First-class, because a coach does
             not sell habits, they sell an outcome someone wanted. A goal owns
             `habitIds`; progress is derived in store.js and defined once.

   proposal  A habit a coach has OFFERED. It is not a habit until the client
             accepts it and writes their own celebration line. [D 2.0 §7.4]

   `engagement` is per client, not per practice, because a real practice is
   mixed: some people are on a weekly call, some are moving through a cohort.
   Sessions exist only for the first kind, and nothing in the UI may assume
   they exist.
   ========================================================================= */

import { iso, daysAgo } from './data.js';

const EVERY_DAY = [0, 1, 2, 3, 4, 5, 6];
const WEEKDAYS = [1, 2, 3, 4, 5];

/**
 * Build a history array from a 14-character pattern.
 * Index 0 is thirteen days ago, the last character is today. `older` back-fills
 * that many consecutive kept days before the window, so a long-held habit can
 * carry a real 400-day record without 400 characters of fixture.
 */
function historyFrom(pattern, older = 0) {
  const out = [];
  const n = pattern.length;
  for (let i = 0; i < n; i++) {
    if (pattern[i] === '1') out.push(iso(daysAgo(n - 1 - i)));
  }
  for (let d = n; d < n + older; d++) out.push(iso(daysAgo(d)));
  return out;
}

function habit(id, behavior, prompt, pattern, opts = {}) {
  return {
    id,
    behavior,
    prompt,
    celebration: opts.celebration || '',
    why: opts.why || '',
    days: opts.days || EVERY_DAY,
    time: opts.time || null,
    category: opts.category || 'focus',
    archived: false,
    history: historyFrom(pattern, opts.older || 0),
  };
}

/* --------------------------------------------------------------------------
   CLIENTS

   The fixture is built to exercise every branch of the queue at once: someone
   going quiet, a session that needs preparing, an unanswered proposal, an
   invitation gone cold, a free period about to end, and seven people who need
   nothing. If a queue case cannot be produced by this file, the queue is
   inventing it.

   `hue` names a SEMANTIC TOKEN, never a hex. The palette is closed.
-------------------------------------------------------------------------- */

export const coachClients = [
  {
    id: 'c-marcus', name: 'Marcus Oyelaran', email: 'm.oyelaran@northlight.co',
    hue: 'clay', seat: 'active', engagement: 'oneToOne',
    invitedAt: iso(daysAgo(52)), acceptedAt: iso(daysAgo(46)), archivedAt: null,
    practiceId: 'longgame', week: 2, weeksRead: 1, weeksTotal: 6,
    habits: [
      habit('ch-marcus-1', 'Write the decision down before I make it',
        'After I open my notebook', '11111100000000', { older: 4 }),
    ],
  },
  {
    id: 'c-dana', name: 'Dana Whitfield', email: 'dana.whitfield@gmail.com',
    hue: 'brand', seat: 'active', engagement: 'oneToOne',
    invitedAt: iso(daysAgo(60)), acceptedAt: iso(daysAgo(53)), archivedAt: null,
    practiceId: 'longgame', week: 3, weeksRead: 3, weeksTotal: 6,
    habits: [
      habit('ch-dana-1', 'Ship one small thing before the inbox',
        'After I sit down at my desk', '11111101111111',
        { older: 398, celebration: 'Fist pump', days: WEEKDAYS }),
      habit('ch-dana-2', 'Close the laptop at 18:30',
        'After my last meeting', '00000000000000', { days: WEEKDAYS }),
    ],
  },
  {
    id: 'c-priya', name: 'Priya Raman', email: 'priya@ramanstudio.com',
    hue: 'brand', seat: 'active', engagement: 'oneToOne',
    invitedAt: iso(daysAgo(11)), acceptedAt: iso(daysAgo(9)), archivedAt: null,
    practiceId: 'longgame', week: 1, weeksRead: 1, weeksTotal: 6,
    habits: [
      habit('ch-priya-1', 'Name the one thing before opening anything else',
        'After I make coffee', '00000111101111'),
    ],
  },
  {
    id: 'c-owen', name: 'Owen Brandt', email: 'owen@brandtpartners.com',
    hue: 'brand', seat: 'active', engagement: 'oneToOne',
    invitedAt: iso(daysAgo(5)), acceptedAt: iso(daysAgo(3)), archivedAt: null,
    practiceId: 'longgame', week: 1, weeksRead: 1, weeksTotal: 6,
    habits: [
      habit('ch-owen-1', 'Ten minutes on the hard thing first',
        'After I sit down', '00000000000111'),
    ],
  },
  {
    id: 'c-aisha', name: 'Aisha Nwosu', email: 'aisha@nwosu.partners',
    hue: 'sage', seat: 'active', engagement: 'cohort', cohortId: 'co-autumn',
    invitedAt: iso(daysAgo(70)), acceptedAt: iso(daysAgo(66)), archivedAt: null,
    practiceId: 'longgame', week: 4, weeksRead: 4, weeksTotal: 6,
    habits: [
      habit('ch-aisha-1', 'Hand one thing over before I do it myself',
        'After the stand-up', '11111111011111', { older: 40 }),
    ],
  },
  {
    id: 'c-rafael', name: 'Rafael Ortiz', email: 'rafa.ortiz@gmail.com',
    hue: 'brand', seat: 'active', engagement: 'cohort', cohortId: 'co-autumn',
    invitedAt: iso(daysAgo(30)), acceptedAt: iso(daysAgo(24)), archivedAt: null,
    practiceId: 'longgame', week: 2, weeksRead: 2, weeksTotal: 6,
    habits: [
      habit('ch-rafael-1', 'Read one page of it before I criticise it',
        'After lunch', '01101101011010'),
    ],
  },
  {
    id: 'c-sam', name: 'Sam Okonjo', email: 'sam.okonjo@fastmail.com',
    hue: 'sage', seat: 'active', engagement: 'cohort', cohortId: 'co-autumn',
    invitedAt: iso(daysAgo(30)), acceptedAt: iso(daysAgo(25)), archivedAt: null,
    practiceId: 'longgame', week: 3, weeksRead: 2, weeksTotal: 6,
    habits: [
      habit('ch-sam-1', 'One walk without the phone', 'After I finish lunch',
        '11011011011011'),
    ],
  },
  {
    id: 'c-hannah', name: 'Hannah Reece', email: 'hannah.reece@outlook.com',
    hue: 'brand', seat: 'active', engagement: 'oneToOne',
    invitedAt: iso(daysAgo(40)), acceptedAt: iso(daysAgo(36)), archivedAt: null,
    practiceId: 'longgame', week: 3, weeksRead: 3, weeksTotal: 6,
    habits: [
      habit('ch-hannah-1', 'Ask one more question before answering',
        'After someone brings me a problem', '10110101101011'),
    ],
  },
  {
    id: 'c-nadia', name: 'Nadia Haddad', email: 'nadia@haddadco.com',
    hue: 'sage', seat: 'active', engagement: 'cohort', cohortId: 'co-autumn',
    invitedAt: iso(daysAgo(30)), acceptedAt: iso(daysAgo(26)), archivedAt: null,
    practiceId: 'longgame', week: 3, weeksRead: 1, weeksTotal: 6,
    habits: [
      habit('ch-nadia-1', 'Put the phone in the drawer at 21:00',
        'After I load the dishwasher', '11101110111011'),
    ],
  },

  /* Invitations. No seat, no charge, no data. */
  {
    id: 'c-tom', name: 'Tom Beaufort', email: 'tom.beaufort@outlook.com',
    hue: 'muted', seat: 'invited', engagement: 'oneToOne',
    invitedAt: iso(daysAgo(11)), acceptedAt: null, archivedAt: null,
    practiceId: 'longgame', week: 0, weeksRead: 0, weeksTotal: 6, habits: [],
  },
  {
    id: 'c-ellen', name: 'Ellen Park', email: 'ellen.park@fastmail.com',
    hue: 'muted', seat: 'invited', engagement: 'cohort', cohortId: 'co-autumn',
    invitedAt: iso(daysAgo(2)), acceptedAt: null, archivedAt: null,
    practiceId: 'longgame', week: 0, weeksRead: 0, weeksTotal: 6, habits: [],
  },
  {
    id: 'c-grace', name: 'Grace Mbeki', email: 'grace@mbekiadvisory.com',
    hue: 'muted', seat: 'invited', engagement: 'oneToOne',
    invitedAt: iso(daysAgo(4)), acceptedAt: null, archivedAt: null,
    practiceId: 'longgame', week: 0, weeksRead: 0, weeksTotal: 6, habits: [],
  },

  /* Archived. Free forever, read-only forever. Never billed again, never
     deleted: the category is full of products that broke that promise. */
  {
    id: 'c-jo', name: 'Jo Lindqvist', email: 'jo@lindqvist.se',
    hue: 'muted', seat: 'archived', engagement: 'oneToOne',
    invitedAt: iso(daysAgo(120)), acceptedAt: iso(daysAgo(115)), archivedAt: iso(daysAgo(43)),
    practiceId: 'longgame', week: 6, weeksRead: 6, weeksTotal: 6,
    habits: [
      habit('ch-jo-1', 'Say the hard sentence first', 'After I open the call',
        '00000000000000', { older: 0 }),
    ],
  },
  {
    id: 'c-peter', name: 'Peter Salk', email: 'p.salk@salkdesign.com',
    hue: 'muted', seat: 'archived', engagement: 'cohort', cohortId: 'co-spring',
    invitedAt: iso(daysAgo(150)), acceptedAt: iso(daysAgo(146)), archivedAt: iso(daysAgo(70)),
    practiceId: 'longgame', week: 4, weeksRead: 4, weeksTotal: 6, habits: [],
  },
];

/* --------------------------------------------------------------------------
   GOALS
   The outcome the habits are for. A coach sells this, not the habits.
   `habitIds` is the only link; progress is derived in store.js, once.
-------------------------------------------------------------------------- */

export const coachGoals = [
  {
    id: 'g-dana', clientId: 'c-dana', setAt: iso(daysAgo(53)),
    statement: 'Stop letting the day get eaten before I have made anything.',
    habitIds: ['ch-dana-1', 'ch-dana-2'],
  },
  {
    id: 'g-marcus', clientId: 'c-marcus', setAt: iso(daysAgo(46)),
    statement: 'Decide faster, and stop reopening decisions I already made.',
    habitIds: ['ch-marcus-1'],
  },
  {
    id: 'g-priya', clientId: 'c-priya', setAt: iso(daysAgo(9)),
    statement: 'Finish the one thing I actually promised this quarter.',
    habitIds: ['ch-priya-1'],
  },
  {
    id: 'g-owen', clientId: 'c-owen', setAt: iso(daysAgo(3)),
    statement: 'Start the day on the work that scares me, not the work that soothes me.',
    habitIds: ['ch-owen-1'],
  },
  {
    id: 'g-aisha', clientId: 'c-aisha', setAt: iso(daysAgo(66)),
    statement: 'Hand the operations work over without it falling over.',
    habitIds: ['ch-aisha-1'],
  },
  {
    id: 'g-rafael', clientId: 'c-rafael', setAt: iso(daysAgo(24)),
    statement: 'Be the person who read it properly before having a view.',
    habitIds: ['ch-rafael-1'],
  },
  {
    id: 'g-sam', clientId: 'c-sam', setAt: iso(daysAgo(25)),
    statement: 'Get an hour a day back from my own phone.',
    habitIds: ['ch-sam-1'],
  },
  {
    id: 'g-hannah', clientId: 'c-hannah', setAt: iso(daysAgo(36)),
    statement: 'Stop solving problems my team could solve without me.',
    habitIds: ['ch-hannah-1'],
  },
  {
    id: 'g-nadia', clientId: 'c-nadia', setAt: iso(daysAgo(26)),
    statement: 'Be in the room with my family in the evening, not next to it.',
    habitIds: ['ch-nadia-1'],
  },
];

/* --------------------------------------------------------------------------
   PROPOSALS
   Offered, never assigned. `celebration` is absent on purpose: the client
   writes it when they accept, which is the whole of [D 2.0 §7.4].
-------------------------------------------------------------------------- */

export const coachProposals = [
  {
    id: 'pr-priya-1', clientId: 'c-priya', goalId: 'g-priya',
    behavior: 'Ship one small thing before opening my inbox',
    prompt: 'After I sit down at my desk',
    sentAt: iso(daysAgo(8)), state: 'pending',
  },
  {
    id: 'pr-dana-2', clientId: 'c-dana', goalId: 'g-dana',
    behavior: 'Close the laptop at 18:30',
    prompt: 'After my last meeting',
    sentAt: iso(daysAgo(14)), state: 'accepted',
  },
  {
    id: 'pr-nadia-1', clientId: 'c-nadia', goalId: 'g-nadia',
    behavior: 'Leave the phone charging in the hall overnight',
    prompt: 'After I put the phone in the drawer',
    sentAt: iso(daysAgo(3)), state: 'pending',
  },
];

/* --------------------------------------------------------------------------
   SESSIONS
   Only for `oneToOne` clients. Cohort clients have none, and no surface may
   assume otherwise: the practice is mixed by design.
   `at` is a date; `inDays` is not stored, it is derived.
-------------------------------------------------------------------------- */

export const coachSessions = [
  { id: 's-dana-4',   clientId: 'c-dana',   n: 4, of: 12, at: iso(daysAgo(-1)) },
  { id: 's-hannah-6', clientId: 'c-hannah', n: 6, of: 12, at: iso(daysAgo(-4)) },
  { id: 's-marcus-3', clientId: 'c-marcus', n: 3, of: 8,  at: iso(daysAgo(-9)) },
  { id: 's-priya-2',  clientId: 'c-priya',  n: 2, of: 8,  at: iso(daysAgo(-6)) },
  { id: 's-owen-1',   clientId: 'c-owen',   n: 1, of: 8,  at: iso(daysAgo(-2)) },
];

/** The coach whose chair the reviewer is sitting in. */
export const coachProfile = {
  name: 'Ruth Alderman',
  initials: 'RA',
  practiceName: 'Alderman Coaching',
  seatPriceMonthly: 6,
  freeDays: 14,
};
