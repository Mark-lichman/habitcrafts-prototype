/* ============================================================================
   HabitCrafts — views/study-goal-new.js
   SET A SMALL GOAL, 4 STEPS.  #/study/goal/new                          [E4]

   A good goal passes 7 checks (C1 to C7, docs/learning-and-mastery-pathways.md
   "Good goals"). A small goal borrows the why (C1) and the check-in (C7) from
   its big goal, so neither is asked again. The steps cover the rest:
     1 choose        recommended (2 to 4) or your own          C2
     2 tools, can-do, due date, pace line                      C3 C4
     3 real-world milestone, key phrase, if-then (skippable)   C5 C6
     4 success questions, then a summary of both measures      C3

   The draft lives in this module, not the store: nothing is saved until
   "Start this goal". Typing updates the draft without a re-render, so a field
   never loses focus; step changes re-render.
   ========================================================================= */

import * as store from '../store.js';
import * as router from '../router.js';
import { html, icon, on, cls, plural } from '../ui.js';
import { fmtDate } from './study-quest.js';

export const meta = {
  title: 'New small goal',
  nav: 'studyGoals',
  level: 1,
};

let draft = null;

function isoPlus(days) {
  const d = new Date();
  d.setDate(d.getDate() + days);
  return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
}

/* Saturdays between tomorrow and the due date: coffee is on Saturday. */
function saturdaysBefore(dueIso) {
  const out = [];
  for (let i = 1; i <= 60 && out.length < 4; i++) {
    const s = isoPlus(i);
    if (s >= dueIso) break;
    const [y, m, d] = s.split('-').map(Number);
    if (new Date(y, m - 1, d).getDay() === 6) out.push(s);
  }
  return out;
}

/* The person the main goal is about, from the account's goal data. */
function who() {
  const q = store.quests()[0];
  return (q && q.person) || 'them';
}

function fresh() {
  return { step: 1, key: null, title: '', action: '', person: who(), condition: '',
    weeks: 4, milestoneOn: null, milestone: '', keyPhrase: '', ifThen: '', ifThenMode: 'suggest',
    questions: ['', '', ''] };
}

function pick(rec) {
  Object.assign(draft, {
    key: rec ? rec.key : 'own', title: rec ? rec.title : '',
    action: rec ? rec.action : '', person: rec ? rec.person : who(),
    condition: rec ? rec.condition : '', keyPhrase: rec ? rec.keyPhrase : '',
    questions: rec ? rec.questions.slice() : ['Did I … outside the app?', 'Did I … with ' + who() + '?', 'Did I get through it with at most a couple of English words?'],
  });
}

function canDo(d) {
  return 'I can ' + (d.action || '…') + ' with ' + (d.person || '…') + (d.condition ? ', ' + d.condition : '') + '.';
}

function steps(n) {
  return html`<ol class="qt-steps" aria-label="Step ${n} of 4">${[1, 2, 3, 4].map((i) => html`<li class="${cls('qt-steps__i', i <= n && 'is-on')}"></li>`)}</ol>`;
}

function stepChoose(quest) {
  const recs = store.recommendedSkills();
  return html`
    <div class="qt-why">For: <strong>${quest.title}</strong>. Your why: ${quest.why}. Check-in: ${quest.checkIn}.</div>
    <h2 class="t-h2">What do you want to be able to do next?</h2>
    <ul class="qt-opts">
      ${recs.map((r) => html`
        <li><button class="qt-opt" type="button" data-rec="${r.key}" aria-pressed="${draft.key === r.key ? 'true' : 'false'}">
          <span class="qt-opt__t">${r.title}</span><span class="qt-opt__b">${r.blurb}</span></button></li>`)}
      <li><button class="qt-opt qt-opt--own" type="button" data-rec="own" aria-pressed="${draft.key === 'own' ? 'true' : 'false'}">
        <span class="qt-opt__t">Write my own</span><span class="qt-opt__b">Start from "I can … with …"</span></button></li>
    </ul>
    <p class="t-body-sm t-muted">Never more than 4 choices. Each one is framed as something to gain.</p>
    <button class="btn btn--primary" type="button" data-next ${draft.key ? '' : 'disabled'}>Next</button>`;
}

