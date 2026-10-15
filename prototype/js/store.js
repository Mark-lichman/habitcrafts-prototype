/* ============================================================================
   HabitCrafts — store.js
   IN-MEMORY STATE + DERIVED SELECTORS.

   Small on purpose. This is a prototype, not an app framework: one object, one
   subscriber list, a handful of mutations, and pure selectors that compute
   everything else. There is no reducer, no immutability discipline and no
   middleware, because none of those would pay for themselves at this size.

   THE ONE RULE: mutate through a mutation, never by hand. Every mutation ends
   with `commit()`, which persists to sessionStorage and notifies subscribers.
   If you write `store.state.habits.push(...)` from a view, no screen updates
   and the reload loses it.

   ------------------------------------------------------------------------
   PERSISTENCE
   ------------------------------------------------------------------------
   sessionStorage, key `hc:proto:v1`, whole-state JSON. sessionStorage rather
   than localStorage on purpose: a prototype that remembers yesterday's demo
   is a prototype nobody can hand to the next reviewer. Close the tab and it is
   the seed data again. Theme and motion are the exception — HC owns those and
   keeps them in localStorage, because a reviewer sets dark mode once.

   Bump STORAGE_KEY's version if you change the state shape; a stale blob from
   an older shape is dropped rather than migrated.

   ------------------------------------------------------------------------
   NOTIFY PAYLOAD — read this before writing a view
   ------------------------------------------------------------------------
   Subscribers are called `fn(state, event)` where event is
   `{ type, id, origin }`.

   `origin` is the important one. When the check-in comes from the DOM — the
   user pressing and holding a ring — prototype.js has ALREADY animated the
   card, drawn the checkmark, run the flecks, unfurled the echo and reordered
   the list. If the Home view then re-rendered, it would throw all of that away
   mid-flight and the signature moment would become a flicker. So DOM-originated
   events carry `origin: 'dom'`, and the view that owns that DOM skips its
   re-render. Every OTHER view re-renders normally, which is exactly right:
   Progress genuinely does need to redraw when a habit is checked in on Home.

   See views/home.js for the canonical handling of this.
   ========================================================================= */

import * as data from './data.js';
import { iso, today, daysAgo } from './data.js';
import { fixtureAdapter } from './persistence.js';
import { convert } from './data-practices.js';
import { coachProfile as coach } from './data-coach.js';
import { STUDY_SHEETS, STUDY_PEOPLE, STUDY_CUES, STUDY_PLACES, STUDY_TIMES } from './data-study.js';

/* --------------------------------------------------------------------------
   1. SEED + HYDRATE

   WHERE THE DATA COMES FROM IS NOT THIS FILE'S BUSINESS. It asks an adapter
   (see persistence.js) for a seed and for whatever was saved, and hands it
   back on every commit. Swapping fixtures for a real backend is
   `store.configure(myAdapter)` at boot and nothing else — which is the single
   change that lets this prototype become the production front end rather than
   a thing production is written from.
-------------------------------------------------------------------------- */

let adapter = fixtureAdapter;

function hydrate() {
  const fresh = adapter.seed();
  const saved = adapter.load();
  /* Shallow merge: saved keys win, missing keys fall back to the seed, so a
     state shape gaining a key does not need a migration. */
  return saved ? Object.assign(fresh, saved) : fresh;
}

export const state = hydrate();

/**
 * Install a different persistence adapter and re-hydrate from it.
 * Call this BEFORE `router.start()` — a view that has already rendered is
 * holding references into the old state object.
 *
 *     store.configure(firestoreAdapter({ uid }))   // js/adapters/firestore.js
 */
export function configure(next) {
  adapter = next || fixtureAdapter;
  const fresh = hydrate();
  Object.keys(state).forEach((k) => { delete state[k]; });
  Object.assign(state, fresh);
  memo.clear();
  /* A backend that pushes changes feeds them in here. Fixtures never do. */
  if (adapter.watch) {
    adapter.watch((patch) => {
      Object.assign(state, patch);
      commit({ type: 'remote', origin: 'remote' });
    });
  }
  commit({ type: 'configure' });
}

/* --------------------------------------------------------------------------
   2. SUBSCRIBE / NOTIFY / PERSIST
-------------------------------------------------------------------------- */

const subscribers = new Set();

/** subscribe(fn) → unsubscribe(). Views MUST call the returned function in
    their `destroy()` or they leak and re-render after being unmounted. */
export function subscribe(fn) {
  subscribers.add(fn);
  return () => subscribers.delete(fn);
}

function persist() {
  adapter.save(state);
}

function commit(event) {
  memo.clear();
  persist();
  subscribers.forEach((fn) => fn(state, event || { type: 'change' }));
}

/* --------------------------------------------------------------------------
   3. MUTATIONS
   Every one is small, obvious, and does no validation — that is deliberate
   prototype scope. [README §11]
-------------------------------------------------------------------------- */

export function habitById(id) {
  return state.habits.find((h) => h.id === id) || null;
}

/**
 * Complete a habit for a date (default today).
 * Returns the milestone the streak just crossed (7 / 30 / 100 / 365) or null,
 * so the caller can decide whether to fire the moment. The store does NOT fire
 * it itself — firing is a view concern and depends on once-per-session rules.
 */
export function checkIn(id, opts = {}) {
  const h = habitById(id);
  if (!h) return null;
  const key = iso(opts.date || today());
  if (!h.history.includes(key)) h.history.push(key);

  /* Invalidate BEFORE reading the streak back. The selectors are memoised per
     commit, and commit() has not run yet — without this, streakOf() returns the
     value it cached before today was added and the milestone fires one day
     early (or not at all). Any code that reads a selector between a mutation
     and its commit must do the same. */
  memo.clear();

  const days = streakOf(h);
  commit({ type: 'checkin', id, origin: opts.origin || 'app' });
  return data.MILESTONES.includes(days) ? days : null;
}

export function undoCheckIn(id, opts = {}) {
  const h = habitById(id);
  if (!h) return;
  const key = iso(opts.date || today());
  h.history = h.history.filter((d) => d !== key);
  memo.clear();
  commit({ type: 'undo', id, origin: opts.origin || 'app' });
}

/**
 * fields: { behavior, prompt, celebration, why, days, time, category }
 * Only `behavior` is really required; the rest fall back to sane blanks,
 * because the prototype does no validation.
 */
export function createHabit(fields = {}) {
  const h = {
    id: 'h-' + Math.random().toString(36).slice(2, 9),
    behavior: fields.behavior || 'New habit',
    prompt: fields.prompt || '',
    celebration: fields.celebration || 'Nice.',
    why: fields.why || '',
    days: fields.days && fields.days.length ? fields.days : [0, 1, 2, 3, 4, 5, 6],
    time: fields.time || '',
    category: fields.category || 'c-health',
    archived: false,
    history: [],
  };
  state.habits.push(h);
  commit({ type: 'create', id: h.id, origin: fields.origin || 'app' });
  return h;
}

export function archiveHabit(id) {
  const h = habitById(id);
  if (!h) return;
  h.archived = true;
  commit({ type: 'archive', id });
}

