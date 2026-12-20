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
import { STUDY_SHEETS, STUDY_PEOPLE, STUDY_CUES, STUDY_PLACES, STUDY_TIMES,
  CORE_SKILLS as DEFAULT_CORE_SKILLS, FEELING_WORDS } from './data-study.js';
/* One account's own data, from the git-ignored prototype/local/accounts.js.
   Missing file = no account data: the prototype still runs. The file is
   never deployed, so only a local server asks for it: a deployed page would
   log a 404 on every load. */
const LOCAL_HOST = typeof location === 'undefined' || ['localhost', '127.0.0.1', '[::1]'].includes(location.hostname);
const ACCOUNTS = LOCAL_HOST
  ? await import('../local/accounts.js').then((m) => m.ACCOUNTS || {}).catch(() => ({}))
  : {};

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

/* ==========================================================================
   GOALS AND MASTERY                                         added 2026-11-29

   The rules come from docs/learning-and-mastery-pathways.md (HabitCrafts app
   repo). Every number below is derived from the item states and the learner's
   "I did it" answers. Nothing stores a count.

   SKILL STATUS, in order of precedence:
     done     an "I did it" answer exists (or the fixture says doneOn)
     locked   its gate is not met: a root still learning, or a skill not done
     ready    nothing left in Learning: "I did it" opens
     growing  everything else
   Items waiting for a surprise check never hold up "I did it".

   POINTS are real units: a word or pattern counts in its core skill the day
   it is Mastered. A can-do adds 1 Conversation when its skill is done, and it
   is tagged "you said" because the learner reports it.
   ========================================================================== */

/* The goal data belongs to the signed-in account (accountData().goals). */
function goalData() { return accountData().goals || {}; }
function Q() { return goalData().quests || []; }
function coreDefs() { return goalData().coreSkills || DEFAULT_CORE_SKILLS; }

export function quests() { return Q(); }
export function questById(id) { return Q().find((q) => q.id === id) || null; }

/** Fixture skills plus the ones the learner made. */
export function questSkills(quest) {
  if (!quest) return [];
  const added = (state.addedSkills || []).filter((s) => s.questId === quest.id);
  return quest.skills.concat(added);
}

export function skillById(id) {
  if (id === SHEET_SKILL_ID) return sheetSkill();
  for (const q of Q()) {
    const s = questSkills(q).find((x) => x.id === id);
    if (s) return s;
  }
  return null;
}

export function questOfSkill(skill) {
  return Q().find((q) => questSkills(q).includes(skill)) || null;
}

/** The learner's "I did it" answer for a skill, or null. */
export function skillCheck(skill) {
  return (state.skillChecks || []).find((c) => c.skillId === skill.id) || null;
}

/* SHEET WORDS. The learner's lesson sheets (accountData().jpCourse) decide
   what counts as already met. Learning pathway rule: an item that is not on
   a sheet is completely new, whatever a goal fixture says about it. It starts
   in Learning with no ticks, and its first lesson opens with a teach card. */
/* A match needs the same hiragana AND a shared meaning word. Hiragana alone
   is not enough: は is "tooth" on a sheet and "leaf" in a goal. */
let sheetMap = null;
let sheetMapFor = null;
function normKana(k) { return String(k || '').replace(/\[.*?\]/g, '').replace(/[〜~]/g, '').trim(); }
const STOP = new Set(['a', 'an', 'the', 'to', 'of', 'be', 'is', 'and', 'or', 'it', 'one', 'someone', 'something', 'sb', 'sth']);
function meaningWords(en) {
  return String(en || '').toLowerCase().replace(/\(.*?\)/g, ' ').split(/[^a-z]+/).filter((w) => w.length > 1 && !STOP.has(w));
}
function sameMeaning(a, b) {
  const wa = meaningWords(a);
  const wb = new Set(meaningWords(b));
  return wa.some((w) => wb.has(w) || wb.has(w.replace(/s$/, '')) || wb.has(w + 's'));
}
function sheetWords() {
  const c = jpCourse();
  if (sheetMapFor !== c) {
    sheetMapFor = c;
    sheetMap = null;
    if (c) {
      sheetMap = new Map();
      c.lessons.forEach((l) => l.items.forEach(([k, en, img]) => {
        const key = normKana(k);
        if (!sheetMap.has(key)) sheetMap.set(key, []);
        sheetMap.get(key).push({ kind: 'words', lesson: l, en, image: img || null });
      }));
    }
  }
  return sheetMap;
}
function flat(t) { return String(t || '').replace(/[\s　]/g, ''); }
/** The grammar point that teaches a pattern, from any grammar lesson, or null. */
function grammarEntry(item) {
  const k = flat(normKana(item.jp));
  if (k.length < 3) return null;
  for (const g of jpGrammar()) {
    const point = g.points.find((pt) => flat(pt.pattern).includes(k));
    if (point) return { kind: 'grammar', lesson: g, point };
  }
  return null;
}
/** Where an item lives in the learner's material, studied or not: a word
    list (with its picture) or a grammar point. Null when it is in neither. */
export function sheetInfo(item) {
  if (item.kind === 'pattern') return grammarEntry(item);
  const map = sheetWords();
  if (!map) return null;
  return (map.get(normKana(item.jp)) || []).find((e) => sameMeaning(item.en, e.en)) || null;
}
const sheetEntry = sheetInfo;

/* STUDIED LESSONS. Only lessons the learner marks as studied count as met.
   The account file sets the default; the learner changes it on Sheets. */
function studied() {
  return state.studied || accountData().studied || null;
}
export function isStudied(kind, n) {
  const st = studied();
  return !st || (st[kind] || []).includes(Number(n));
}
/** True if the item is on a lesson the learner studied. No course data = every item counts as met. */
export function onSheet(item) {
  if (!jpCourse()) return true;
  const e = sheetEntry(item);
  return !!e && isStudied(e.kind, e.lesson.n);
}

/* STUDIED WORDS OUTSIDE THE GOALS (spec: Daily lesson). Words from studied
   lessons that no goal uses still come back: Practice keeps a small share for
   them, after goal items. They sit in one hidden skill, never shown as a goal.
   Latest lesson first, so what you studied most recently comes back first. */
