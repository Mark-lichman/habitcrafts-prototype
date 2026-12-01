/* ============================================================================
   HabitCrafts prototype — scripts/smoke.mjs
   RUN THE DATA LAYER UNDER NODE.        node scripts/smoke.mjs

   Not a test suite. A smoke test, with one job: the rules that the business
   experiments actually depend on are asserted by something other than a
   comment. Every check here maps to a line in a GitHub issue.

     · PTR is DERIVED and never stored                                    [#9]
     · a practice with no mature cohort reports null, not zero             [#9]
     · the guiding prompt demonstrably changes the output                  [#5]
     · each output toggle really removes its output                        [#5]
     · every generated card is traceable to a page and a passage       [#8][#5]
     · nothing publishes unreviewed                                    [#2][#5]
     · a join code is unique                                               [#5]
     · the bridge records its practice and lesson                          [#9]
     · the paywall is on conversion and never on the check-in              [#4]

   WHY IT CAN RUN AT ALL. store.js talks to a persistence ADAPTER rather than
   to sessionStorage, and `render()` is a pure function of the store, so the
   whole data layer is reachable from Node behind four small browser shims. If
   a future change makes this file impossible to run, that is the signal that
   the seam this prototype's production path depends on has been breached.

   It has no dependencies and no framework, same as everything else here.
   ========================================================================= */

import path from 'node:path';
import { pathToFileURL } from 'node:url';

/* --------------------------------------------------------------------------
   THE SHIMS — deliberately the smallest set that works. Four. If this list
   starts growing, the data layer is reaching into the DOM and should not be.
-------------------------------------------------------------------------- */

const mem = new Map();
globalThis.sessionStorage = {
  getItem: (k) => (mem.has(k) ? mem.get(k) : null),
  setItem: (k, v) => mem.set(k, v),
  removeItem: (k) => mem.delete(k),
};
globalThis.window = { HC: null, location: { hash: '', search: '' } };
globalThis.document = {
  documentElement: { setAttribute() {}, getAttribute: () => null },
  querySelector: () => null,
  querySelectorAll: () => [],
  addEventListener() {},
};

const JS = pathToFileURL(path.resolve('prototype/js') + path.sep).href;
const store = await import(JS + 'store.js');
const { convert, SAMPLE_UPLOADS } = await import(JS + 'data-practices.js');

let fails = 0;
const ok = (cond, msg) => {
  console.log((cond ? '  ok   ' : '  FAIL ') + msg);
  if (!cond) fails++;
};
const group = (name) => console.log('\n' + name);

/* ------------------------------------------------------------------------ */

group('— the seed —');
ok(store.state.practices.length === 2, `two seeded practices (${store.state.practices.length})`);
ok(store.state.sources.length === 2, `two seeded sources (${store.state.sources.length})`);
ok(store.state.enrolments.length > 200, `a cohort worth charting (${store.state.enrolments.length})`);

group('— PTR is derived, and never stored [#9] —');
for (const p of store.publishedPractices()) {
  const s = store.studioStats(p.id);
  ok(s.ptr.pct !== null && s.ptr.pct >= 0 && s.ptr.pct <= 100,
     `${p.code}: ptr ${s.ptr.pct}% (${s.ptr.kept}/${s.ptr.of} mature of ${s.enrolled} enrolled)`);
  ok(s.ptr.kept <= s.habits, `${p.code}: kept ≤ habits created`);
  ok(s.ptr.of <= s.enrolled, `${p.code}: mature ≤ enrolled`);
  const series = store.ptrSeries(p.id);
  ok(series.length === 6, `${p.code}: six chart buckets`);
  ok(series.some((r) => r.pct === null), `${p.code}: recent weeks are a gap, not a zero`);
  console.log('        ' + series.map((r) => (r.pct == null ? '–' : r.pct + '%')).join('  '));
}
ok(!('ptr' in store.state.practices[0]), 'no stored ptr field — history is the only fact');

