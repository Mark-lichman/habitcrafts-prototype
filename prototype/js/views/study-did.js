/* ============================================================================
   HabitCrafts — views/study-did.js
   "I DID IT".  #/study/did/:id                                          [E4]

   The completion check the learner opens when they feel a goal skill is done.
   One tap per answer, about 30 seconds, no free text required:
     1 the 3 success questions, Yes or Not yet
     2 how much help, how much English (None / A little / A lot)
     3 one word for how it felt, from the list or your own
     4 the celebration: the real event, the key phrase, the feeling, the units
   No answer blocks completion. "How much English" feeds a trend on the big
   goal and is never a pass mark.
   ========================================================================= */

import * as store from '../store.js';
import * as router from '../router.js';
import { html, icon, on, cls } from '../ui.js';

export const meta = {
  title: 'I did it',
  nav: 'studyGoals',
  level: 1,
};

let draft = null;

function seg(name, values, current) {
  return html`<div class="qt-seg" role="group">
    ${values.map(([v, label]) => html`<button class="chip" type="button" data-set="${name}" data-value="${v}" aria-pressed="${current === v ? 'true' : 'false'}">${label}</button>`)}
  </div>`;
}

function dots(n) {
  return html`<ol class="qt-steps" aria-label="Step ${n} of 3">${[1, 2, 3].map((i) => html`<li class="${cls('qt-steps__i', i <= n && 'is-on')}"></li>`)}</ol>`;
}

function celebration(skill) {
  const c = store.skillCheck(skill);
  const p = store.skillProgress(skill);
  const quest = store.questOfSkill(skill);
  const notYet = c && c.answers.some((a) => a === 'not-yet');
  const feltWord = c && c.feeling ? ' And it felt ' + c.feeling.toLowerCase() + '.' : '';
  const wordCount = store.skillItems(skill).filter((i) => i.kind === 'word').length;
  const masteredWords = store.skillItems(skill).filter((i) => i.kind === 'word' && i.state === 'mastered').length;
  return html`
    <section class="hero study-hero qt-celebrate" aria-labelledby="cel-h">
      <p class="hero__label t-label">${skill.title} · done</p>
      <h2 id="cel-h" class="study-hero__title">${skill.canDo.replace(/^I can /, 'You can ').replace(/\.$/, '')}.${feltWord}</h2>
      ${skill.keyPhrase ? html`<p class="qt-phrase qt-phrase--hero" lang="ja">${skill.keyPhrase}</p>` : ''}
    </section>
    <section class="card study-panel" aria-label="What it added">
      <h2 class="t-label">What it added</h2>
      <ul class="qt-units">
        <li><span class="qt-dot qt-dot--C" aria-hidden="true"></span>+1 Conversation <span class="qt-tag">you said</span></li>
        ${wordCount ? html`<li><span class="qt-dot qt-dot--W" aria-hidden="true"></span>${masteredWords} of ${wordCount} new words Mastered so far.${masteredWords < wordCount ? ' The rest count the day each is Mastered.' : ''}</li>` : ''}
        ${p.waiting ? html`<li class="t-muted">${p.waiting} still waiting for a surprise check.</li>` : ''}
      </ul>
      ${notYet ? html`<p class="t-body-sm">One question was "not yet". Want another round?</p>` : ''}
      <div class="study-panel__actions">
        ${notYet ? html`<a class="btn btn--secondary btn--sm" href="#/study/goal/new">Do it again</a>` : ''}
        <a class="btn btn--secondary btn--sm" href="#/study/goal/new">Level up: a new small goal</a>
        <a class="btn btn--primary btn--sm" href="${quest ? '#/study/quest/' + quest.id : '#/study/goals'}">Back to ${quest ? quest.title : 'your goals'}</a>
      </div>
    </section>`;
}