export const SHEET_SKILL_ID = 'sk-sheets';
let sheetSkillCache = null;
let sheetSkillKey = null;
export function sheetSkill() {
  const c = jpCourse();
  if (!c) return null;
  const key = JSON.stringify(studied()) + '|' + Q().length + '|' + (state.addedSkills || []).length;
  if (sheetSkillCache && sheetSkillKey === key && sheetSkillCache.course === c) return sheetSkillCache;
  const used = new Set();
  Q().forEach((q) => questSkills(q).forEach((s) => (s.items || []).forEach((i) => used.add(normKana(i.jp)))));
  const items = [];
  c.lessons.filter((l) => isStudied('words', l.n)).sort((a, b) => b.n - a.n).forEach((l) => l.items.forEach(([k, en]) => {
    const nk = normKana(k);
    if (!en || used.has(nk)) return;
    used.add(nk);
    items.push({ jp: k, en, kind: 'word', state: 'learning', ticks: { w: 0, s: 0, h: 0, p: 0 }, checks: 0, lesson: l.n });
  }));
  sheetSkillCache = { id: SHEET_SKILL_ID, title: 'From your lessons', items, virtual: true, course: c };
  sheetSkillKey = key;
  return sheetSkillCache;
}

/** A skill's items with the daily lesson's changes laid over the fixture. */
export function skillItems(skill) {
  const over = state.itemPractice || {};
  return (skill.items || []).map((i) => {
    const o = over[skill.id + '|' + i.jp];
    const met = onSheet(i);
    const base = met ? i : Object.assign({}, i, { state: 'learning', ticks: { w: 0, s: 0, h: 0, p: 0 }, checks: 0 });
    return Object.assign({}, base, { isNew: !met, taught: met }, o || {});
  });
}

/** Counts for one skill. `words` counts only new words; patterns apart. */
export function skillProgress(skill) {
  const items = skillItems(skill);
  const wordsOnly = items.filter((i) => i.kind === 'word');
  const count = (list, st) => list.filter((i) => i.state === st).length;
  return {
    words: wordsOnly.length,
    wordsPast: wordsOnly.filter((i) => i.state !== 'learning').length,
    mastered: count(items, 'mastered'),
    waiting: count(items, 'waiting'),
    learning: count(items, 'learning'),
    learningWords: count(wordsOnly, 'learning'),
    learningPatterns: count(items.filter((i) => i.kind === 'pattern'), 'learning'),
    total: items.length,
  };
}

export function skillStatus(skill) {
  if (skill.doneOn || skillCheck(skill)) return 'done';
  const g = skill.gate;
  if (g) {
    const quest = questOfSkill(skill);
    if (g.root && quest) {
      const r = quest.roots.find((x) => x.jp === g.root);
      if (r && r.state === 'learning') return 'locked';
    }
    if (g.skill) {
      const other = skillById(g.skill);
      if (other && skillStatus(other) !== 'done') return 'locked';
    }
  }
  const p = skillProgress(skill);
  if (p.total && p.learning === 0) return 'ready';
  return 'growing';
}

/** The plain words a locked skill shows: its gate, never a price or a date. */
export function gateLabel(skill) {
  const g = skill.gate;
  if (!g) return '';
  if (g.root) return 'Opens when ' + g.root + ' leaves Learning';
  const other = skillById(g.skill);
  return 'Opens when ' + (other ? other.title : 'another skill') + ' is done';
}

export function questSummary(quest) {
  const skills = questSkills(quest);
  return { done: skills.filter((s) => skillStatus(s) === 'done').length, total: skills.length };
}

/** "How much English", oldest first: earlier coffees, then each "I did it". */
export function englishTrend(quest) {
  const own = (state.skillChecks || [])
    .filter((c) => { const s = skillById(c.skillId); return s && questOfSkill(s) === quest; })
    .map((c) => c.english);
  return quest.english.concat(own);
}

/** The core skills with derived counts. A unit counts once, wherever it sits. */
export function coreSkills() {
  const seen = new Set();
  const add = { W: 0, K: 0, G: 0, L: 0, C: 0 };
  Q().forEach((q) => questSkills(q).forEach((s) => {
    skillItems(s).forEach((i) => {
      if (i.state !== 'mastered' || seen.has(i.jp)) return;
      seen.add(i.jp);
      add[i.kind === 'pattern' ? 'G' : 'W'] += 1;
    });
    if (skillStatus(s) === 'done') add.C += 1;
  }));
  /* With course sheets, Words and Grammar show two numbers (gap review 11/30):
     Mastered (the points) out of everything on your sheets, and how much of
     it sits in lessons you studied. More sheets raise the total. Studying a
     lesson never adds a point: only a Mastered item does. */
  const c = jpCourse();
  if (!c) return coreDefs().map((d) => Object.assign({}, d, { have: d.base + add[d.id] }));
  const sk = sheetSkill();
  if (sk) skillItems(sk).forEach((i) => { if (i.state === 'mastered' && !seen.has(i.jp)) { seen.add(i.jp); add.W += 1; } });
  const wordsAll = new Set();
  const wordsStudied = new Set();
  c.lessons.forEach((l) => l.items.forEach(([k]) => { wordsAll.add(normKana(k)); if (isStudied('words', l.n)) wordsStudied.add(normKana(k)); }));
  const gAll = jpGrammar().reduce((n, g) => n + g.points.length, 0);
  const gStudied = jpGrammar().filter((g) => isStudied('grammar', g.n)).reduce((n, g) => n + g.points.length, 0);
  return coreDefs().map((d) => {
    if (d.id === 'W') return Object.assign({}, d, { sheets: true, have: add.W, next: wordsAll.size, studied: wordsStudied.size, unit: 'words' });
    if (d.id === 'G' && gAll) return Object.assign({}, d, { sheets: true, have: add.G, next: gAll, studied: gStudied, unit: 'patterns' });
    return Object.assign({}, d, { have: d.base + add[d.id] });
  });
}

export function coreLabel(id) {
  const c = coreDefs().find((x) => x.id === id);
  return c ? c.label : id;
}