group('— the guiding prompt changes the output [#5] —');
const src = store.state.sources[0];
const all3 = { lessons: true, checks: true, habits: true };
const plain = convert(src, all3, '');
const angled = convert(src, all3, 'for a team lead, mornings');
const short = convert(src, all3, 'keep it short, one week');
ok(plain[0].lessons[0].angle === null, 'no prompt → no angle');
ok(!!angled[0].lessons[0].angle, `prompt → angle: "${angled[0].lessons[0].angle}"`);
ok(angled[0].lessons[0].habitSuggestion.prompt !== plain[0].lessons[0].habitSuggestion.prompt,
   'a morning prompt rewrites the suggested cue');
ok(short.length === 1 && plain.length === 2, `"one week" trims ${plain.length} weeks to ${short.length}`);

group('— each toggle really removes its output [#5] —');
ok(convert(src, { lessons: false, checks: true, habits: true }, '')[0].lessons[0].body.length === 0,
   'Lessons off → no body');
ok(convert(src, { lessons: true, checks: false, habits: true }, '')[0].lessons[0].checks.length === 0,
   'Recall checks off → no checks');
ok(convert(src, { lessons: true, checks: true, habits: false }, '')[0].lessons[0].habitSuggestion === null,
   'Habits off → no suggestion');

group('— every generated card is traceable [#8] —');
const cards = plain.flatMap((w) => w.lessons);
ok(cards.every((l) => l.sourceRef && l.sourceRef.page && l.sourceRef.quote),
   `all ${cards.length} lessons carry a chapter, a page and a passage`);
ok(cards.every((l) => l.checks.every((c) => c.sourceRef && c.sourceRef.page)),
   'every recall check carries its own source ref');

group('— nothing publishes unreviewed [#2] [#5] —');
const s2 = store.addSource(Object.assign({}, SAMPLE_UPLOADS[0], { rightsConfirmed: true }));
const draft = store.bindSource(s2.id, Object.assign({ prompt: '' }, all3));
ok(draft.status === 'draft', 'a freshly bound practice is a draft');
ok(store.publishPractice(draft.id) === null, 'publish is refused while any week is unread');
store.reviewWeek(draft.id, 1);
ok(!store.readyToPublish(draft), 'still refused with one of two weeks read');
store.reviewWeek(draft.id, 2);
const pub = store.publishPractice(draft.id, { plan: 'companion' });
ok(pub && pub.status === 'published', 'published once every week has been opened');

group('— a join code is unique [#5] —');
ok(pub.code && pub.code !== store.state.practices[0].code,
   `collision avoided: ${store.state.practices[0].code} vs ${pub.code}`);
ok(store.practiceByCode(pub.code) === pub, 'the new practice is the one its code resolves to');

group('— the bridge records where it came from [#9] —');
store.joinPractice(pub.id);
ok(store.ptrOf(pub.id).pct === null, 'published today → no mature cohort → null, not 0%');
const lesson = store.practiceLessons(pub)[0];
const h = store.createHabitFromLesson(pub.id, lesson.id, { behavior: 'Test behaviour' });
ok(h.fromPractice === pub.id && h.fromLesson === lesson.id, 'the habit records practice and lesson');
ok(store.state.enrolments.some((e) => e.mine && e.practiceId === pub.id && e.habitCreated),
   'my enrolment records the crossing');

group('— the wall is on conversion, never on the ring [#4] —');
ok(store.needsPlusToBind() === true, 'a second source needs Plus');
const before = store.streakOf(store.state.habits[0]);
store.checkIn(store.state.habits[0].id);
ok(store.streakOf(store.state.habits[0]) >= before, 'check-in works with Plus off — it never consults the wall');
store.startPlus();
ok(store.needsPlusToBind() === false, 'Plus clears the conversion wall');

group('— regenerating one card [#5] —');
const wasAngle = store.practiceLessons(pub)[0].angle;
store.regenerateLesson(pub.id, lesson.id, 'for a team lead');
const now = store.practiceLessons(pub)[0];
ok(now.angle && now.angle !== wasAngle, `a card-level prompt changes that card (${wasAngle} → ${now.angle})`);
ok(now.edited === true, 'and marks it edited, so the author can see what moved');