export function restoreHabit(id) {
  const h = habitById(id);
  if (!h) return;
  h.archived = false;
  commit({ type: 'restore', id });
}

export function sendMessage(groupId, text) {
  const g = state.groups.find((x) => x.id === groupId);
  if (!g || !text.trim()) return;
  g.messages.push({
    id: 'm-' + Math.random().toString(36).slice(2, 8),
    who: state.user.id,
    text: text.trim(),
    at: new Date().toISOString(),
  });
  commit({ type: 'message', id: groupId });
}

export function dismissLesson(id) {
  if (!state.dismissedLessons.includes(id)) state.dismissedLessons.push(id);
  commit({ type: 'lesson-dismiss', id });
}

export function markLessonRead(id) {
  const l = state.lessons.find((x) => x.id === id);
  if (!l || l.read) return;
  l.read = true;
  commit({ type: 'lesson-read', id });
}

export function acceptInvitation(id) {
  state.invitations = state.invitations.filter((i) => i.id !== id);
  commit({ type: 'invitation', id });
}

/* Theme and motion live in HC (it owns the <html> attributes and the
   localStorage the reviewer expects to persist). The store mirrors them so the
   harness and any view can read the current value from one place. */
export function setTheme(mode) {
  state.theme = mode;
  if (window.HC) window.HC.setTheme(mode);
  commit({ type: 'theme', id: mode });
}

export function setMotion(mode) {
  state.motion = mode;
  if (window.HC) window.HC.setMotion(mode);
  commit({ type: 'motion', id: mode });
}

export function setQuickCheckIn(on) {
  state.user.quickCheckIn = !!on;
  document.documentElement.setAttribute('data-quick-checkin', String(!!on));
  commit({ type: 'quick-checkin' });
}

/** Back to the seed. The harness's "Reset data" button. */
export function resetAll() {
  if (adapter.clear) adapter.clear();
  const fresh = adapter.seed();
  Object.keys(state).forEach((k) => { delete state[k]; });
  Object.assign(state, fresh);
  commit({ type: 'reset' });
}

/* --------------------------------------------------------------------------
   4. DERIVED SELECTORS — pure functions over state. Nothing here writes.

   Memoised per commit: `memo` is cleared by commit(), so a selector can be
   called freely inside a render loop without recomputing a 520-day scan for
   every card.
-------------------------------------------------------------------------- */

const memo = new Map();
function cached(key, fn) {
  if (memo.has(key)) return memo.get(key);
  const v = fn();
  memo.set(key, v);
  return v;
}

export function isScheduled(habit, d) {
  return habit.days.includes((d || today()).getDay());
}

export function isDoneOn(habit, d) {
  return habit.history.includes(iso(d || today()));
}

/** Active habits scheduled for today, incomplete first, completed sunk to the
    bottom — the same order the CSS `order` property produces, so the initial
    render and the post-check-in reorder agree. */
export function todayHabits() {
  const d = today();
  return state.habits
    .filter((h) => !h.archived && isScheduled(h, d))
    .sort((a, b) => {
      const da = isDoneOn(a, d) ? 1 : 0;
      const db = isDoneOn(b, d) ? 1 : 0;
      if (da !== db) return da - db;
      return (a.time || '').localeCompare(b.time || '');
    });
}

export function activeHabits() {
  return state.habits.filter((h) => !h.archived);
}

export function archivedHabits() {
  return state.habits.filter((h) => h.archived);
}

/**
 * Current streak, counted in SCHEDULED days, not calendar days.
 * An open day (scheduled, today, not yet done) is not a break — the streak is
 * measured to yesterday until you check in. That is why opening the app in the
 * morning never shows your streak dropping to zero.
 */
export function streakOf(habit) {
  return cached('streak:' + habit.id, () => {
    const set = new Set(habit.history);
    let d = today();
    if (isScheduled(habit, d) && !set.has(iso(d))) d = daysAgo(1, d);
    let n = 0;
    for (let guard = 0; guard < 3000; guard++) {
      if (habit.days.includes(d.getDay())) {
        if (!set.has(iso(d))) break;
        n++;
      }
      d = daysAgo(1, d);
    }
    return n;
  });
}

/** The longest run ever. The GILD reads this, not the current streak — a mark
    records what you did, and survives a break. [D §2.4] */
export function bestStreakOf(habit) {
  return cached('best:' + habit.id, () => {
    if (!habit.history.length) return 0;
    const set = new Set(habit.history);
    const sorted = habit.history.slice().sort();
    const d = new Date(sorted[0] + 'T00:00:00');
    const end = today();
    let best = 0, run = 0;
    while (d <= end) {
      if (habit.days.includes(d.getDay())) {
        if (set.has(iso(d))) { run++; if (run > best) best = run; }
        else run = 0;
      }
      d.setDate(d.getDate() + 1);
    }
    return best;
  });
}

/** 0 | 7 | 30 | 100 | 365 → the `.habit-card--gild-N` modifier. */
export function gildOf(habit) {
  const best = bestStreakOf(habit);
  let tier = 0;
  data.MILESTONES.forEach((m) => { if (best >= m) tier = m; });
  return tier;
}

/** The day arc: { done, total, complete }. Total is today's scheduled habits. */
export function dayProgress() {
  const list = todayHabits();
  const done = list.filter((h) => isDoneOn(h)).length;
  return { done, total: list.length, complete: list.length > 0 && done === list.length };
}

/** Any habit checked in on this date? Drives the calendar's day cells. */
export function dayState(d) {
  const due = state.habits.filter((h) => !h.archived && isScheduled(h, d));
  if (!due.length) return { state: 'none', done: 0, total: 0 };
  const done = due.filter((h) => isDoneOn(h, d)).length;
  return {
    state: done === 0 ? 'none' : done === due.length ? 'done' : 'partial',
    done, total: due.length,
  };
}

/** The last `n` days, newest last — the week strip and the calendar grid. */
export function recentDays(n) {
  const out = [];
  for (let i = n - 1; i >= 0; i--) {
    const d = daysAgo(i);
    out.push(Object.assign({ date: d, iso: iso(d) }, dayState(d)));
  }
  return out;
}

/** Days in the last `n` with at least one check-in. "4 of 5 days". */
export function daysWithCheckIn(n) {
  return recentDays(n).filter((d) => d.state !== 'none').length;
}

/** The account-wide streak: consecutive days with at least one check-in. */
export function overallStreak() {
  return cached('overall', () => {
    let d = today();
    if (dayState(d).state === 'none') d = daysAgo(1, d);
    let n = 0;
    for (let guard = 0; guard < 3000; guard++) {
      if (dayState(d).state === 'none') break;
      n++;
      d = daysAgo(1, d);
    }
    return n;
  });
}

/* --------------------------------------------------------------------------
   5. MILESTONES
   The store reports a crossing; it does not decide whether to celebrate.
   "The moment fires once per session; the mark is permanent" [D §2.4] is
   enforced inside HC.fireMilestone, which already owns that latch — one hook,
   one owner. checkIn() returns the crossed tier and app.js hands it to HC.
-------------------------------------------------------------------------- */

/** Would checking this habit in today cross a milestone? Used by views that
    want to foreshadow one; the actual firing goes through checkIn's return. */