export function recommendedSkills() { return goalData().recommended || []; }

export function feelingWords() {
  return FEELING_WORDS.concat((state.feelings || []).filter((f) => !FEELING_WORDS.includes(f)));
}

/** The pace line for a new small goal (C4): new words at 8 a day. */
export function paceDays(newWords) {
  return Math.max(1, Math.ceil(newWords / 8));
}

/* --- mutations ----------------------------------------------------------- */

/** A small goal from the setup flow. Its new words start in Learning. */
export function addSkill(questId, draft = {}) {
  const rec = recommendedSkills().find((r) => r.key === draft.key) || null;
  const newWords = rec ? rec.newWords : 6;
  const skill = {
    id: 'sk-' + Math.random().toString(36).slice(2, 8),
    questId,
    title: draft.title || (rec && rec.title) || 'My small goal',
    cores: (rec && rec.cores) || ['W', 'C'],
    canDo: draft.canDo,
    due: draft.due,
    milestone: { on: draft.milestoneOn, text: draft.milestone },
    keyPhrase: draft.keyPhrase,
    ifThen: draft.ifThen || '',
    questions: draft.questions,
    known: rec ? rec.known : 0,
    createdOn: iso(today()),
    items: Array.from({ length: newWords }, (_, i) => ({
      jp: 'new word ' + (i + 1), en: '', kind: 'word', state: 'learning', ticks: { w: 0, s: 0, h: 0, p: 0 },
    })).concat(((rec && rec.patterns) || []).map((p) => ({
      jp: p, en: '', kind: 'pattern', state: 'learning', ticks: { w: 0, s: 0, h: 0, p: 0 },
    }))),
  };
  state.addedSkills.push(skill);
  commit({ type: 'skill-add', id: skill.id });
  return skill;
}

/** "I did it". No answer blocks it: "Not yet" and "A lot" are both fine. */
export function completeSkill(skillId, { answers = [], help = null, english = null, feeling = null } = {}) {
  const skill = skillById(skillId);
  if (!skill || skillStatus(skill) !== 'ready') return null;
  const c = { skillId, on: iso(today()), answers, help, english, feeling };
  state.skillChecks.push(c);
  if (feeling && !feelingWords().includes(feeling)) state.feelings.push(feeling);
  commit({ type: 'skill-done', id: skillId });
  return c;
}

export function addFeelingWord(word) {
  const w = String(word || '').trim();
  if (!w || feelingWords().includes(w)) return;
  state.feelings.push(w);
  commit({ type: 'feeling-add' });
}

/* ==========================================================================
   THE DAILY JAPANESE LESSON                                 added 2026-11-30

   Tonight's lesson draws its cards from the main goal without naming it. It
   takes up to 8 items still in Learning, from open skills with the nearest
   due date first, and up to 2 surprise checks on items waiting for one.
   Each card trains one format: the one with the most still to go, easiest
   first (pick, hear, say, write). One right answer = one tick in that format.
   Learning ends at 3 write, 3 say, 3 hear and 1 pick. A surprise check right
   adds 1 check, and 3 make it Mastered. A missed check sends it back to
   Learning with no ticks.
   ========================================================================== */

const NEED = { p: 1, h: 3, s: 3, w: 3 };
const FORMAT_ORDER = ['p', 'h', 's', 'w'];

export function otherGoals() { return goalData().otherGoals || []; }

/** The life areas from the habit side: one per category that has habits. */
export function lifeAreas() {
  const by = new Map();
  activeHabits().filter((h) => !h.studyHabit).forEach((h) => {
    const key = String(h.category || 'other').replace(/^c-/, '');
    if (!by.has(key)) by.set(key, []);
    by.get(key).push(h);
  });
  return Array.from(by, ([key, habits]) => {
    const cat = data.categories.find((c) => c.id.replace(/^c-/, '') === key);
    return { key, name: cat ? cat.name : 'Other', habits, best: Math.max(...habits.map((h) => streakOf(h))) };
  });
}

function goalSnapshot(quest) {
  const out = {};
  questSkills(quest).forEach((s) => {
    const p = skillProgress(s);
    out[s.id] = { wordsPast: p.wordsPast, words: p.words, mastered: p.mastered, learning: p.learning, status: skillStatus(s) };
  });
  return out;
}

/* CREDIT ONCE PER FORMAT PER DAY (spec: Learning pathway). Extra practice
   counts, but a format the item already earned today earns nothing more, so
   extra practice picks a format the item has not earned today. */
function creditedToday(item) {
  return item.credit && item.credit.on === iso(today()) ? item.credit.f : [];
}

/** The format a Learning item trains next, or null when every open format earned credit today. */
function nextFormat(item) {
  const t = item.ticks || { w: 0, s: 0, h: 0, p: 0 };
  const skip = creditedToday(item);
  let best = null;
  FORMAT_ORDER.forEach((f) => {
    const left = NEED[f] - (t[f] || 0);
    if (left > 0 && !skip.includes(f) && (!best || left > best.left)) best = { f, left };
  });
  return best ? best.f : null;
}

/** The finished daily lesson for today, or null. Extra practice is not it. */
export function goalLessonToday() {
  const on = iso(today());
  return (state.goalLessons || []).find((l) => l.on === on && !l.extra) || null;
}

/** Extra practice sessions finished today. */
export function extraLessonsToday() {
  const on = iso(today());
  return (state.goalLessons || []).filter((l) => l.on === on && l.extra);
}

/** Nights with any study: a finished lesson or a skill marked done. */
export function studyNights() {
  const on = new Set((state.goalLessons || []).map((l) => l.on));
  (state.skillChecks || []).forEach((c) => on.add(c.on));
  Q().forEach((q) => questSkills(q).forEach((s) => { if (s.doneOn) on.add(s.doneOn); }));
  return Array.from(on).sort();
}

const NEW_PER_DAY = 8;

/** Tonight's cards. Empty when today's lesson is already done.
    extra: a practice session after the daily lesson. It takes New and
    Practice only. Surprise checks keep their own days. */