function stepTools() {
  const rec = store.recommendedSkills().find((r) => r.key === draft.key);
  const newWords = rec ? rec.newWords : 6;
  const days = store.paceDays(newWords);
  const due = isoPlus(draft.weeks * 7);
  return html`
    <h2 class="t-label">You will learn</h2>
    <ul class="qt-tools">
      <li>${plural(newWords, 'new word')}${rec ? html` <span class="t-muted">· ${rec.known} already yours</span>` : ''}</li>
      ${rec ? rec.patterns.map((p) => html`<li lang="ja">${p}</li>`) : html`<li class="t-muted">Patterns come from the words you add.</li>`}
    </ul>
    <h2 class="t-label">So you can</h2>
    <p class="qt-cando" data-cando>${canDo(draft)}</p>
    <label class="field"><span class="field__label">I can (action)</span><input class="input" data-f="action" value="${draft.action}" placeholder="tell and ask about our weekend plans"></label>
    <label class="field"><span class="field__label">With</span><input class="input" data-f="person" value="${draft.person}"></label>
    <label class="field"><span class="field__label">How</span><input class="input" data-f="condition" value="${draft.condition}" placeholder="in short Japanese sentences"></label>
    <h2 class="t-label">Due date</h2>
    <div class="chip-row" role="group" aria-label="Due date">
      ${[2, 3, 4, 6].map((w) => html`<button class="chip" type="button" data-weeks="${w}" aria-pressed="${draft.weeks === w ? 'true' : 'false'}">${w} weeks · ${fmtDate(isoPlus(w * 7))}</button>`)}
    </div>
    <p class="qt-pace"><strong>${days <= draft.weeks * 7 ? 'Fits your pace.' : 'Tight.'}</strong> ${plural(newWords, 'new word')} at 8 a day: about ${plural(days, 'day')} of new items. Learning and the 3 surprise checks take longer, so the due date ${fmtDate(due)} leaves room.</p>
    <p class="t-body-sm t-muted">Learning measure, judged by the app: these words and patterns past Learning.</p>
    <div class="qt-nav"><button class="btn btn--ghost" type="button" data-back>Back</button><button class="btn btn--primary" type="button" data-next>Next</button></div>`;
}

function stepMilestone() {
  const due = isoPlus(draft.weeks * 7);
  const sats = saturdaysBefore(due);
  if (!draft.milestoneOn || !sats.includes(draft.milestoneOn)) draft.milestoneOn = sats[1] || sats[0] || due;
  if (!draft.milestone) draft.milestone = 'At coffee, ' + (draft.action ? draft.action.replace(/^tell and ask/, 'ask ' + draft.person) : 'try it with ' + draft.person) + '.';
  const suggestion = 'If I freeze, then I will say もういちど、ゆっくりおねがいします.';
  return html`
    <h2 class="t-h2">When will you do it for real?</h2>
    <p class="t-body-sm t-muted">Pick one real event before your due date.</p>
    <div class="chip-row" role="group" aria-label="Milestone date">
      ${sats.map((s) => html`<button class="chip" type="button" data-mon="${s}" aria-pressed="${draft.milestoneOn === s ? 'true' : 'false'}">${fmtDate(s)} · coffee</button>`)}
    </div>
    <label class="field"><span class="field__label">Milestone</span><input class="input" data-f="milestone" value="${draft.milestone}"></label>
    <p class="t-body-sm t-muted">The day before, a reminder shows your key phrase. On the day, the app asks "Did it happen?"</p>
    <label class="field"><span class="field__label">Key phrase: the line you plan to say</span><input class="input" lang="ja" data-f="keyPhrase" value="${draft.keyPhrase}"></label>
    <div class="qt-plan">
      <p class="t-body"><strong>If-then plan</strong> <span class="t-muted">· optional</span></p>
      ${draft.ifThenMode === 'own'
        ? html`<label class="field"><span class="field__label">If … then I will …</span><input class="input" data-f="ifThen" value="${draft.ifThen}"></label>`
        : draft.ifThenMode === 'skip' ? html`<p class="t-body-sm t-muted">Skipped. Your big goal already has one.</p>`
        : html`<p class="t-body-sm">${suggestion}</p>`}
      <div class="chip-row">
        <button class="chip" type="button" data-ifmode="suggest" aria-pressed="${draft.ifThenMode === 'suggest' ? 'true' : 'false'}">Use this</button>
        <button class="chip" type="button" data-ifmode="own" aria-pressed="${draft.ifThenMode === 'own' ? 'true' : 'false'}">Write mine</button>
        <button class="chip" type="button" data-ifmode="skip" aria-pressed="${draft.ifThenMode === 'skip' ? 'true' : 'false'}">Skip</button>
      </div>
    </div>
    <div class="qt-nav"><button class="btn btn--ghost" type="button" data-back>Back</button><button class="btn btn--primary" type="button" data-next>Next</button></div>`;
}

