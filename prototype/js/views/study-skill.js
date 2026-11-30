/* ============================================================================
   HabitCrafts — views/study-skill.js
   ONE SKILL, EVERY ITEM.  #/study/skill/:id                            [E4]

   The breakdown the tree leaves out: each item as Mastered, waiting for a
   surprise check, or still learning. Learning items show ticks per format
   (W write, S say, H hear, P pick). Waiting items show check dots, which
   count right answers, never days. No dates, no countdowns, no streaks.
   ========================================================================= */

import * as store from '../store.js';
import { html, icon, cls, plural } from '../ui.js';
import { fmtDate, coreDots } from './study-quest.js';

export const meta = {
  title: 'Skill',
  nav: 'studyGoals',
  level: 1,
};

const NEED = { w: 3, s: 3, h: 3, p: 1 };

function ticks(item) {
  const t = item.ticks || { w: 0, s: 0, h: 0, p: 0 };
  return html`${['w', 's', 'h', 'p'].map((f) => html`
    <span class="qt-tk" aria-label="${{ w: 'Write', s: 'Say', h: 'Hear', p: 'Pick' }[f]}: ${Math.min(t[f], NEED[f])} of ${NEED[f]}">
      <span class="qt-tk__f" aria-hidden="true">${f.toUpperCase()}</span>
      ${Array.from({ length: NEED[f] }, (_, i) => html`<span class="${cls('qt-tk__d', i < t[f] && 'is-on')}" aria-hidden="true"></span>`)}
    </span>`)}`;
}

function checks(item) {
  return html`<span class="qt-ck" aria-label="${item.checks || 0} of 3 checks right">${[0, 1, 2].map((i) => html`<span class="${cls('qt-ck__d', i < (item.checks || 0) && 'is-on')}"></span>`)}</span>`;
}

function chip(item, kind) {
  return html`<li class="${cls('qt-item', 'qt-item--' + kind)}">
    <span class="qt-item__jp" lang="ja">${item.jp}</span>
    ${item.en ? html`<span class="qt-item__en">${item.en}</span>` : ''}
    ${kind === 'waiting' ? checks(item) : ''}
  </li>`;
}

function action(skill, st, p) {
  if (st === 'ready') return html`<a class="btn btn--primary btn--block" href="#/study/did/${skill.id}">I did it</a>
    <p class="t-body-sm t-muted">Words waiting for a check do not hold this up. They count the day each is Mastered.</p>`;
  if (st === 'locked') return html`<p class="qt-left">${icon('lock', 'icon--sm')} ${store.gateLabel(skill)}</p>`;
  if (st === 'done') {
    const c = store.skillCheck(skill);
    const felt = skill.feeling || (c && c.feeling);
    return html`<p class="qt-left">${icon('tick', 'icon--sm')} Done ${fmtDate(skill.doneOn || (c && c.on))}${felt ? ', felt "' + felt.toLowerCase() + '"' : ''} · +1 Conversation <span class="qt-tag">you said</span></p>`;
  }
  const parts = [];
  if (p.learningWords) parts.push(plural(p.learningWords, 'word'));
  if (p.learningPatterns) parts.push(plural(p.learningPatterns, 'pattern'));
  return html`<p class="qt-left">${parts.join(' and ')} still learning. "I did it" opens when they leave Learning.</p>
    <a class="btn btn--secondary btn--block" href="#/study">Practice them in tonight's session</a>`;
}