export function goalLesson(quest = Q()[0], opts = {}) {
  const extra = !!opts.extra;
  if (!quest) return { cards: [], minutes: 0 };
  const open = questSkills(quest)
    .filter((s) => ['growing', 'ready'].includes(skillStatus(s)))
    .sort((a, b) => (a.due || '9999').localeCompare(b.due || '9999'));
  const pool = [];
  open.forEach((s) => skillItems(s).forEach((i) => pool.push({ skill: s, item: i })));
  /* THE MIX (spec: Daily lesson). 10 items: about 2 New, 5 Practice, 3 Keep.
       New       not on a sheet and not taught yet: a teach card, then a pick
       Practice  in Learning: sheet items first, then items already taught
       Keep      surprise checks, plus now and then a Mastered item that
                 resurfaces as a surprise (never shown as a due review)
     Order: New opens, Practice follows, Keep closes. */
  const SIZE = 10;
  const KEEP_MAX = 3;
  const SHEET_SHARE = 2;
  const sk = sheetSkill();
  const sheetPool = sk ? skillItems(sk).map((i) => ({ skill: sk, item: i })) : [];
  const learningAll = pool.filter((x) => x.item.state === 'learning' && x.item.en && nextFormat(x.item));
  const untaught = learningAll.filter((x) => x.item.isNew && !x.item.taught);
  const waiting = pool.concat(sheetPool).filter((x) => x.item.state === 'waiting')
    .sort((a, b) => (a.item.checks || 0) - (b.item.checks || 0));
  /* A Mastered item resurfaces on about 1 day in 3, from any skill of the goal. */
  const dayN = Math.floor(today().getTime() / 86400000);
  const mastered = [];
  questSkills(quest).forEach((s) => skillItems(s).forEach((i) => { if (i.state === 'mastered' && i.en) mastered.push({ skill: s, item: i }); }));
  sheetPool.forEach((x) => { if (x.item.state === 'mastered') mastered.push(x); });
  const resurface = !extra && dayN % 3 === 0 && mastered.length ? [mastered[dayN % mastered.length]] : [];
  const keep = extra ? [] : waiting.slice(0, KEEP_MAX - resurface.length).concat(resurface);
  /* Keep comes first when space is short: a backlog of checks pauses New.
     New stops for the day at NEW_PER_DAY, extra practice included. */
  const backlog = waiting.length > KEEP_MAX * 2;
  const taughtToday = (state.goalLessons || []).filter((l) => l.on === iso(today())).reduce((n, l) => n + (l.taught || 0), 0);
  const fresh = backlog ? [] : untaught.slice(0, Math.max(0, Math.min(2, NEW_PER_DAY - taughtToday)));
  const goalPractice = learningAll.filter((x) => !x.item.isNew)
    .concat(learningAll.filter((x) => x.item.isNew && x.item.taught));
  /* Studied words outside the goals: a share of 2, more when goal items run short. */
  const sheetPractice = sheetPool.filter((x) => x.item.state === 'learning' && nextFormat(x.item));
  const slots = SIZE - fresh.length - keep.length;
  let sheetTake = Math.min(SHEET_SHARE, sheetPractice.length);
  const goalTake = Math.min(goalPractice.length, slots - sheetTake);
  sheetTake = Math.min(sheetPractice.length, slots - goalTake);
  const practice = goalPractice.slice(0, goalTake).concat(sheetPractice.slice(0, sheetTake));
  const all = pool.concat(sheetPractice.slice(0, 40)).filter((x) => x.item.en);
  const base = (x) => ({ skillId: x.skill.id, jp: x.item.jp, en: x.item.en, kind: x.item.kind, check: false });
  const cards = []
    .concat(fresh.flatMap((x) => [Object.assign(base(x), { format: 't', teach: true }), Object.assign(base(x), { format: 'p' })]))
    .concat(practice.map((x) => Object.assign(base(x), { format: nextFormat(x.item) })))
    .concat(keep.map((x, k) => Object.assign(base(x), { format: k % 2 ? 's' : 'w', check: true, resurface: x.item.state === 'mastered' })));
  /* Pick and hear cards get 3 options: the answer and 2 others from the goal. */
  cards.forEach((c, n) => {
    if (c.format !== 'p' && c.format !== 'h') return;
    const others = all.filter((x) => x.item.jp !== c.jp && x.item.kind === c.kind);
    const a = others[(n * 3) % others.length];
    const b = others[(n * 3 + 5) % others.length];
    const field = c.format === 'p' ? 'jp' : 'en';
    const opts = [c[field], a && a.item[field], b && b.item[field]].filter((v, i, arr) => v && arr.indexOf(v) === i);
    const shift = n % opts.length;
    c.options = opts.slice(shift).concat(opts.slice(0, shift));
    c.correct = c.options.indexOf(c[field]);
  });
  return { cards, minutes: Math.max(5, Math.round(cards.length * 1.2)), fresh: fresh.length, practice: practice.length, keep: keep.length, extra };
}

/** What today's lesson moved on the goal: per skill, before and after. */
export function goalLessonMoves(quest = Q()[0]) {
  const l = goalLessonToday();
  if (!l || !quest) return null;
  const now = goalSnapshot(quest);
  const skills = questSkills(quest).filter((s) => l.before[s.id] && l.touched.includes(s.id)).map((s) => ({
    skill: s, before: l.before[s.id], after: now[s.id], checks: (l.checksRight || {})[s.id] || 0,
  }));
  return { lesson: l, skills };
}

/* --- mutation ------------------------------------------------------------ */