function stepQuestions() {
  return html`
    <h2 class="t-h2">How will you know?</h2>
    <p class="t-body-sm t-muted">Three yes or not-yet questions about the milestone. Each starts with "Did I", about something that happened.</p>
    ${draft.questions.map((q, i) => html`
      <label class="field"><span class="field__label">Question ${i + 1}</span><input class="input" data-q="${i}" value="${q}"></label>`)}
    <section class="card qt-sum" aria-label="Summary">
      <p class="t-body"><strong>${draft.title || 'My small goal'}</strong> · due ${fmtDate(isoPlus(draft.weeks * 7))}</p>
      <p class="t-body-sm">${canDo(draft)}</p>
      <p class="t-body-sm">Milestone: ${fmtDate(draft.milestoneOn)}. ${draft.milestone}</p>
      <p class="t-body-sm">Measured by: words past Learning, and the milestone with 3 yeses. A "not yet" never blocks finishing.</p>
    </section>
    <div class="qt-nav"><button class="btn btn--ghost" type="button" data-back>Back</button><button class="btn btn--primary" type="button" data-start>Start this goal</button></div>`;
}

export function render() {
  if (!draft) draft = fresh();
  const quest = store.quests()[0];
  const body = draft.step === 1 ? stepChoose(quest) : draft.step === 2 ? stepTools()
    : draft.step === 3 ? stepMilestone() : stepQuestions();
  return String(html`
    <div class="page page--study">
      <a class="text-link qt-back" href="#/study/quest/${quest.id}">${icon('chev-left', 'icon--sm')} ${quest.title}</a>
      <header class="page-head"><div class="page-head__text">
        <p class="t-label">New small goal · step ${draft.step} of 4</p>
        <h1 class="t-h1">${['Choose', 'Tools, can-do, due date', 'Milestone and plan', 'Success questions'][draft.step - 1]}</h1>
      </div></header>
      ${steps(draft.step)}
      <section class="card study-panel qt-form">${body}</section>
    </div>`);
}

export function mount(root) {
  if (root.__hcGoalNewBound) return function destroy() {};
  root.__hcGoalNewBound = true;
  const go = (n) => { draft.step = n; router.refresh(); };
  on(root, 'click', '[data-rec]', (e, el) => {
    const k = el.getAttribute('data-rec');
    pick(k === 'own' ? null : store.recommendedSkills().find((r) => r.key === k));
    router.refresh();
  });
  on(root, 'click', '[data-next]', () => go(draft.step + 1));
  on(root, 'click', '[data-back]', () => go(draft.step - 1));
  on(root, 'click', '[data-weeks]', (e, el) => { draft.weeks = Number(el.getAttribute('data-weeks')); router.refresh(); });
  on(root, 'click', '[data-mon]', (e, el) => { draft.milestoneOn = el.getAttribute('data-mon'); router.refresh(); });
  on(root, 'click', '[data-ifmode]', (e, el) => { draft.ifThenMode = el.getAttribute('data-ifmode'); router.refresh(); });
  on(root, 'input', '[data-f]', (e, el) => {
    draft[el.getAttribute('data-f')] = el.value;
    const c = root.querySelector('[data-cando]');
    if (c) c.textContent = canDo(draft);
  });
  on(root, 'input', '[data-q]', (e, el) => { draft.questions[Number(el.getAttribute('data-q'))] = el.value; });
  on(root, 'click', '[data-start]', () => {
    const quest = store.quests()[0];
    const skill = store.addSkill(quest.id, {
      key: draft.key, title: draft.title, canDo: canDo(draft), due: isoPlus(draft.weeks * 7),
      milestoneOn: draft.milestoneOn, milestone: draft.milestone, keyPhrase: draft.keyPhrase,
      ifThen: draft.ifThenMode === 'skip' ? '' : draft.ifThenMode === 'own' ? draft.ifThen : 'If I freeze, then I will say もういちど、ゆっくりおねがいします.',
      questions: draft.questions,
    });
    draft = null;
    router.go('/study/skill/' + skill.id);
  });
  return function destroy() {};
}