/* ------------------------------------------------------------------------
   THE STUDENT LAYER [E4]
   ------------------------------------------------------------------------ */

group('— the study plan is derived from attempts, and capped [E4] —');
const deck = store.createDeck({ sheetId: 'sheet-bio-resp', examInDays: 9 });
ok(!!deck && !('plan' in deck) && !('mastered' in deck), 'a deck stores no plan, no mastery, no due dates');
let plan = store.studyPlan(deck);
ok(plan.length === 9, `one plan day per day before the exam (${plan.length})`);
ok(plan.every((d) => d.items.filter((x) => x.kind === 'review').length <= 2),
   'never more than two reviews in a day');
ok(plan.every((d) => d.items.filter((x) => x.kind === 'learn').length <= 1),
   'with nine days for five lessons, never more than one new lesson a day');
ok(plan[plan.length - 1].items.length === 1 && plan[plan.length - 1].items[0].kind === 'mixed',
   'the eve of the exam is one mixed review');
ok(store.studyTonight(deck).next.kind === 'learn' && store.studyTonight(deck).next.lessonId === 'L1',
   'tonight starts with lesson 1');

const tight = store.createDeck({ sheetId: 'sheet-bio-resp', examInDays: 3 });
const tplan = store.studyPlan(tight);
ok(tplan.flatMap((d) => d.items).filter((x) => x.kind === 'learn').length === 5,
   `a short runway still fits all five lessons (${tplan.map((d) => d.items.length).join('/')})`);

group('— finishing a session is the only thing that moves the plan [E4] —');
store.recordAttempt(deck.id, { kind: 'learn', lessonId: 'L1', right: 3, of: 4 });
plan = store.studyPlan(deck);
ok(plan[0].items[0].done === true, 'lesson 1 is done on the day it was done');
ok(plan[1].items.some((x) => x.kind === 'review' && x.lessonId === 'L1'), 'its first review lands the next day');
ok(store.studyTonight(deck).done === true, 'tonight is then finished: a finish line, not a feed');
ok(store.deckMastery(deck).learned === 1, 'mastery is counted from attempts');

group('— the study time is ONE habit, set first, kept by any deck [E4] —');
ok(store.studyHabit() === null, 'no study habit until the student picks a time');
const T = { cue: 'When I pick up my phone to scroll', place: 'At my desk', time: '21:00' };
const sh = store.setStudyTime(T);
ok(store.state.habits.includes(sh) && sh.studyHabit === true, 'the study time is an ordinary habit');
ok(sh.history.length === 1, 'the session finished before picking a time still counts');
ok(store.deckHabit(deck) === sh && store.deckHabit(tight) === sh, 'every deck studies in the same habit');
store.recordAttempt(tight.id, { kind: 'learn', lessonId: 'L1', right: 2, of: 4 });
ok(sh.history.filter((d) => d === sh.history[0]).length === 1, 'two decks in one night check in once');
ok(store.reminderPlan(deck).stage === 'two', 'streak 1: two reminders');
const seedDays = (n) => { sh.history = Array.from({ length: n }, (_, i) => {
  const d = new Date(); d.setHours(0, 0, 0, 0); d.setDate(d.getDate() - i);
  return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
}); store.setStudyTime(T); };
seedDays(4);
ok(store.reminderPlan(deck).stage === 'one', 'streak 4: one reminder');
seedDays(8);
ok(store.reminderPlan(deck).stage === 'quiet', 'streak 8: only if you have not started');
ok(store.state.habits.filter((x) => x.studyHabit).length === 1, 'setting the time again edits, never duplicates');
store.archiveHabit(sh.id);
ok(store.studyHabit() === null, 'an archived study habit is not the active one');
const back = store.setStudyTime(T);
ok(back === sh && !sh.archived && store.state.habits.filter((x) => x.studyHabit).length === 1,
   'adding it again restores the same habit, history and all');

group('— sessions are mostly questions, and mixed reviews interleave [E4] —');
const learnCards = store.sessionCards(deck, 'learn', 'L2');
const qs = learnCards.filter((c) => c.kind === 'check' || c.kind === 'recall').length;
ok(qs / learnCards.length >= 0.6, `a lesson is mostly questions (${qs} of ${learnCards.length})`);
ok(store.sessionCards(deck, 'review', 'L1').every((c) => c.kind === 'check' || c.kind === 'recall'),
   'a review is questions only');