export function milestoneAhead(habit) {
  if (isDoneOn(habit)) return null;
  const next = streakOf(habit) + 1;
  return data.MILESTONES.includes(next) ? next : null;
}

/* --------------------------------------------------------------------------
   6. THE KNOWLEDGE LAYER — sources, Practices, enrolments, Spaces   [#5 #6 #9]

   A Practice is a source turned into weeks of lessons, recall checks and
   candidate habits. It is what all three business-model experiments sell; only
   the payer changes. See docs on issue #1.

   The rules from the habit layer carry over unchanged, and they are the reason
   this section is short:

     · Derive, never store a second fact. There is no `ptr` field for the same
       reason there is no `streak` field — a stored number is a second fact that
       can disagree with the first. [#9]
     · Mutate through a mutation. Every one ends in commit().
     · The converter is not the store's business. `convert()` produces weeks;
       this file wraps them in identity, ownership and status.
-------------------------------------------------------------------------- */

export function sourceById(id) {
  return state.sources.find((s) => s.id === id) || null;
}

export function practiceById(id) {
  return state.practices.find((p) => p.id === id) || null;
}

export function publishedPractices() {
  return state.practices.filter((p) => p.status === 'published');
}

export function draftPractices() {
  return state.practices.filter((p) => p.status === 'draft');
}

/** Every lesson in a Practice, flattened, in reading order. */
export function practiceLessons(practice) {
  if (!practice) return [];
  return practice.weeks.reduce((all, w) => all.concat(w.lessons), []);
}

export function practiceLessonById(practice, lessonId) {
  return practiceLessons(practice).find((l) => l.id === lessonId) || null;
}

/**
 * Record a source. `rightsConfirmed` is required rather than defaulted:
 * an affirmative rights confirmation at upload is the whole copyright position
 * for E1, and a field that defaults to true is not a confirmation. [#2 §copyright]
 */
export function addSource(fields = {}) {
  const s = {
    id: 'src-' + Math.random().toString(36).slice(2, 9),
    title: fields.title || 'Untitled source',
    author: fields.author || '',
    kind: fields.kind || 'pdf',
    pages: fields.pages || 0,
    blurb: fields.blurb || '',
    corpus: fields.corpus || 'longgame',
    addedAt: iso(today()),
    rightsConfirmed: !!fields.rightsConfirmed,
  };
  state.sources.push(s);
  commit({ type: 'source-add', id: s.id });
  return s;
}

/**
 * Upload a source into a DRAFT Practice.
 *
 * Draft is not a default that a caller may override, and there is no
 * `publish: true` shortcut. Nothing publishes unreviewed — the author must
 * open each week and then call publishPractice() themselves. That is the
 * design constraint the whole creator experiment rests on, and the safest
 * place to enforce it is here, where every path has to come through. [#2 §3.4]
 */
export function bindSource(sourceId, opts = {}) {
  const source = sourceById(sourceId);
  if (!source) return null;
  const outputs = {
    lessons: opts.lessons !== false,
    checks: !!opts.checks,
    habits: opts.habits !== false,
  };
  const p = {
    id: 'prc-' + Math.random().toString(36).slice(2, 9),
    sourceId,
    title: source.title + ' — the practice',
    author: source.author,
    code: null,
    status: 'draft',
    publishedAt: null,
    outputs,
    prompt: opts.prompt || '',
    plan: null,
    mine: true,          /* made in this session — what the E3 wall counts */
    reviewedWeeks: [],
    weeks: convert(source, outputs, opts.prompt || ''),
  };
  state.practices.push(p);
  commit({ type: 'practice-build', id: p.id });
  return p;
}

/** Mark a week as opened in review. Publishing needs all of them. [#5] */
export function reviewWeek(practiceId, weekN) {
  const p = practiceById(practiceId);
  if (!p) return;
  if (!p.reviewedWeeks) p.reviewedWeeks = [];
  if (!p.reviewedWeeks.includes(weekN)) p.reviewedWeeks.push(weekN);
  commit({ type: 'practice-review', id: practiceId });
}

/** Can this draft be published yet? The review gate, in one place. */
export function readyToPublish(practice) {
  if (!practice || practice.status !== 'draft') return false;
  const seen = practice.reviewedWeeks || [];
  return practice.weeks.every((w) => seen.includes(w.n));
}

export function editLesson(practiceId, lessonId, fields = {}) {
  const p = practiceById(practiceId);
  const l = practiceLessonById(p, lessonId);
  if (!l) return;
  if (typeof fields.title === 'string') l.title = fields.title;
  if (typeof fields.standfirst === 'string') l.standfirst = fields.standfirst;
  l.edited = true;
  commit({ type: 'lesson-edit', id: lessonId });
}

export function removeLesson(practiceId, lessonId) {
  const p = practiceById(practiceId);
  if (!p) return;
  p.weeks.forEach((w) => { w.lessons = w.lessons.filter((l) => l.id !== lessonId); });
  p.weeks = p.weeks.filter((w) => w.lessons.length);
  commit({ type: 'lesson-remove', id: lessonId });
}

/**
 * Re-run one card with its own prompt. The simulation reaches back into the
 * converter for a fresh copy and re-applies the angle, so the guiding prompt
 * demonstrably changes the output at card level too — an acceptance criterion
 * on #5, not a flourish.
 */
export function regenerateLesson(practiceId, lessonId, prompt) {
  const p = practiceById(practiceId);
  const source = p && sourceById(p.sourceId);
  if (!p || !source) return;
  const fresh = convert(source, p.outputs, prompt || p.prompt);
  const replacement = fresh
    .reduce((all, w) => all.concat(w.lessons), [])
    .find((l) => l.id === lessonId);
  if (!replacement) return;
  p.weeks.forEach((w) => {
    const i = w.lessons.findIndex((l) => l.id === lessonId);
    if (i >= 0) w.lessons[i] = Object.assign(replacement, { edited: true });
  });
  commit({ type: 'lesson-regenerate', id: lessonId });
}

/**
 * A join code a person can read off the back of a book and type without
 * checking twice. Letters only, no articles, no filler, capped at ten.
 *
 * Naive slicing produced "THELONGG" for "The Long Game — the practice", which
 * is the kind of detail that makes a product feel machine-made in exactly the
 * screen where it must not.
 *
 * It must also be UNIQUE. Two practices derived from the same source generate
 * the same letters, and a duplicate code silently sends a reader to somebody
 * else's programme — `practiceByCode` can only ever return the first match. So
 * a taken code gets a numeric suffix rather than being handed out twice.
 */
function codeFor(title) {
  const skip = new Set(['the', 'a', 'an', 'of', 'and', 'practice', 'daily']);
  const base = String(title)
    .split(/[^a-z]+/i)
    .filter((w) => w && !skip.has(w.toLowerCase()))
    .join('')
    .slice(0, 10)
    .toUpperCase() || 'PRACTICE';

  const taken = new Set(state.practices.map((p) => p.code).filter(Boolean));
  if (!taken.has(base)) return base;
  for (let n = 2; n < 100; n++) {
    const candidate = base.slice(0, 9) + n;
    if (!taken.has(candidate)) return candidate;
  }
  return base + Math.random().toString(36).slice(2, 5).toUpperCase();
}