/** Finish today's lesson. results: [{ skillId, jp, format, check, right }]. */
export function finishGoalLesson(results, quest = Q()[0], opts = {}) {
  const extra = !!opts.extra;
  if (!extra && goalLessonToday()) return goalLessonToday();
  if (!state.itemPractice) state.itemPractice = {};
  if (!state.goalLessons) state.goalLessons = [];
  const before = goalSnapshot(quest);
  results.forEach((r) => {
    const skill = skillById(r.skillId);
    if (!skill) return;
    const item = skillItems(skill).find((i) => i.jp === r.jp);
    if (!item) return;
    const key = r.skillId + '|' + r.jp;
    if (r.help) {
      /* A hint or a look at the sheet: no credit, not a miss. The item stays in review. */
      return;
    }
    if (r.teach) {
      state.itemPractice[key] = Object.assign({ state: item.state, ticks: item.ticks, checks: item.checks || 0 }, state.itemPractice[key], { taught: true });
      return;
    }
    if (r.check && item.state === 'mastered') {
      if (!r.right) state.itemPractice[key] = Object.assign({}, state.itemPractice[key], { state: 'mastered', checks: 0, taught: true, recheck: true });
      return;
    }
    if (r.check) {
      if (item.state !== 'waiting') return;
      if (!r.right) { state.itemPractice[key] = { state: 'learning', ticks: { w: 0, s: 0, h: 0, p: 0 }, checks: 0, taught: true }; return; }
      const checks = (item.checks || 0) + 1;
      state.itemPractice[key] = checks >= 3 ? { state: 'mastered', checks, taught: true } : { state: 'waiting', checks, taught: true };
      return;
    }
    if (item.state !== 'learning' || !r.right) return;
    const earned = creditedToday(item);
    if (earned.includes(r.format)) return;
    const ticks = Object.assign({ w: 0, s: 0, h: 0, p: 0 }, item.ticks);
    ticks[r.format] = Math.min(NEED[r.format], (ticks[r.format] || 0) + 1);
    const done = FORMAT_ORDER.every((f) => ticks[f] >= NEED[f]);
    const keep = { taught: true, credit: { on: iso(today()), f: earned.concat(r.format) } };
    state.itemPractice[key] = Object.assign(keep, done ? { state: 'waiting', ticks, checks: 0 } : { state: 'learning', ticks });
  });
  const scored = results.filter((r) => !r.teach);
  const l = {
    on: iso(today()), extra, before, cards: scored.length, right: scored.filter((r) => r.right).length,
    sheetCards: scored.filter((r) => r.skillId === SHEET_SKILL_ID).length,
    taught: results.filter((r) => r.teach).length,
    touched: Array.from(new Set(results.map((r) => r.skillId))),
    checksRight: results.filter((r) => r.check && r.right).reduce((m, r) => { m[r.skillId] = (m[r.skillId] || 0) + 1; return m; }, {}),
  };
  state.goalLessons.push(l);
  commit({ type: 'goal-lesson' });
  return l;
}

/* ==========================================================================
   THE JAPANESE COURSE SHEETS                                added 2026-11-30

   The signed-in learner's own course word lists, preloaded on Sheets. They
   live in the account file (prototype/local/accounts.js), never in the repo.
   They are not exam decks: they never take over Tonight. A word links to the
   goal when a goal skill uses the same hiragana.
   ========================================================================== */

/** This account's data, or an empty object. */
export function accountData() {
  return ACCOUNTS[state.user && state.user.id] || {};
}

export function jpCourse() { return accountData().jpCourse || null; }
export function jpGrammar() { return accountData().jpGrammar || []; }
export function grammarLesson(n) { return jpGrammar().find((g) => g.n === Number(n)) || null; }

/** Mark a lesson as studied or not. kind: 'words' or 'grammar'. */
/* What the last Studied toggle moved, so the page can say it out loud (gap
   review 11/30, item 7). Not saved: it is a one-time notice. */
let lastStudied = null;
function newGoalItems() {
  let n = 0;
  Q().forEach((q) => questSkills(q).forEach((s) => skillItems(s).forEach((i) => { if (i.isNew) n += 1; })));
  return n;
}
export function studiedNote(kind, n) {
  return lastStudied && lastStudied.kind === kind && lastStudied.n === Number(n) ? lastStudied : null;
}
export function toggleStudied(kind, n) {
  const before = newGoalItems();
  const base = studied() || { words: [], grammar: [] };
  const next = { words: (base.words || []).slice(), grammar: (base.grammar || []).slice() };
  const list = next[kind];
  const i = list.indexOf(Number(n));
  if (i >= 0) list.splice(i, 1); else list.push(Number(n));
  state.studied = next;
  const after = newGoalItems();
  const sheetWords = kind === 'words' ? (jpLesson(n) || { items: [] }).items.length : 0;
  lastStudied = { kind, n: Number(n), on: i < 0, moved: Math.abs(before - after), toPractice: after < before, sheetWords };
  commit({ type: 'studied', kind, n });
}

/** The plain sentence for the last toggle on this lesson, or ''. */
export function studiedNoteText(kind, n) {
  const s = studiedNote(kind, n);
  if (!s) return '';
  const unit = kind === 'words' ? 'word' : 'pattern';
  const goal = s.moved
    ? (s.moved === 1 ? '1 goal ' + unit : s.moved + ' goal ' + unit + 's') + (s.toPractice ? ' move from new to practice.' : ' move back to new. Each gets a teach card first.')
    : 'No goal items change.';
  const rest = s.on && kind === 'words' ? ' Its other words join practice, a few at a time.' : '';
  return goal + rest;
}
export function jpLesson(n) {
  const c = jpCourse();
  return (c && c.lessons.find((l) => l.n === Number(n))) || null;
}

/** Every goal skill that uses this word, with the word's state there. */
export function jpGoalUses(kana, en) {
  const out = [];
  Q().forEach((q) => questSkills(q).forEach((s) => {
    const i = skillItems(s).find((x) => normKana(x.jp) === normKana(kana) && sameMeaning(x.en, en));
    if (i) out.push({ skill: s, state: i.state });
  }));
  return out;
}

/** The lesson sheet that holds this item, or null when it is not on a sheet. */
export function jpLessonOf(item) {
  const e = sheetEntry(item);
  return e && e.kind === 'words' ? e.lesson : null;
}

/** For one lesson: its word count and how many of them a goal uses. */
export function jpLessonSummary(lesson) {
  const used = lesson.items.filter(([kana, en]) => jpGoalUses(kana, en).length).length;
  return { words: lesson.items.length, used };
}