export function render(params) {
  const skill = store.skillById(params.id);
  if (!skill) return String(html`<div class="page"><div class="empty-state"><p class="empty-state__title">No such skill</p><a class="btn btn--primary" href="#/study/goals">Back</a></div></div>`);
  const st = store.skillStatus(skill);
  const head = html`<a class="text-link qt-back" href="#/study/skill/${skill.id}">${icon('chev-left', 'icon--sm')} ${skill.title}</a>`;

  if (st === 'done') {
    return String(html`<div class="page page--study">${head}${celebration(skill)}</div>`);
  }
  if (st !== 'ready') {
    return String(html`<div class="page page--study">${head}
      <div class="empty-state"><p class="empty-state__title">Not ready yet</p>
      <p class="empty-state__body t-body">"I did it" opens when this skill's words and patterns have left Learning.</p>
      <a class="btn btn--primary" href="#/study/skill/${skill.id}">See what is left</a></div></div>`);
  }

  if (!draft || draft.id !== skill.id) draft = { id: skill.id, step: 1, answers: [null, null, null], help: null, english: null, feeling: null };
  const words = store.feelingWords();
  let body;
  if (draft.step === 1) {
    body = html`
      <h2 class="t-h2">Did it happen?</h2>
      ${skill.questions.map((q, i) => html`
        <div class="qt-yn"><p class="t-body">${q}</p>${seg('a' + i, [['yes', 'Yes'], ['not-yet', 'Not yet']], draft.answers[i])}</div>`)}
      <button class="btn btn--primary" type="button" data-step="2">Next</button>`;
  } else if (draft.step === 2) {
    body = html`
      <h2 class="t-h2">How much help did you need?</h2>
      ${seg('help', [['none', 'None'], ['little', 'A little'], ['lot', 'A lot']], draft.help)}
      <h2 class="t-h2">How much English did you use?</h2>
      ${seg('english', [['none', 'None'], ['little', 'A little'], ['lot', 'A lot']], draft.english)}
      <p class="t-body-sm t-muted">A little = 1 or 2 English words, then back to Japanese. Your answers form a trend on the big goal. They never pass or fail anything.</p>
      <div class="qt-nav"><button class="btn btn--ghost" type="button" data-step="1">Back</button><button class="btn btn--primary" type="button" data-step="3">Next</button></div>`;
  } else {
    body = html`
      <h2 class="t-h2">How did it feel?</h2>
      <div class="chip-row" role="group" aria-label="One word">
        ${words.map((w) => html`<button class="chip" type="button" data-set="feeling" data-value="${w}" aria-pressed="${draft.feeling === w ? 'true' : 'false'}">${w}</button>`)}
      </div>
      <form class="qt-own" data-own>
        <label class="field"><span class="field__label">Add your own word</span><input class="input" name="own" maxlength="24"></label>
        <button class="btn btn--ghost btn--sm" type="submit">Add</button>
      </form>
      <p class="t-body-sm t-muted">Optional. Your own words join the list next time.</p>
      <div class="qt-nav"><button class="btn btn--ghost" type="button" data-step="2">Back</button><button class="btn btn--primary" type="button" data-finish>Finish</button></div>`;
  }
  return String(html`
    <div class="page page--study">
      ${head}
      <header class="page-head"><div class="page-head__text"><p class="t-label">I did it</p><h1 class="t-h1">${skill.title}</h1></div></header>
      ${dots(draft.step)}
      <section class="card study-panel qt-form">${body}</section>
    </div>`);
}

export function mount(root) {
  if (root.__hcDidBound) return function destroy() {};
  root.__hcDidBound = true;
  on(root, 'click', '[data-set]', (e, el) => {
    const k = el.getAttribute('data-set');
    const v = el.getAttribute('data-value');
    if (k.charAt(0) === 'a' && k.length === 2) draft.answers[Number(k.slice(1))] = v;
    else draft[k] = v;
    router.refresh();
  });
  on(root, 'click', '[data-step]', (e, el) => { draft.step = Number(el.getAttribute('data-step')); router.refresh(); });
  on(root, 'submit', '[data-own]', (e, el) => {
    e.preventDefault();
    const w = el.querySelector('input').value.trim();
    if (!w) return;
    store.addFeelingWord(w);
    draft.feeling = w;
  });
  on(root, 'click', '[data-finish]', () => {
    store.completeSkill(draft.id, { answers: draft.answers, help: draft.help, english: draft.english, feeling: draft.feeling });
    draft = null;
  });
  return function destroy() {};
}