/** Publish a reviewed draft to an audience. Refuses an unreviewed one. */
export function publishPractice(practiceId, opts = {}) {
  const p = practiceById(practiceId);
  if (!p || !readyToPublish(p)) return null;
  p.status = 'published';
  p.publishedAt = iso(today());
  p.plan = opts.plan || 'companion';
  p.code = codeFor(p.title);
  commit({ type: 'practice-publish', id: p.id });
  return p;
}

/* --- the reader's side ---------------------------------------------------- */

export function hasJoined(practiceId) {
  return state.membership.joined.includes(practiceId);
}

export function joinPractice(practiceId) {
  const p = practiceById(practiceId);
  if (!p || hasJoined(practiceId)) return null;
  state.membership.joined.push(practiceId);
  state.enrolments.push({
    id: 'me-' + practiceId,
    practiceId,
    mine: true,
    joinedAt: iso(today()),
    week1Complete: false,
    habitCreated: false,
    lastCheckIn: null,
  });
  commit({ type: 'practice-join', id: practiceId });
  return p;
}

/** Find a published Practice by its join code. The `#/join` flow. */
export function practiceByCode(code) {
  const want = String(code || '').trim().toUpperCase();
  if (!want) return null;
  return publishedPractices().find((p) => p.code === want) || null;
}

/**
 * The bridge, instrumented. [#9]
 *
 * Creating a habit from a Practice lesson is the moment PTR measures, so it
 * goes through one function rather than each view remembering to record it.
 * The habit itself is created by the existing mutation — a Practice habit is
 * not a different kind of habit, and the day it becomes one is the day the
 * check-in gesture stops working on it.
 */
export function createHabitFromLesson(practiceId, lessonId, fields = {}) {
  const habit = createHabit(Object.assign({}, fields, { origin: 'practice' }));
  habit.fromPractice = practiceId;
  habit.fromLesson = lessonId;
  const mine = state.enrolments.find((e) => e.mine && e.practiceId === practiceId);
  if (mine) {
    mine.habitCreated = true;
    mine.lastCheckIn = iso(today());
  }
  commit({ type: 'practice-bridge', id: habit.id });
  return habit;
}

/* --- PTR and the Studio's four numbers ------------------------------------ */

const DAY_MS = 86400000;

function daysBetween(aIso, bIso) {
  return Math.round((new Date(bIso + 'T00:00:00') - new Date(aIso + 'T00:00:00')) / DAY_MS);
}

export function enrolmentsFor(practiceId) {
  return state.enrolments.filter((e) => e.practiceId === practiceId);
}

/**
 * PRACTICE TAKE RATE — the one number. [#9]
 *
 * Of the people who enrolled, the percentage who created at least one habit
 * from the Practice AND were still checking it in on day 14.
 *
 * Derived here and nowhere else. The Studio, the operator report and the
 * consumer funnel all call this, so there is exactly one definition in the
 * codebase and E1's number is comparable to E2's. Not opens, not lessons
 * read, not sign-ups: this is the only number that says the bridge was
 * crossed and held.
 *
 * `cohortOnly` restricts to enrolments old enough to have HAD a day 14 —
 * without it a Practice published last week reports a PTR near zero because
 * most of its readers have not reached the measurement point yet, which would
 * make a good Practice look like a failing one on launch day.
 */
export function ptrOf(practiceId) {
  return cached('ptr:' + practiceId, () => {
    const now = iso(today());
    const mature = enrolmentsFor(practiceId).filter((e) => daysBetween(e.joinedAt, now) >= 14);
    if (!mature.length) return { pct: null, kept: 0, of: 0 };
    const kept = mature.filter((e) => {
      if (!e.habitCreated || !e.lastCheckIn) return false;
      return daysBetween(e.joinedAt, e.lastCheckIn) >= 14;
    }).length;
    return { pct: Math.round((kept / mature.length) * 100), kept, of: mature.length };
  });
}

/** The Studio's four numbers, and nothing else. Adding a fifth is a design
    decision, not a data one — see #6. */
export function studioStats(practiceId) {
  const all = enrolmentsFor(practiceId);
  return {
    enrolled: all.length,
    week1: all.filter((e) => e.week1Complete).length,
    habits: all.filter((e) => e.habitCreated).length,
    ptr: ptrOf(practiceId),
  };
}

/**
 * PTR by joining week, oldest first — the Studio's one chart.
 * Weeks with nobody mature enough to measure are returned with `pct: null` so
 * the chart can leave a gap rather than draw a zero it does not mean.
 */
export function ptrSeries(practiceId, weeks = 6) {
  const now = iso(today());
  const rows = enrolmentsFor(practiceId);
  const out = [];
  for (let w = weeks; w >= 1; w--) {
    const hi = w * 7, lo = (w - 1) * 7;
    const bucket = rows.filter((e) => {
      const age = daysBetween(e.joinedAt, now);
      return age >= lo && age < hi && age >= 14;
    });
    const kept = bucket.filter((e) => e.habitCreated && e.lastCheckIn &&
      daysBetween(e.joinedAt, e.lastCheckIn) >= 14).length;
    out.push({
      week: w,
      pct: bucket.length ? Math.round((kept / bucket.length) * 100) : null,
      of: bucket.length,
    });
  }
  return out;
}

/* --- Spaces (E2) ---------------------------------------------------------- */

export function spaceById(id) {
  return state.spaces.find((s) => s.id === id) || null;
}

export function joinedSpaces() {
  return state.spaces.filter((s) => s.joined);
}

export function joinSpace(id) {
  const s = spaceById(id);
  if (!s || s.joined) return;
  s.joined = true;
  if (s.practiceId) joinPractice(s.practiceId);
  commit({ type: 'space-join', id });
}

/* --- the consumer paywall (E3) -------------------------------------------- */

/**
 * The wall sits on CONVERSION, never on the check-in. [#4 §5.4]
 *
 * One free Practice; a second source needs Plus. This function is the only
 * place that rule is written down, so moving the wall is a one-line change and
 * moving it onto the core loop would have to be done here, deliberately, in
 * front of the comment saying not to.
 */
export function needsPlusToBind() {
  return !state.membership.plus && state.practices.some((p) => p.mine);
}

export function startPlus() {
  state.membership.plus = true;
  commit({ type: 'plus' });
}

/* Re-export the fixture bits views need read-only access to, so a view imports
   from one place rather than reaching into data.js for some things and the
   store for others. */
export { data };


/* ==========================================================================
   COACH LAYER                                                  [D 2.0 §7]

   The rules this section obeys, all of them inherited:

   - DERIVE, NEVER STORE A SECOND FACT. There is no `adherence` field and no
     `daysSilent` field. `history` is the only fact; everything below is a
     function of it.
   - ONE DEFINITION PER METRIC. `keptDays` is the only place a kept-day count
     is computed, and `goalProgress` is the only place a goal rolls up. If a
     second definition appears, the coach view and the client view can disagree
     about the same person, which is the one thing a coach surface may not do.
   - THE QUEUE IS A RULE, NOT A FEELING. `queueRule()` returns the sentences
     printed on the screen, from the same source that does the sorting, so the
     explanation can never drift from the behaviour.
   ========================================================================= */