/* ==========================================================================
   LESSONS AND THE LEARNING TREE                               added 2026-12-17

   A preview of the HabitCrafts plan docs/plans/2026-12-16-lessons-and-
   learning-tree.md, run on this account's own sheets:
     · each sheet is cut into short lessons, in sheet order, aimed at the
       10 to 15 minute guideline (D2), never split mid-pattern
     · each item has a tree stage: seed (Not met), leaves (Learning), bud
       (left Learning), petals (checks), blossom (Mastered) (D6). Since
       2026-12-19 the screens draw them as seed, sapling, young tree, fruit
       and full tree; the keys stay.
     · home suggests the oldest unfinished lesson (D11)

   STATIC ON PURPOSE. Everything here is a selector. A lesson session keeps
   its answers in the view's module state (views/study-run.js), so finishing
   a lesson writes nothing: the tree, the lessons and home stay as they were.
   A lesson on a sheet marked studied counts as done. The rest are unfinished.

   Stages come from this account's goal items where a goal uses the item, and
   otherwise from the studied marks: a studied item is in Learning with no
   ticks on record here, and an item on an unstudied sheet is a seed.
   ========================================================================== */

/* The plan names these constants. The values are this preview's. */
export const LESSON_TARGET_MIN = 12.5;   /* kLessonTargetMinutes: a guideline, not a rule */
export const TRY_SECONDS = 20;           /* assumption A3 */
export const NEW_CARD_SECONDS = 15;
export const FORMATS = ['Pick', 'Hear', 'Write', 'Say'];
export const TICKS_NEEDED = { Pick: 1, Hear: 3, Write: 3, Say: 3 };   /* kFormatCreditsNeeded */
export const STAGES = ['seed', 'leaves', 'bud', 'petals', 'blossom'];

const WORD_TRIES = ['pick', 'hear', 'build'];
const PATTERN_TRIES = ['pick', 'build', 'key', 'hear', 'say'];
const TRY_FORMAT = { pick: 'Pick', hear: 'Hear', build: 'Write', key: 'Write', say: 'Say' };

function itemSeconds(it) {
  return NEW_CARD_SECONDS + (it.kind === 'pattern' ? PATTERN_TRIES : WORD_TRIES).length * TRY_SECONDS;
}

/* A goal item's growth, from the fixture's state, ticks and checks. */
function growthOfGoalItem(i) {
  const t = i.ticks || {};
  const ticks = { Pick: t.p || 0, Hear: t.h || 0, Write: t.w || 0, Say: t.s || 0 };
  const checks = i.checks || 0;
  if (i.state === 'mastered') return { stage: 'blossom', t: Object.assign({}, TICKS_NEEDED), checks: 3, goal: true };
  if (i.state === 'waiting') return { stage: checks ? 'petals' : 'bud', t: Object.assign({}, TICKS_NEEDED), checks, goal: true };
  return { stage: 'leaves', t: ticks, checks: 0, goal: true };
}

let ltCache = null;
let ltKey = null;
function ltData() {
  const c = jpCourse();
  const g = jpGrammar();
  const key = JSON.stringify(studied()) + '|' + Object.keys(state.itemPractice || {}).length + '|' + Q().length + '|' + (state.addedSkills || []).length;
  if (ltCache && ltKey === key && ltCache.c === c && ltCache.g === g) return ltCache;

  /* Goal items that are met, keyed by hiragana (words) or grammar point id. */
  const goalWords = new Map();
  const goalPoints = new Map();
  Q().forEach((q) => questSkills(q).forEach((s) => skillItems(s).forEach((i) => {
    if (i.isNew) return;
    if (i.kind === 'pattern') {
      const e = grammarEntry(i);
      if (e && !goalPoints.has(e.point.id)) goalPoints.set(e.point.id, i);
    } else {
      const k = normKana(i.jp);
      if (!goalWords.has(k)) goalWords.set(k, []);
      goalWords.get(k).push(i);
    }
  })));

  const growth = new Map();
  const sheets = [];
  (c ? c.lessons : []).forEach((l) => {
    const on = isStudied('words', l.n);
    const items = l.items.map(([jp, en, image], idx) => {
      const it = { key: 'w' + l.n + '-' + idx, kind: 'word', jp, en, image: image || null, sheetId: 'w' + l.n };
      const gi = (goalWords.get(normKana(jp)) || []).find((x) => sameMeaning(x.en, en));
      growth.set(it.key, gi ? growthOfGoalItem(gi) : { stage: on ? 'leaves' : 'seed', t: { Pick: 0, Hear: 0, Write: 0, Say: 0 }, checks: 0, goal: false });
      return it;
    });
    sheets.push({ id: 'w' + l.n, kind: 'words', n: l.n, title: 'Words, lesson ' + l.n, source: l.source || '', studied: on, items });
  });
  g.forEach((gl) => {
    const on = isStudied('grammar', gl.n);
    const items = (gl.points || []).filter((p) => (p.examples || []).length).map((p) => {
      const it = { key: p.id, kind: 'pattern', jp: p.pattern, en: p.goal, point: p, sheetId: 'g' + gl.n };
      const gi = goalPoints.get(p.id);
      growth.set(it.key, gi ? growthOfGoalItem(gi) : { stage: on ? 'leaves' : 'seed', t: { Pick: 0, Hear: 0, Write: 0, Say: 0 }, checks: 0, goal: false });
      return it;
    });
    if (items.length) sheets.push({ id: 'g' + gl.n, kind: 'grammar', n: gl.n, title: 'Grammar ' + gl.n + ': ' + gl.title, source: '', studied: on, items });
  });
  sheets.sort((a, b) => a.n - b.n || (a.kind === 'words' ? -1 : 1));

  /* THE CUT (D2). The number of lessons is the sheet's time over the target,
     rounded. Items stay in sheet order, and a pattern is one item, so a cut
     never falls inside a pattern. A short last lesson stands. */
  const lessons = [];
  sheets.forEach((sh) => {
    const secs = sh.items.map(itemSeconds);
    const total = secs.reduce((a, b) => a + b, 0);
    const n = Math.max(1, Math.round(total / (LESSON_TARGET_MIN * 60)));
    const per = total / n;
    const parts = [[]];
    let acc = 0;
    sh.items.forEach((it, i) => {
      const cur = parts[parts.length - 1];
      if (cur.length && parts.length < n && acc + secs[i] / 2 > per * parts.length) parts.push([]);
      parts[parts.length - 1].push(it);
      acc += secs[i];
    });
    sh.lessons = parts.map((items, i) => {
      const letter = parts.length > 1 ? 'abcdefgh'.charAt(i) : '';
      const seconds = items.reduce((a, it) => a + itemSeconds(it), 0);
      const l = {
        id: sh.id + (letter || 'a'), sheetId: sh.id, kind: sh.kind, n: sh.n,
        label: (sh.kind === 'words' ? 'Lesson ' : 'Grammar ') + sh.n + letter,
        items, minutes: Math.max(1, Math.round(seconds / 60)), done: sh.studied,
      };
      lessons.push(l);
      return l;
    });
  });

  ltCache = { c, g, sheets, lessons, growth };
  ltKey = key;
  return ltCache;
}