store.recordAttempt(deck.id, { kind: 'learn', lessonId: 'L2', right: 4, of: 5 });
const mixed = store.sessionCards(deck, 'mixed', null);
const fromLesson = (c) => store.deckLessons(deck).find((l) => l.cards.includes(c)).id;
ok(mixed.every((c, i) => i === 0 || fromLesson(c) !== fromLesson(mixed[i - 1])),
   'no two consecutive mixed cards come from the same lesson');
const sheet = store.sheetById('sheet-bio-resp');
ok(sheet.lessons.every((l) => l.cards.every((c) => sheet.lines[c.line - 1])),
   'every card points at a real line of the sheet');

/* The goal fixture is account data (prototype/local/accounts.js, git-ignored).
   Without it these groups skip. */
if (store.quests().length) {
group('— goals: derived counts and the "not on a sheet is new" rule —');
const q = store.quests()[0];
const food = store.skillById('sk-food');
const fp = store.skillProgress(food);
ok(fp.words === 15 && fp.wordsPast === 6, `Food talk: 6 of 15 new words past Learning (${fp.wordsPast} of ${fp.words})`);
const foodItems = store.skillItems(food);
ok(foodItems.filter((i) => !i.isNew).every((i) => store.onSheet(i)) && foodItems.some((i) => i.isNew),
   'Food talk mixes sheet words and new words');
ok(foodItems.filter((i) => i.isNew).every((i) => i.state === 'learning' && !i.taught),
   'a word not on a sheet starts in Learning, not taught yet, whatever the fixture says');
const advice = store.skillById('sk-advice');
ok(store.skillStatus(advice) === 'growing', 'Ask for advice is growing: none of its 4 items is on a sheet');
ok(store.skillStatus(store.skillById('sk-family')) === 'locked', 'Family and grandkids is locked behind Ask for advice');
ok(store.completeSkill('sk-food', {}) === null, 'a growing skill cannot be marked done');
const wordsHave = store.coreSkills().find((c) => c.id === 'W').have;
const wordsCore = store.coreSkills().find((c) => c.id === 'W');
ok(wordsHave < 100 && wordsCore.sheets, `Words points count only Mastered words, never studied ones (${wordsHave})`);
ok(wordsCore.next === new Set(store.jpCourse().lessons.flatMap((l) => l.items.map((i) => i[0].replace(/\[.*?\]/g, '').replace(/[〜~]/g, '').trim()))).size && wordsCore.studied > 500,
   `the Words total is every word on the sheets, with studied apart (${wordsCore.studied} of ${wordsCore.next})`);
const advise = store.skillItems(store.skillById('sk-advice')).find((i) => i.jp === '〜たらいいですか');
ok(advise && !advise.isNew && store.sheetInfo(advise).kind === 'grammar' && store.sheetInfo(advise).lesson.n === 26,
   '〜たらいいですか is met: grammar lesson 26 is studied');
const garden0 = store.skillProgress(store.skillById('sk-garden')).learning;
store.toggleStudied('words', 16);
ok(!store.isStudied('words', 16), 'a lesson can be marked not studied');
store.toggleStudied('words', 16);
ok(store.isStudied('words', 16) && store.skillProgress(store.skillById('sk-garden')).learning === garden0, 'marking it studied again restores it');
const sushi = store.sheetInfo({ jp: 'すし', en: 'sushi', kind: 'word' });
ok(!sushi || !!sushi.image, 'a word found on a word list carries its picture');
const { toHiragana, answerForm } = await import(JS + 'romaji.js');
ok(toHiragana('konnichiha') === 'こんにちは' && toHiragana('gakkou') === 'がっこう' && answerForm('shinbun') === 'しんぶん',
   'typed romaji turns into hiragana');
ok(answerForm('〜たらいいですか') === answerForm('taraiidesuka'), 'a typed answer ignores 〜 and matches the hiragana');
const leaf = store.skillItems(store.skillById('sk-garden')).find((i) => i.jp === 'は');
ok(leaf && leaf.isNew, 'は "leaf" is new: the sheet は means "tooth", and a match needs the meaning too');
ok(store.jpLessonOf({ jp: 'は', en: 'tooth' }).n === 16, 'は "tooth" is found on lesson 16');

group('— the daily Japanese lesson: sheets first, new items taught first —');
ok(q.skills.every((sk) => (sk.items || []).every((i) => !/[一-鿿]/.test(i.jp))),
   'the coffee goal has no kanji: every item is hiragana or katakana');
ok(store.coreSkills().find((c) => c.id === 'K').notStarted, 'Kanji shows as not started');
const gLesson = store.goalLesson();
const teach = gLesson.cards.filter((c) => c.teach);
ok(gLesson.cards.length > 0 && gLesson.cards.length <= 12, `tonight has 1 to 12 cards (${gLesson.cards.length})`);
ok(teach.length <= 2 && teach.length === gLesson.fresh, `at most 2 new items, each with a teach card (${teach.length})`);
ok(teach.every((t) => { const k = gLesson.cards.indexOf(t); const nx = gLesson.cards[k + 1]; return nx && nx.jp === t.jp && nx.format === 'p'; }),
   'each teach card is followed by an easy pick of the same item');
ok(gLesson.cards.slice(0, teach.length * 2).every((c) => c.teach || c.format === 'p'), 'new items open the lesson');
const practice = gLesson.cards.filter((c) => !c.check && !c.teach && !teach.some((t) => t.jp === c.jp));
ok(practice.length >= teach.length && practice.every((c) => store.onSheet(c)), 'the rest of the practice comes from the sheets');
ok(gLesson.keep <= 3 && gLesson.cards.filter((c) => c.check).length === gLesson.keep, `Keep closes the lesson with at most 3 items (${gLesson.keep})`);
ok(gLesson.cards.slice(-gLesson.keep).every((c) => c.check), 'Keep items come last');
ok(gLesson.fresh + gLesson.practice + gLesson.keep <= 10, 'the lesson holds at most 10 items');
ok(gLesson.cards.filter((c) => c.options).every((c) => c.options[c.correct] === (c.format === 'p' ? c.jp : c.en)),
   'every pick and hear card holds its right answer');
const garden = store.skillById('sk-garden');
const gardenTicks = () => store.skillItems(garden).reduce((n, i) => n + Object.values(i.ticks || {}).reduce((a, b) => a + b, 0), 0);
const ticksBefore = gardenTicks();
const res = store.finishGoalLesson(gLesson.cards.map((c) => ({ skillId: c.skillId, jp: c.jp, format: c.format, check: c.check, teach: !!c.teach, right: c.teach ? null : true })));
ok(store.goalLessonToday() === res, 'the lesson is recorded for today');
ok(res.cards === gLesson.cards.length - teach.length && res.taught === teach.length, 'teach cards earn no credit and are not scored');
ok(teach.every((t) => store.skillItems(store.skillById(t.skillId)).find((i) => i.jp === t.jp).taught), 'a teach card marks the item taught');
ok(gardenTicks() > ticksBefore, 'a right answer adds a tick to a Her garden word');
const moves = store.goalLessonMoves();
ok(moves && moves.skills.length === res.touched.filter((id) => id !== store.SHEET_SKILL_ID).length, 'the goal panel lists every goal skill the lesson touched');
ok(moves.skills.reduce((n, m) => n + m.checks, 0) === gLesson.cards.filter((c) => c.check).length, 'passed surprise checks are counted');
ok(store.finishGoalLesson([]) === res, 'a second finish on the same day changes nothing');
ok(gLesson.cards.some((c) => c.skillId === store.SHEET_SKILL_ID), 'Practice includes studied words that no goal uses');
ok(gLesson.cards.filter((c) => c.skillId === store.SHEET_SKILL_ID).length <= 8 && gLesson.cards.filter((c) => c.skillId !== store.SHEET_SKILL_ID && !c.check && !c.teach).length >= 1,
   'goal items come first, studied words take a share');

group('— Extra practice —');
const more = store.goalLesson(undefined, { extra: true });
ok(more.cards.length > 0, 'extra practice is open after the daily lesson');
ok(more.cards.every((c) => !c.check), 'extra practice has no surprise checks');
const earnedToday = (c) => (store.skillItems(store.skillById(c.skillId)).find((i) => i.jp === c.jp).credit || { f: [] }).f;
ok(more.cards.filter((c) => !c.teach).every((c) => !earnedToday(c).includes(c.format)), 'extra practice trains only formats not earned today');
const extraRes = store.finishGoalLesson(more.cards.map((c) => ({ skillId: c.skillId, jp: c.jp, format: c.format, check: false, teach: !!c.teach, right: c.teach ? null : true })), undefined, { extra: true });
ok(extraRes.extra && store.extraLessonsToday().length === 1 && store.goalLessonToday() === res, 'an extra session is recorded apart from the daily lesson');
const sameAgain = more.cards.find((c) => !c.teach && c.skillId !== store.SHEET_SKILL_ID);
if (sameAgain) {
  const k = sameAgain.skillId + '|' + sameAgain.jp;
  const before = JSON.stringify(store.state.itemPractice[k].ticks);
  store.finishGoalLesson([{ skillId: sameAgain.skillId, jp: sameAgain.jp, format: sameAgain.format, check: false, right: true }], undefined, { extra: true });
  ok(JSON.stringify(store.state.itemPractice[k].ticks) === before, 'a format earns credit once per day, however many sessions');
}
ok(store.studyNights().length >= 3, 'study nights count lessons and skills marked done');

group('— Studied notice —');
store.toggleStudied('words', 12);
ok(/goal word/.test(store.studiedNoteText('words', 12)) && /back to new/.test(store.studiedNoteText('words', 12)), 'unmarking lesson 12 says its goal words go back to new');
store.toggleStudied('words', 12);
ok(/new to practice/.test(store.studiedNoteText('words', 12)), 'marking it again says they move to practice');
ok(store.studiedNoteText('words', 13) === '', 'the notice shows only on the lesson you changed');

group('— "I did it" —');
/* Move Ask for advice's items out of Learning, as later lessons would. */
store.skillItems(advice).forEach((i) => { store.state.itemPractice['sk-advice|' + i.jp] = { state: 'waiting', checks: 1, taught: true }; });
ok(store.skillStatus(advice) === 'ready', 'Ask for advice is ready once nothing is in Learning: waiting items do not block it');
const conv = () => store.coreSkills().find((c) => c.id === 'C').have;
const c0 = conv();
const before0 = store.questSummary(q).done;
store.completeSkill('sk-advice', { answers: ['yes', 'not-yet', 'yes'], help: 'little', english: 'none', feeling: 'Calm' });
ok(store.skillStatus(advice) === 'done', 'a "not yet" answer does not block completion');
ok(conv() === c0 + 1, 'the can-do adds 1 Conversation');
ok(store.questSummary(q).done === before0 + 1, 'the tree counts one more skill done');
ok(store.skillStatus(store.skillById('sk-family')) !== 'locked', 'finishing Ask for advice opens Family and grandkids');
ok(store.englishTrend(q).at(-1) === 'none', 'the English answer joins the trend');
ok(store.feelingWords().includes('Calm'), 'an own feeling word joins the list');
const added = store.addSkill(q.id, { key: 'weekend', canDo: 'I can talk about the weekend.', due: '2027-01-02',
  milestoneOn: '2026-12-19', milestone: 'At coffee, ask about the weekend.', keyPhrase: 'しゅうまつはなにをしますか。',
  questions: ['a', 'b', 'c'] });
ok(store.skillStatus(added) === 'growing' && store.questSkills(q).includes(added), 'a new small goal starts growing on the tree');
} else {
  group('— goals: skipped, no account goal data in prototype/local/accounts.js —');
}

console.log('\n' + (fails ? `${fails} FAILURE(S)` : 'all checks passed') + '\n');
process.exit(fails ? 1 : 0);