/* --- reading -------------------------------------------------------------- */

export function clientById(id) {
  return state.clients.find((c) => c.id === id) || null;
}

export function clientsBySeat(seat) {
  return state.clients.filter((c) => c.seat === seat);
}

/** Seats and what they cost. `invited` is free and uncounted; a seat's first
    14 days are free; `archived` is free forever. [D 2.0 §7.2] */
export function seatCounts() {
  return cached('seatCounts', () => {
    const active = clientsBySeat('active');
    const trial = active.filter((c) => trialDaysLeft(c) !== null);
    return {
      invited: clientsBySeat('invited').length,
      active: active.length,
      archived: clientsBySeat('archived').length,
      trial: trial.length,
      billed: active.length - trial.length,
    };
  });
}

export function monthlyBill() {
  return seatCounts().billed * coach.seatPriceMonthly;
}

/** Days left of a seat's free period, or null once it is billing. */
export function trialDaysLeft(client) {
  if (client.seat !== 'active' || !client.acceptedAt) return null;
  const used = daysBetween(client.acceptedAt, iso(today()));
  const left = coach.freeDays - used;
  return left > 0 ? left : null;
}

/** THE kept-day count. Scheduled days only, so a weekday habit is not marked
    down for a Sunday. Drawn, never scored: no percentage is returned. */
export function keptDays(client, days = 14) {
  return cached('kept:' + client.id + ':' + days, () => {
    let kept = 0, of = 0;
    for (let i = days - 1; i >= 0; i--) {
      const d = daysAgo(i);
      const due = client.habits.filter((h) => !h.archived && isScheduled(h, d));
      if (!due.length) continue;
      of += 1;
      if (due.some((h) => isDoneOn(h, d))) kept += 1;
    }
    return { kept, of };
  });
}

/** One cell per day, oldest first — the shared drawing both sides use. */
export function keptSeries(client, days = 14) {
  const out = [];
  for (let i = days - 1; i >= 0; i--) {
    const d = daysAgo(i);
    const due = client.habits.filter((h) => !h.archived && isScheduled(h, d));
    out.push({
      scheduled: due.length > 0,
      kept: due.length > 0 && due.some((h) => isDoneOn(h, d)),
    });
  }
  return out;
}

/** Days since this client last checked anything in. null if they never have. */
export function daysSilent(client) {
  let latest = null;
  for (const h of client.habits) {
    for (const d of h.history) if (!latest || d > latest) latest = d;
  }
  return latest ? daysBetween(latest, iso(today())) : null;
}

export function goalFor(clientId) {
  return state.goals.find((g) => g.clientId === clientId) || null;
}

/** THE goal roll-up, and the only one. A goal is kept on a day when any habit
    attached to it was kept, which is the same shape as `keptDays` on purpose:
    a goal must never report a different number from its own habits. */
export function goalProgress(goalId, days = 14) {
  const goal = state.goals.find((g) => g.id === goalId);
  if (!goal) return { kept: 0, of: 0 };
  const client = clientById(goal.clientId);
  if (!client) return { kept: 0, of: 0 };
  const attached = client.habits.filter((h) => goal.habitIds.includes(h.id) && !h.archived);
  let kept = 0, of = 0;
  for (let i = days - 1; i >= 0; i--) {
    const d = daysAgo(i);
    const due = attached.filter((h) => isScheduled(h, d));
    if (!due.length) continue;
    of += 1;
    if (due.some((h) => isDoneOn(h, d))) kept += 1;
  }
  return { kept, of };
}

export function proposalsFor(clientId) {
  return state.proposals.filter((p) => p.clientId === clientId);
}

/** The next session for a client, or null. Cohort clients have none, and no
    surface may assume they do: the practice is mixed by design. */
export function nextSession(clientId) {
  const now = iso(today());
  return state.sessions
    .filter((s) => s.clientId === clientId && s.at >= now)
    .sort((a, b) => a.at.localeCompare(b.at))[0] || null;
}

/* --- the queue ------------------------------------------------------------ */

/** The rule, in the words that are printed on the screen. Same source as the
    sort below, so the explanation cannot drift from the behaviour. [D 2.0 §7.1] */
export function queueRule() {
  return [
    'A session inside two days comes first, because it is the only thing here with a deadline.',
    'Then anyone going quiet, because a run about to break outranks one already broken.',
    'Then work left undone: a proposal nobody answered, material nobody opened.',
    'Money last. It is never urgent.',
  ];
}

const RANK = { prep: 1, quiet: 2, work: 3, money: 4 };

/**
 * Everything that wants the coach, in the order it wants them.
 *
 * Each entry is a fact plus the two actions that resolve it. A client can
 * raise more than one entry; that is correct, because they are different
 * problems with different answers.
 */
export function coachQueue() {
  return cached('coachQueue', () => {
    const items = [];
    const now = iso(today());

    for (const c of state.clients) {
      /* 4 · money — a cold invitation. Free either way, so it never outranks
         a person, but it is still a decision somebody has to make. */
      if (c.seat === 'invited') {
        const age = daysBetween(c.invitedAt, now);
        if (age >= 7) {
          items.push({
            id: 'q-cold-' + c.id, kind: 'money', clientId: c.id,
            tag: 'Invitation cold, ' + age + ' days',
            headline: c.name + ' has not accepted',
            evidence: 'Sent ' + age + ' days ago. No seat and no charge either way, '
              + 'so nothing is lost if you let it go.',
            primary: 'Send again', secondary: 'Revoke',
          });
        }
        continue;                       /* no seat means no other signal */
      }
      if (c.seat === 'archived') continue;

      /* 1 · prep — the only entry with a deadline. */
      const session = nextSession(c.id);
      if (session) {
        const inDays = daysBetween(now, session.at);
        if (inDays <= 2) {
          items.push({
            id: 'q-prep-' + c.id, kind: 'prep', clientId: c.id, at: session.at,
            tag: inDays <= 0 ? 'Session today' : (inDays === 1 ? 'Session tomorrow' : 'Session in 2 days'),
            headline: 'Session ' + session.n + ' of ' + session.of + ' with ' + c.name,
            evidence: prepLine(c),
            primary: 'Prepare', secondary: 'Open ' + firstName(c),
          });
        }
      }

      /* 2 · someone going quiet. A run about to break outranks a broken one,
         so the threshold is deliberately low and the evidence names the run. */
      const silent = daysSilent(c);
      if (silent !== null && silent >= 3) {
        items.push({
          id: 'q-quiet-' + c.id, kind: 'quiet', clientId: c.id, silent,
          tag: 'Silent ' + silent + ' days',
          headline: c.name + ' stopped checking in',
          evidence: quietLine(c, silent),
          primary: 'Write to ' + firstName(c), secondary: 'Open ' + firstName(c),
        });
      }

      /* 3 · work left undone. */
      const stale = proposalsFor(c.id)
        .filter((p) => p.state === 'pending' && daysBetween(p.sentAt, now) >= 5);
      for (const p of stale) {
        items.push({
          id: 'q-prop-' + p.id, kind: 'work', clientId: c.id, proposalId: p.id,
          tag: 'Proposal unanswered, ' + daysBetween(p.sentAt, now) + ' days',
          headline: firstName(c) + ' has not taken up the habit you proposed',
          evidence: '"' + p.behavior + '." They have opened the material since, '
            + 'so they are reading, not gone.',
          primary: 'Rewrite it', secondary: 'Withdraw',
        });
      }
      if (c.weeksRead < c.week) {
        items.push({
          id: 'q-unread-' + c.id, kind: 'work', clientId: c.id,
          tag: 'Week ' + c.week + ' unopened',
          headline: firstName(c) + ' is on week ' + c.week + ' and has read ' + c.weeksRead,
          evidence: 'The material is waiting. Nothing is wrong yet, and this is '
            + 'the week it usually goes wrong.',
          primary: 'Nudge', secondary: 'Open ' + firstName(c),
        });
      }

      /* 4 · money — a free period about to end. */
      const left = trialDaysLeft(c);
      if (left !== null && left <= 5) {
        items.push({
          id: 'q-trial-' + c.id, kind: 'money', clientId: c.id,
          tag: 'Free period ends in ' + plural(left, 'day'),
          headline: 'The seat for ' + c.name + ' starts billing in ' + plural(left, 'day'),
          evidence: 'Archiving before then charges you nothing, and they keep '
            + 'everything they have written.',
          primary: 'Keep ' + firstName(c), secondary: 'Archive',
        });
      }
    }

    return items.sort((a, b) => {
      if (RANK[a.kind] !== RANK[b.kind]) return RANK[a.kind] - RANK[b.kind];
      if (a.kind === 'prep') return (a.at || '').localeCompare(b.at || '');
      if (a.kind === 'quiet') return b.silent - a.silent;
      return a.headline.localeCompare(b.headline);
    });
  });
}