/** Every sheet, lowest number first, each with its lessons. */
export function learnSheets() { return ltData().sheets; }
export function learnSheet(id) { return ltData().sheets.find((s) => s.id === id) || null; }
/** Every lesson, in sheet order. */
export function learnLessons() { return ltData().lessons; }
export function learnLesson(id) { return ltData().lessons.find((l) => l.id === id) || null; }
/** The item's growth before any session: { stage, t, checks, goal }. */
export function itemGrowth(item) { return ltData().growth.get(item.key) || { stage: 'seed', t: { Pick: 0, Hear: 0, Write: 0, Say: 0 }, checks: 0, goal: false }; }

/** Home's one lesson (D11): the oldest unfinished lesson, or null. */
export function homeLesson() { return ltData().lessons.find((l) => !l.done) || null; }

/** A lesson pill's fill (D5): its items' ticks over the ticks Learning needs. */
export function tickFill(growths) {
  const need = FORMATS.reduce((a, f) => a + TICKS_NEEDED[f], 0);
  if (!growths.length) return 0;
  const have = growths.reduce((a, g) => a + FORMATS.reduce((b, f) => b + Math.min(g.t[f] || 0, TICKS_NEEDED[f]), 0), 0);
  return have / (need * growths.length);
}

/** How many sheet items sit at each stage. */
export function gardenCounts() {
  const out = { seed: 0, leaves: 0, bud: 0, petals: 0, blossom: 0 };
  ltData().growth.forEach((g) => { out[g.stage] += 1; });
  return out;
}

/** The goal's skills as branches: past-Learning fill, and a gap for a skill
    with no items yet (no sheet feeds it). */
export function goalBranches() {
  const q = Q()[0];
  if (!q) return null;
  return {
    quest: q,
    skills: questSkills(q).map((s) => {
      const p = skillProgress(s);
      return { id: s.id, title: s.title, total: p.total, past: p.total - p.learning, gap: !p.total, done: skillStatus(s) === 'done' };
    }),
  };
}

/* THE TRIES (D7). Built once per lesson, the same every time: a seeded
   shuffle keyed on the lesson, so a re-render never moves a choice. */