export function render(params) {
  const skill = store.skillById(params.id);
  if (!skill) {
    return String(html`<div class="page"><div class="empty-state"><p class="empty-state__title">No such skill</p>
      <a class="btn btn--primary" href="#/study/goals">Back to your goals</a></div></div>`);
  }
  const quest = store.questOfSkill(skill);
  const st = store.skillStatus(skill);
  const p = store.skillProgress(skill);
  const items = store.skillItems(skill);
  const of = (s) => items.filter((i) => i.state === s);
  const pct = p.words ? Math.round((p.wordsPast / p.words) * 100) : 0;

  return String(html`
    <div class="page page--study">
      <a class="text-link qt-back" href="${quest ? '#/study/quest/' + quest.id : '#/study/goals'}">${icon('chev-left', 'icon--sm')} ${quest ? quest.title : 'Goals'}</a>
      <header class="page-head">
        <div class="page-head__text">
          <h1 class="t-h1">${skill.title}</h1>
          <p class="page-head__sub t-body">${skill.canDo}</p>
        </div>
      </header>

      <div class="study-split">
        <div class="study-split__main">
          ${skill.milestone && skill.milestone.on ? html`
            <section class="card qt-info" aria-label="Milestone and key phrase">
              <p class="t-body"><strong>Milestone</strong> · ${fmtDate(skill.milestone.on)}: ${skill.milestone.text}</p>
              ${skill.keyPhrase ? html`<p class="qt-phrase" lang="ja">${skill.keyPhrase}</p><p class="t-body-sm t-muted">Your key phrase</p>` : ''}
              ${skill.due ? html`<p class="t-body-sm t-muted">Due ${fmtDate(skill.due)}</p>` : ''}
            </section>` : ''}

          ${items.length ? html`
            <section class="card study-panel" aria-label="Every item">
              ${p.words ? html`
                <p class="t-body"><strong>${p.wordsPast} of ${plural(p.words, 'new word')} past Learning</strong>${skill.known ? html` <span class="t-muted">· ${skill.known} already yours</span>` : ''}</p>
                <span class="qt-bar" aria-hidden="true"><span class="qt-bar__fill" style="inline-size:${pct}%"></span></span>` : ''}

              ${of('mastered').length ? html`
                <h2 class="t-label qt-grp">Mastered · ${of('mastered').length}</h2>
                <ul class="qt-items">${of('mastered').map((i) => chip(i, 'mastered'))}</ul>` : ''}

              ${of('waiting').length ? html`
                <h2 class="t-label qt-grp">Waiting for a surprise check · ${of('waiting').length}</h2>
                <ul class="qt-items">${of('waiting').map((i) => chip(i, 'waiting'))}</ul>
                <p class="t-body-sm t-muted">Dots count checks right. The next check comes on a day you do not know.</p>` : ''}

              ${of('learning').length ? html`
                <h2 class="t-label qt-grp">Still learning · ${of('learning').length}</h2>
                <ul class="qt-rows">
                  ${of('learning').map((i) => html`
                    <li class="qt-row"><span class="qt-row__jp" lang="ja">${i.jp}</span>
                      <span class="qt-row__en">${i.en}${i.isNew ? html` <span class="qt-tag">${i.taught ? 'new' : 'new, not taught yet'}</span>` : ''}</span><span class="qt-row__tk">${ticks(i)}</span></li>`)}
                </ul>
                <p class="t-body-sm t-muted">W write, S say, H hear, P pick. One tick a day per format, only without help. "New" means not on your lesson sheets: the lesson teaches it first.</p>` : ''}
            </section>` : ''}

          <section class="study-panel">${action(skill, st, p)}</section>
        </div>

        <aside class="study-split__rail">
          <section class="card study-panel" aria-label="What it builds">
            <h2 class="t-label">What it builds</h2>
            <p class="t-body">${coreDots(skill.cores)} ${skill.cores.map((c) => store.coreLabel(c)).join(', ')}</p>
            <p class="t-body-sm t-muted">Words and patterns count the day each is Mastered. The can-do adds 1 Conversation when you mark the skill done.</p>
          </section>
          ${skill.questions ? html`
            <section class="card study-panel" aria-label="Success questions">
              <h2 class="t-label">Your success questions</h2>
              <ol class="qt-qs">${skill.questions.map((q) => html`<li class="t-body-sm">${q}</li>`)}</ol>
            </section>` : ''}
        </aside>
      </div>
    </div>`);
}

export function mount() { return function destroy() {}; }