/** Everyone with a seat who raised nothing. The other half of the screen, and
    the reason the queue is believable: most people are fine. */
export function runningWithoutYou() {
  const wanted = new Set(coachQueue().map((q) => q.clientId));
  return state.clients.filter((c) => c.seat === 'active' && !wanted.has(c.id));
}

function firstName(c) {
  return c.name.split(' ')[0];
}

function prepLine(c) {
  const k = keptDays(c);
  const goal = goalFor(c.id);
  const bits = [k.kept + ' of ' + k.of + ' days kept since you last met'];
  if (c.weeksRead < c.week) bits.push('week ' + c.week + ' still unopened');
  if (goal) bits.push('working on: ' + goal.statement.replace(/\.$/, ''));
  return bits.join(' · ');
}

function quietLine(c, silent) {
  const k = keptDays(c);
  const unread = c.weeksRead < c.week ? ' Week ' + c.week + ' is still unread.' : '';
  return k.kept + ' of the last ' + k.of + ' days kept, then nothing for '
    + plural(silent, 'day') + '.' + unread;
}

function plural(n, word) {
  return n + ' ' + word + (n === 1 ? '' : 's');
}

/* --- writing -------------------------------------------------------------- */

export function inviteClient(fields = {}) {
  const name = (fields.name || '').trim() || 'New client';
  const client = {
    id: 'c-' + Math.random().toString(36).slice(2, 8),
    name,
    email: (fields.email || '').trim(),
    initials: null,
    hue: 'muted',
    seat: 'invited',
    engagement: fields.engagement || 'oneToOne',
    invitedAt: iso(today()), acceptedAt: null, archivedAt: null,
    practiceId: fields.practiceId || 'longgame',
    week: 0, weeksRead: 0, weeksTotal: 6,
    habits: [],
  };
  state.clients.push(client);
  commit({ type: 'invite', id: client.id });
  return client;
}

export function resendInvite(id) {
  const c = clientById(id);
  if (!c || c.seat !== 'invited') return;
  c.invitedAt = iso(today());
  commit({ type: 'resend', id });
}

/** Revoking an invitation is NOT archiving a client. Different verbs, because
    one costs nothing and destroys nothing, and the other ends a relationship
    but keeps every word of it. [D 2.0 §7.2] */
export function revokeInvite(id) {
  const i = state.clients.findIndex((c) => c.id === id && c.seat === 'invited');
  if (i < 0) return;
  state.clients.splice(i, 1);
  commit({ type: 'revoke', id });
}

export function archiveClient(id) {
  const c = clientById(id);
  if (!c || c.seat !== 'active') return;
  c.seat = 'archived';
  c.archivedAt = iso(today());
  commit({ type: 'archive-client', id });
}

export function restoreClient(id) {
  const c = clientById(id);
  if (!c || c.seat !== 'archived') return;
  c.seat = 'active';
  c.archivedAt = null;
  c.acceptedAt = iso(today());
  commit({ type: 'restore-client', id });
}

/** A coach PROPOSES. There is no celebration field here on purpose: the client
    writes their own when they accept, and the app hands it back to them at
    every check-in. A coach typing it turns the most personal moment in the
    product into someone else's voice. [D 2.0 §7.4] */
export function proposeHabit(clientId, fields = {}) {
  const goal = goalFor(clientId);
  const proposal = {
    id: 'pr-' + Math.random().toString(36).slice(2, 8),
    clientId,
    goalId: fields.goalId || (goal && goal.id) || null,
    behavior: (fields.behavior || '').trim(),
    prompt: (fields.prompt || '').trim(),
    sentAt: iso(today()),
    state: 'pending',
  };
  state.proposals.push(proposal);
  commit({ type: 'propose', id: proposal.id });
  return proposal;
}

export function withdrawProposal(id) {
  const p = state.proposals.find((x) => x.id === id);
  if (!p) return;
  p.state = 'withdrawn';
  commit({ type: 'withdraw', id });
}

export function setGoal(clientId, statement) {
  const text = (statement || '').trim();
  if (!text) return;
  const existing = goalFor(clientId);
  if (existing) existing.statement = text;
  else state.goals.push({
    id: 'g-' + Math.random().toString(36).slice(2, 8),
    clientId, setAt: iso(today()), statement: text, habitIds: [],
  });
  commit({ type: 'goal', id: clientId });
}

/* ==========================================================================
   THE STUDENT LAYER                                              [E4]

   A student picks WHEN they will study, then brings a study sheet, gets a deck
   of short lessons, and studies in that moment. The habit comes first and the
   lessons fill it: that is the HabitCrafts shape, and it is the order the front
   door asks in. Three rules, all enforced here rather than in a view:

   1. ATTEMPTS ARE THE ONLY FACT. The plan, what is due tonight, mastery and
      the study streak are all computed from `state.attempts` and the exam
      date. There is no `due`, `mastered` or `nextReview` field anywhere, for
      the same reason there is no `streak` field on a habit.

   2. THE PLAN IS CAPPED. A day never holds more than one new lesson's worth of
      learning plus REVIEW_CAP reviews. Anything that would overflow moves to
      the next day with room, and the night before the exam is one mixed
      review of everything. A spaced-repetition backlog that piles up after
      three missed days is the exact failure students describe with Anki; a
      student opening the app to find 200 cards waiting closes it and scrolls.

   3. THE STUDY TIME IS ONE HABIT. "After dinner, at my desk, around 19:30" is
      stored as one ordinary habit for the student, not one per sheet: a
      student has one evening, not one per course. Finishing a session from
      ANY deck checks it in. So the streak, the check-in history and Progress
      work with no second implementation, and the reminders fade off the real
      streak. It is marked `studyHabit: true`, which is a role, not a fact.
   ========================================================================== */