function seeded(str) {
  let h = 2166136261;
  for (let i = 0; i < str.length; i++) { h ^= str.charCodeAt(i); h = Math.imul(h, 16777619); }
  return function () {
    h += 0x6D2B79F5;
    let t = h;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
function shuffle(list, rnd) {
  const a = list.slice();
  for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; }
  return a;
}
function choicesFrom(right, pool, rnd, n = 4) {
  const others = shuffle(Array.from(new Set(pool.filter((x) => x && x !== right))), rnd).slice(0, n - 1);
  const opts = shuffle([right].concat(others), rnd);
  return { options: opts, correct: opts.indexOf(right) };
}
function phrases(jp) { return String(jp).split(/[\s　]+/).filter(Boolean); }

/* A word's type, guessed from its kana, so wrong choices match the answer's
   type and the odd one out never gives it away. A sheet carries no word
   type yet, so this guess stands in: ます is a verb, a final い is mostly an
   い adjective, and the rest is other. */
function wordType(it) {
  const jp = String(it.jp).trim();
  if (/ます$/.test(jp)) return 'verb';
  if (/い$/.test(jp)) return 'i';
  return 'other';
}
/* Three wrong choices, drawn in tiers: same type in this lesson, same type
   elsewhere in the sheet, then any type in the lesson, then the sheet. So
   words met in this lesson come first, and the type matches when it can.
   An item with the same kana or the same meaning is never a wrong choice. */
function wrongChoices(it, lesson, sheet, rnd, keep = () => true) {
  const t = wordType(it);
  const ok = (x) => keep(x) && x.key !== it.key && x.jp !== it.jp && x.en !== it.en;
  const same = (x) => wordType(x) === t;
  const tiers = [lesson.items.filter(same), sheet.items.filter(same),
    lesson.items.filter((x) => !same(x)), sheet.items.filter((x) => !same(x))];
  const seen = new Set();
  const out = [];
  tiers.forEach((list) => shuffle(list.filter(ok), rnd).forEach((x) => {
    if (out.length >= 3 || seen.has(x.key) || seen.has('en:' + x.en)) return;
    seen.add(x.key); seen.add('en:' + x.en); out.push(x);
  }));
  return out;
}

function wordTry(kind, it, lesson, sheet, rnd) {
  const pool = wrongChoices(it, lesson, sheet, rnd);
  const base = { kind, key: it.key, fmt: TRY_FORMAT[kind] };
  if (kind === 'pick') return Object.assign(base, choicesFrom(it.en, pool.map((x) => x.en), rnd));
  if (kind === 'hear') {
    const withPic = wrongChoices(it, lesson, sheet, rnd, (x) => !!x.image);
    if (it.image && withPic.length >= 3) {
      const c = choicesFrom(it.key, withPic.map((x) => x.key), rnd);
      const byKey = new Map(sheet.items.map((x) => [x.key, x]));
      return Object.assign(base, { pictures: true, options: c.options.map((k) => byKey.get(k)), correct: c.correct });
    }
    return Object.assign(base, choicesFrom(it.en, pool.map((x) => x.en), rnd));
  }
  /* build: the word's own characters, plus one from another word. */
  const chars = Array.from(it.jp);
  const spare = shuffle(pool.flatMap((x) => Array.from(x.jp)).filter((ch) => !chars.includes(ch)), rnd)[0];
  return Object.assign(base, { tiles: shuffle(spare ? chars.concat([spare]) : chars, rnd), answer: chars.join(''), joiner: '' });
}

function patternTry(kind, it, lesson, rnd) {
  const ex = it.point.examples;
  const e1 = ex[0];
  const e2 = ex[1] || ex[0];
  const others = jpGrammar().flatMap((g) => g.points || []).filter((p) => p.id !== it.key);
  const near = lesson.items.filter((x) => x.key !== it.key).map((x) => x.point).concat(others);
  const base = { kind, key: it.key, fmt: TRY_FORMAT[kind] };
  if (kind === 'pick') return Object.assign(base, { sentence: e1.jp }, choicesFrom(e1.en, near.flatMap((p) => (p.examples || []).map((e) => e.en)), rnd));
  if (kind === 'hear') return Object.assign(base, { sentence: e2.jp }, choicesFrom(e2.en, near.flatMap((p) => (p.examples || []).map((e) => e.en)), rnd));
  if (kind === 'say') return Object.assign(base, { sentence: e1.jp, en: e1.en });
  if (kind === 'build') {
    const ph = phrases(e1.jp);
    return Object.assign(base, { en: e1.en, tiles: shuffle(ph, rnd), answer: ph.join(' '), joiner: ' ' });
  }
  /* key: the last phrase of an example is blanked. The wrong choices are other
     keys of the same lesson first (round 3 note 2). */
  const ph = phrases(e2.jp);
  const k = ph[ph.length - 1];
  const pool = near.map((p) => { const q = phrases(((p.examples || [])[1] || (p.examples || [])[0] || {}).jp || ''); return q[q.length - 1]; });
  return Object.assign(base, { before: ph.slice(0, -1).join(' '), en: e2.en }, choicesFrom(k, pool, rnd));
}

/** A lesson's tries, in order. New cards earn nothing; the rest earn a tick. */
export function lessonTries(id) {
  const lesson = learnLesson(id);
  if (!lesson) return [];
  const sheet = learnSheet(lesson.sheetId);
  const rnd = seeded(id);
  const out = [];
  if (lesson.kind === 'grammar') {
    lesson.items.forEach((it) => {
      out.push({ kind: 'new', key: it.key, fmt: null });
      PATTERN_TRIES.forEach((k) => {
        if (k === 'build' && phrases(it.point.examples[0].jp).length < 2) return;
        out.push(patternTry(k, it, lesson, rnd));
      });
    });
    return out;
  }
  /* Words interleave: meet one, pick it, then hear the one before and build
     the one before that, so each item comes back after a gap. */
  const its = lesson.items;
  its.forEach((it, i) => {
    out.push({ kind: 'new', key: it.key, fmt: null });
    out.push(wordTry('pick', it, lesson, sheet, rnd));
    if (i >= 1) out.push(wordTry('hear', its[i - 1], lesson, sheet, rnd));
    if (i >= 2) out.push(wordTry('build', its[i - 2], lesson, sheet, rnd));
  });
  const n = its.length;
  if (n >= 1) out.push(wordTry('hear', its[n - 1], lesson, sheet, rnd));
  if (n >= 2) out.push(wordTry('build', its[n - 2], lesson, sheet, rnd));
  if (n >= 1) out.push(wordTry('build', its[n - 1], lesson, sheet, rnd));
  return out;
}

/* ============================================================================
   NAVIGATION AND JOURNEYS (plan 3 draft, canvas page "Navigation and
   journeys", 2026-12-19). Search, one item, Discuss with Mari and the
   one-screen start. Marks and the start choice are the only stored facts;
   every list here is derived from the lessons tree.
   ========================================================================= */

/** One lessons-tree item by key, with the lesson it sits in, or null. */
export function learnItem(key) {
  for (const l of ltData().lessons) {
    const it = l.items.find((x) => x.key === key);
    if (it) return { item: it, lesson: l };
  }
  return null;
}

/** Items whose Japanese or English contains the query. Words first, then
    patterns, at most `limit`. An empty query finds nothing. */
export function searchItems(query, limit = 30) {
  const q = String(query || '').trim().toLowerCase();
  if (!q) return [];
  const out = [];
  ltData().lessons.forEach((l) => l.items.forEach((it) => {
    const jp = normKana(it.jp).toLowerCase();
    const en = String(it.en || '').toLowerCase();
    if (jp.includes(q) || en.includes(q)) out.push({ item: it, lesson: l });
  }));
  out.sort((a, b) => (a.item.kind === b.item.kind ? 0 : a.item.kind === 'word' ? -1 : 1));
  return out.slice(0, limit);
}

/** Goal skills whose title contains the query: the topics search shows. */
export function searchSkills(query) {
  const q = String(query || '').trim().toLowerCase();
  if (!q) return [];
  const g = goalBranches();
  return g ? g.skills.filter((s) => s.title.toLowerCase().includes(q)) : [];
}

/** Is this item marked for Discuss with Mari? */
export function isDiscussed(key) {
  return (state.discussMarks || []).some((m) => m.key === key);
}

/** Mark or unmark an item for the next class. `from` says where. */
export function toggleDiscuss(key, from = '') {
  if (!state.discussMarks) state.discussMarks = [];
  const i = state.discussMarks.findIndex((m) => m.key === key);
  if (i >= 0) state.discussMarks.splice(i, 1);
  else state.discussMarks.push({ key, from, at: iso(today()) });
  commit({ type: 'discuss', key });
}

/** The marked items, oldest mark first, each with its item and lesson. */
export function discussList() {
  return (state.discussMarks || []).map((m) => Object.assign({}, m, learnItem(m.key))).filter((m) => m.item);
}

/** The one-screen start: what the learner chose, or null before it. */
export function studyStart() { return state.studyStart || null; }
export function startStudy(pick) {
  state.studyStart = { pick, at: iso(today()) };
  commit({ type: 'study-start', pick });
}