const REVIEW_GAPS = [1, 3, 7];   /* days after first learning a lesson */
const REVIEW_CAP = 2;            /* reviews per day, at most */
const REVIEW_MINUTES = 2;
const MIXED_MINUTES = 5;

function fromIso(s) {
  const [y, m, d] = s.split('-').map(Number);
  return new Date(y, m - 1, d);
}
function addDays(d, n) { return daysAgo(-n, d); }

/* --- reads that views need, so no view imports data-study.js ------------ */

export function studySheets() { return STUDY_SHEETS; }
export function sheetById(id) { return STUDY_SHEETS.find((s) => s.id === id) || null; }
export function studyPerson(id) { return STUDY_PEOPLE[id] || { name: id, initial: '?' }; }
export function studyChoices() {
  return { cues: STUDY_CUES, places: STUDY_PLACES, times: STUDY_TIMES };
}

export function deckById(id) { return (state.decks || []).find((d) => d.id === id) || null; }
/** The deck the student is working on: the most recently made. */
export function activeDeck() {
  const ds = state.decks || [];
  return ds.length ? ds[ds.length - 1] : null;
}
export function deckLessons(deck) {
  const s = deck && sheetById(deck.sheetId);
  return s ? s.lessons : [];
}
export function deckLesson(deck, lessonId) {
  return deckLessons(deck).find((l) => l.id === lessonId) || null;
}
/** The student's one study habit, or null before they have picked a time. */
export function studyHabit() {
  return state.habits.find((h) => h.studyHabit && !h.archived) || null;
}
/** Kept for the views' readability: every deck studies in the same habit. */
export function deckHabit() { return studyHabit(); }

/* --- mutations ----------------------------------------------------------- */

/** A build's output. The lessons stay on the sheet fixture; the deck holds
    only what is the student's own: which sheet, and when the exam is. */
export function createDeck({ sheetId, examInDays = 9 } = {}) {
  const sheet = sheetById(sheetId);
  if (!sheet) return null;
  const deck = {
    id: 'dk-' + Math.random().toString(36).slice(2, 8),
    sheetId,
    course: sheet.course,
    title: sheet.title,
    createdOn: iso(today()),
    examOn: iso(addDays(today(), Math.max(2, examInDays))),
  };
  state.decks.push(deck);
  commit({ type: 'deck-create', id: deck.id });
  return deck;
}

/** The implementation intention: when, where, and the cue. The first thing a
    student does. Setting it again edits the same habit, never a second one. */
export function setStudyTime({ cue, place, time } = {}) {
  const prompt = [cue, place && place !== 'Wherever I am' ? place.toLowerCase() : '']
    .filter(Boolean).join(', ');
  /* An archived study habit comes back rather than being made twice: same id,
     same history, same marks. */
  let h = state.habits.find((x) => x.studyHabit) || null;
  if (h) {
    h.prompt = prompt;
    h.time = time || h.time;
    h.archived = false;
  } else {
    h = {
      id: 'h-study',
      behavior: 'One short lesson',
      prompt,
      celebration: 'Done for tonight.',
      why: 'Ready for the exam without cramming.',
      days: [0, 1, 2, 3, 4, 5, 6],
      time: time || '19:30',
      category: 'c-mind',
      archived: false,
      history: [],
      studyHabit: true,
    };
    /* A session finished before the time was picked still counts as kept. */
    (state.attempts || []).forEach((x) => { if (!h.history.includes(x.on)) h.history.push(x.on); });
    state.habits.push(h);
  }
  commit({ type: 'study-time', id: h.id });
  return h;
}

/** A finished session. Records the attempt and checks the study habit in for
    today, whichever deck the session came from. One commit, so the player sees
    one re-render, not two. */
export function recordAttempt(deckId, { kind, lessonId = null, right = 0, of = 0 } = {}) {
  const deck = deckById(deckId);
  if (!deck) return null;
  const a = { deckId, kind, lessonId, on: iso(today()), right, of };
  state.attempts.push(a);
  const h = deckHabit(deck);
  if (h && !h.history.includes(a.on)) h.history.push(a.on);
  commit({ type: 'study-attempt', id: deckId });
  return a;
}

export function joinStudyGroup(id) {
  const g = studyGroupById(id);
  if (!g || g.joined) return;
  g.joined = true;
  if (!g.members.includes('me')) g.members.push('me');
  commit({ type: 'study-group-join', id });
}

export function rsvpStudySession(id, going) {
  const g = studyGroupById(id);
  if (!g) return;
  const list = g.session.going;
  const at = list.indexOf('me');
  if (going && at < 0) list.push('me');
  if (!going && at >= 0) list.splice(at, 1);
  commit({ type: 'study-rsvp', id });
}

export function sendStudyMessage(id, text) {
  const g = studyGroupById(id);
  const t = (text || '').trim();
  if (!g || !t) return;
  g.messages.push({ who: 'me', text: t, at: 0 });
  commit({ type: 'study-message', id });
}

/* --- selectors ----------------------------------------------------------- */

export function studyGroups() { return state.studyGroups || []; }
export function studyGroupById(id) { return studyGroups().find((g) => g.id === id) || null; }
export function studyGroupForDeck(deck) {
  return deck ? studyGroups().find((g) => g.sheetId === deck.sheetId) || null : null;
}
/** Has the student finished a session today? Shown to their group as a name
    in a list, never as a rank. */
export function studiedToday(deck) {
  const on = iso(today());
  return attemptsFor(deck).some((a) => a.on === on);
}

export function daysToExam(deck) {
  return Math.round((fromIso(deck.examOn) - today()) / 86400000);
}

function attemptsFor(deck) {
  return (state.attempts || []).filter((a) => a.deckId === deck.id);
}
function learnedOn(deck, lessonId) {
  const a = attemptsFor(deck).find((x) => x.kind === 'learn' && x.lessonId === lessonId);
  return a ? a.on : null;
}

/**
 * The whole plan, from the day the deck was made to the day before the exam.
 *
 *   [{ on, date, isToday, isEve, items: [{ kind, lessonId, minutes, done }] }]
 *
 * kind: 'learn' (a new lesson) · 'review' (questions only, one lesson) ·
 *       'mixed' (questions from every lesson so far, interleaved).
 *
 * Learned lessons sit on the day they were actually learned. Unlearned ones
 * are laid out from today forward, one a day, two only if the calendar
 * genuinely runs out. Reviews follow REVIEW_GAPS from the real learn date and
 * obey REVIEW_CAP. The eve of the exam is a single mixed review.
 */
export function studyPlan(deck) {
  if (!deck) return [];
  return cached('plan:' + deck.id, () => {
    const lessons = deckLessons(deck);
    const start = fromIso(deck.createdOn);
    const exam = fromIso(deck.examOn);
    const t = today();
    const days = [];
    for (let d = start; d < exam; d = addDays(d, 1)) {
      days.push({ on: iso(d), date: d, isToday: iso(d) === iso(t), isEve: false, items: [] });
    }
    if (!days.length) return days;
    const byOn = new Map(days.map((d) => [d.on, d]));
    const attempts = attemptsFor(deck);
    const doneOn = (kind, lessonId, on) =>
      attempts.some((a) => a.kind === kind && a.lessonId === lessonId && a.on === on);

    /* The eve is reserved for the mixed review when there is room for it. */
    const eve = days.length >= 3 ? days[days.length - 1] : null;
    if (eve) eve.isEve = true;
    const learnable = days.filter((d) => d !== eve);

    /* 1. Learning. */
    const learnDate = {};
    lessons.forEach((l) => { const on = learnedOn(deck, l.id); if (on) learnDate[l.id] = on; });
    const pending = lessons.filter((l) => !learnDate[l.id]);
    const learnedToday = lessons.some((l) => learnDate[l.id] === iso(t));
    let cursor = learnable.findIndex((d) => d.date >= t);
    if (cursor >= 0 && learnedToday) cursor += 1;
    if (cursor < 0) cursor = learnable.length;
    const slots = Math.max(1, learnable.length - cursor);
    const perDay = Math.max(1, Math.ceil(pending.length / slots));
    pending.forEach((l, i) => {
      const day = learnable[Math.min(learnable.length - 1, cursor + Math.floor(i / perDay))];
      if (day) learnDate[l.id] = day.on;
    });
    lessons.forEach((l) => {
      const day = byOn.get(learnDate[l.id]);
      if (day) day.items.push({ kind: 'learn', lessonId: l.id, minutes: l.minutes,
        done: doneOn('learn', l.id, day.on) });
    });

    /* 2. Reviews, capped. */
    lessons.forEach((l) => {
      const base = learnDate[l.id] && fromIso(learnDate[l.id]);
      if (!base) return;
      REVIEW_GAPS.forEach((gap) => {
        let i = learnable.findIndex((d) => d.on === iso(addDays(base, gap)));
        if (i < 0) return;
        while (i < learnable.length &&
               learnable[i].items.filter((x) => x.kind === 'review').length >= REVIEW_CAP) i++;
        const day = learnable[i];
        if (!day || day.items.some((x) => x.kind === 'review' && x.lessonId === l.id)) return;
        day.items.push({ kind: 'review', lessonId: l.id, minutes: REVIEW_MINUTES,
          done: doneOn('review', l.id, day.on) });
      });
    });

    /* 3. The eve. */
    if (eve) eve.items.push({ kind: 'mixed', lessonId: null, minutes: MIXED_MINUTES,
      done: doneOn('mixed', null, eve.on) });

    /* Learning before reviewing within a day. */
    const order = { learn: 0, review: 1, mixed: 2 };
    days.forEach((d) => d.items.sort((a, b) => order[a.kind] - order[b.kind]));
    return days;
  });
}

/** Tonight, or null if the plan has no today (exam passed, or not started). */
export function studyTonight(deck) {
  const day = studyPlan(deck).find((d) => d.isToday) || null;
  if (!day) return null;
  const left = day.items.filter((x) => !x.done);
  return {
    day,
    next: left[0] || null,
    minutesLeft: left.reduce((n, x) => n + x.minutes, 0),
    minutesTotal: day.items.reduce((n, x) => n + x.minutes, 0),
    done: day.items.length > 0 && !left.length,
  };
}

/** Per lesson: learned or not, and the latest score. */
export function deckMastery(deck) {
  const attempts = attemptsFor(deck);
  const lessons = deckLessons(deck).map((l) => {
    const mine = attempts.filter((a) => a.lessonId === l.id);
    const last = mine[mine.length - 1];
    return { id: l.id, title: l.title, learned: mine.some((a) => a.kind === 'learn'),
      reviews: mine.filter((a) => a.kind === 'review').length,
      last: last ? { right: last.right, of: last.of } : null };
  });
  return { lessons, learned: lessons.filter((l) => l.learned).length, of: lessons.length };
}

/**
 * The cards for one session.
 *   learn   the lesson as written
 *   review  that lesson's questions only, no idea cards
 *   mixed   two questions from each learned lesson, dealt round-robin so
 *           consecutive cards come from different lessons (interleaving)
 */
export function sessionCards(deck, kind, lessonId) {
  const isQ = (c) => c.kind === 'recall' || c.kind === 'check';
  if (kind === 'learn') return (deckLesson(deck, lessonId) || { cards: [] }).cards;
  if (kind === 'review') return (deckLesson(deck, lessonId) || { cards: [] }).cards.filter(isQ).slice(0, 4);
  const learned = deckMastery(deck).lessons.filter((l) => l.learned).map((l) => deckLesson(deck, l.id));
  const pools = (learned.length ? learned : deckLessons(deck)).map((l) => l.cards.filter(isQ).slice(0, 2));
  const out = [];
  for (let r = 0; r < 2; r++) pools.forEach((p) => { if (p[r]) out.push(p[r]); });
  return out.slice(0, 10);
}

/**
 * The reminders FADE. A reminder schedule the student cannot outgrow trains
 * them to wait for the phone to tell them, and on the days it does not, they
 * study less. So the schedule is derived from the real study streak:
 *
 *   streak 0 to 2   two: at the time, and a second nudge 45 minutes later
 *   streak 3 to 6   one: at the time
 *   streak 7 +      quiet: only if you have not started 45 minutes after
 *
 * Every reminder quotes the student's own plan back to them, and none of them
 * mention a streak or what would be lost. No guilt.
 */
export function reminderPlan(deck) {
  const h = deckHabit(deck);
  if (!h) return null;
  const streak = streakOf(h);
  const later = shiftTime(h.time, 45);
  if (streak < 3) return { stage: 'two', streak, label: 'Two reminders for now',
    when: ['Around ' + h.time, 'At ' + later + ' if you have not started'] };
  if (streak < 7) return { stage: 'one', streak, label: 'One reminder',
    when: ['Around ' + h.time] };
  return { stage: 'quiet', streak, label: 'Quiet',
    when: ['Only at ' + later + ', and only if you have not started'] };
}

function shiftTime(hhmm, mins) {
  const [h, m] = (hhmm || '19:30').split(':').map(Number);
  const t = (h * 60 + m + mins) % 1440;
  return String(Math.floor(t / 60)).padStart(2, '0') + ':' + String(t % 60).padStart(2, '0');
}

/** What tonight's notification would say. The student's words first. */
export function studyNotification(deck) {
  const h = deckHabit(deck);
  const tonight = studyTonight(deck);
  if (!h || !tonight || !tonight.next) return null;
  const n = tonight.next;
  const what = n.kind === 'learn' ? 'Lesson: ' + deckLesson(deck, n.lessonId).title
    : n.kind === 'review' ? 'Quick review: ' + deckLesson(deck, n.lessonId).title
    : 'Mixed review, everything so far';
  const cue = h.prompt ? h.prompt.charAt(0).toUpperCase() + h.prompt.slice(1) : 'Tonight';
  return { title: cue, body: what + '. ' + tonight.minutesLeft + ' min, then you are done.' };
}
