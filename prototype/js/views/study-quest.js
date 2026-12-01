/* ============================================================================
   HabitCrafts — views/study-quest.js
   THE GOAL TREE.  #/study/quest/:id                                         [E4]

   The big goal (the quest) as a small tree that unlocks, beside the skill
   sheet of five core skills. Spec: docs/learning-and-mastery-pathways.md in
   the app repo. Design: the "Recommended: coffee quest as a skill tree" board.

   ONE BAR PER SKILL. The bar is the share of its new words past Learning. The
   breakdown (Mastered, waiting for a surprise check, learning) lives one tap
   away on the skill screen, so the tree stays calm.

   No dates on anything that waits for a surprise check: checks are a surprise.
   ========================================================================= */

import * as store from '../store.js';
import { html, icon, cls, plural } from '../ui.js';

export const meta = {
  title: 'Goals',
  nav: 'studyGoals',
  level: 0,
};

export function fmtDate(isoDate, withDay = true) {
  if (!isoDate) return '';
  const [y, m, d] = isoDate.split('-').map(Number);
  const dt = new Date(y, m - 1, d);
  return dt.toLocaleDateString('en-US', withDay
    ? { weekday: 'short', month: 'short', day: 'numeric' }
    : { month: 'short', day: 'numeric', year: 'numeric' });
}

export function coreDots(cores) {
  return html`<span class="qt-dots" aria-hidden="true">${cores.map((c) => html`<span class="qt-dot qt-dot--${c}"></span>`)}</span>`;
}

/* One skill on the tree. */
function node(skill) {
  const st = store.skillStatus(skill);
  const p = store.skillProgress(skill);
  const check = store.skillCheck(skill);
  let line = '';
  if (st === 'locked') line = store.gateLabel(skill);
  else if (st === 'done') {
    const on = skill.doneOn || (check && check.on);
    const felt = skill.feeling || (check && check.feeling);
    line = 'Done ' + fmtDate(on) + (felt ? ' · felt "' + felt.toLowerCase() + '"' : '');
  } else if (st === 'ready') line = 'Nothing left in Learning';
  else line = p.wordsPast + ' of ' + plural(p.words, 'new word') + ' past Learning';
  const pct = p.words ? Math.round((p.wordsPast / p.words) * 100) : (st === 'ready' ? 100 : 0);
  return html`
    <li class="${cls('qt-node', 'qt-node--' + st)}" data-node="${skill.id}" data-state="${st}" data-gate="${(skill.gate && skill.gate.skill) || ''}">
      <a class="qt-node__link" href="#/study/skill/${skill.id}">
        <span class="qt-node__title">${skill.title}</span>
        <span class="qt-node__line">${line}</span>
        ${st === 'growing' || st === 'ready'
          ? html`<span class="qt-bar" aria-hidden="true"><span class="qt-bar__fill" style="inline-size:${pct}%"></span></span>`
          : ''}
        <span class="qt-node__foot">
          ${coreDots(skill.cores)}
          ${st === 'done' ? html`<span class="qt-tag">you said</span>` : ''}
          ${st === 'ready' ? html`<span class="qt-node__cta">I did it ${icon('arrow', 'icon--sm')}</span>` : ''}
          ${st === 'growing' ? html`<span class="qt-node__more">Each word ${icon('chev-right', 'icon--sm')}</span>` : ''}
        </span>
      </a>
    </li>`;
}

function trend(quest) {
  const pts = store.englishTrend(quest).slice(-6);
  const y = { lot: 8, little: 26, none: 44 };
  const step = pts.length > 1 ? 200 / (pts.length - 1) : 0;
  const xy = pts.map((v, i) => [46 + i * step, y[v] != null ? y[v] : 26]);
  const last = pts[pts.length - 1];
  const word = { lot: 'a lot', little: 'a little', none: 'none' }[last] || 'a little';
  return html`
    <figure class="qt-trend" aria-label="How much English at your last ${pts.length} coffees. Latest: ${word}.">
      <figcaption class="t-label">How much English</figcaption>
      <svg viewBox="0 0 250 52" aria-hidden="true" focusable="false">
        <g class="qt-trend__grid"><line x1="44" y1="8" x2="248" y2="8"/><line x1="44" y1="26" x2="248" y2="26"/><line x1="44" y1="44" x2="248" y2="44"/></g>
        <g class="qt-trend__axis"><text x="0" y="11">A lot</text><text x="0" y="29">A little</text><text x="0" y="47">None</text></g>
        <polyline class="qt-trend__line" points="${xy.map((p) => p.join(',')).join(' ')}"/>
        ${xy.map((p, i) => html`<circle class="qt-trend__pt" cx="${p[0]}" cy="${p[1]}" r="${i === xy.length - 1 ? 5 : 3.5}"/>`)}
      </svg>
      <p class="t-body-sm t-muted">From your "I did it" answers. A trend, never a pass mark.</p>
    </figure>`;
}

/* The five core skills. Shared with the All goals page. A skill not started
   shows that in words, with no bar. */
export function skillSheet(note) {
  return html`
    <section class="card study-panel" aria-labelledby="core-h">
      <h2 id="core-h" class="t-label">Your core skills</h2>
      <ul class="qt-cores">
        ${store.coreSkills().map((c) => c.notStarted ? html`
          <li class="qt-core is-off">
            <span class="qt-core__head"><span class="qt-dot qt-dot--${c.id}" aria-hidden="true"></span>
              <span class="qt-core__name">${c.label}</span>
              <span class="qt-core__num">Not started</span></span>
            <span class="t-body-sm t-muted">None of your current small goals need it.</span>
          </li>` : c.sheets ? html`
          <li class="qt-core">
            <span class="qt-core__head"><span class="qt-dot qt-dot--${c.id}" aria-hidden="true"></span>
              <span class="qt-core__name">${c.label}</span>
              <span class="qt-core__num">${c.have} Mastered</span></span>
            <span class="qt-bar" aria-hidden="true"><span class="qt-bar__fill qt-bar__fill--${c.id}" style="inline-size:${Math.min(100, Math.round((c.have / Math.max(1, c.next)) * 100))}%"></span></span>
            <span class="t-body-sm t-muted">Studied: ${c.studied} of the ${c.next} ${c.unit} on your sheets</span>
          </li>` : html`
          <li class="qt-core">
            <span class="qt-core__head"><span class="qt-dot qt-dot--${c.id}" aria-hidden="true"></span>
              <span class="qt-core__name">${c.label} · Lv ${c.level}</span>
              <span class="qt-core__num">${c.have} / ${c.next}</span></span>
            <span class="qt-bar" aria-hidden="true"><span class="qt-bar__fill qt-bar__fill--${c.id}" style="inline-size:${Math.min(100, Math.round((c.have / c.next) * 100))}%"></span></span>
            <span class="t-body-sm t-muted">Next: ${c.nextLabel}</span>
          </li>`)}
      </ul>
      <p class="t-body-sm t-muted">1 point = 1 thing proven. A word counts the day it is Mastered, not the day you study its lesson. A can-do counts when you mark its skill done. Never minutes.${store.jpCourse() ? ' More sheets raise the totals.' : ''}${note ? ' ' + note : ''}</p>
    </section>`;
}

/* What today's lesson moved on the goal. Shown on Tonight once the lesson is
   done and on the lesson's last card. The lesson itself never names the goal:
   this panel is where the two meet. */
export function movesPanel() {
  const m = store.goalLessonMoves();
  if (!m) return '';
  const quest = store.quests()[0];
  return html`
    <section class="card study-panel gl-moves" aria-labelledby="moves-h">
      <h2 id="moves-h" class="t-label">Today, for ${quest.title}</h2>
      <ul class="gl-moves__list">
        ${m.skills.map(({ skill, before, after, checks }) => {
          const up = after.wordsPast - before.wordsPast;
          const mastered = after.mastered - before.mastered;
          const pct = after.words ? Math.round((after.wordsPast / after.words) * 100) : 100;
          const was = after.words ? Math.round((before.wordsPast / after.words) * 100) : 100;
          const bits = [];
          if (up > 0) bits.push(plural(up, 'word') + ' left Learning');
          if (mastered > 0) bits.push(mastered + ' Mastered');
          if (checks > mastered) bits.push(plural(checks - mastered, 'surprise check') + ' passed');
          if (!bits.length) bits.push('practiced, no change yet');
          return html`
            <li class="gl-moves__row">
              <a class="gl-moves__link" href="#/study/skill/${skill.id}">
                <span class="gl-moves__head"><span class="t-body">${skill.title}</span>
                  <span class="t-body-sm t-muted">${after.words ? after.wordsPast + ' of ' + after.words : ''}</span></span>
                ${after.words ? html`<span class="qt-bar gl-moves__bar" aria-hidden="true">
                  <span class="qt-bar__fill gl-moves__was" style="inline-size:${was}%"></span>
                  <span class="qt-bar__fill gl-moves__new" style="inset-inline-start:${was}%;inline-size:${pct - was}%"></span></span>` : ''}
                <span class="t-body-sm">${bits.join(' · ')}${after.status === 'ready' && before.status !== 'ready' ? '. "I did it" is open.' : ''}</span>
              </a>
            </li>`;
        })}
      </ul>
      <a class="text-link" href="#/study/quest/${quest.id}">See the whole goal ${icon('arrow', 'icon--sm')}</a>
    </section>`;
}

export function render(params = {}) {
  const quest = (params.id && store.questById(params.id)) || store.quests()[0];
  if (!quest) {
    return String(html`<div class="page"><div class="empty-state"><p class="empty-state__title">No goal here</p>
      <a class="btn btn--primary" href="#/study/goals">Your goals</a></div></div>`);
  }
  const skills = store.questSkills(quest);
  const sum = store.questSummary(quest);
  const locked = skills.filter((s) => store.skillStatus(s) === 'locked');
  const open = skills.filter((s) => ['growing', 'ready'].includes(store.skillStatus(s)));
  const done = skills.filter((s) => store.skillStatus(s) === 'done');
  const ready = open.filter((s) => store.skillStatus(s) === 'ready');

  return String(html`
    <div class="page page--study">
      <a class="text-link qt-back" href="#/study/goals">${icon('chev-left', 'icon--sm')} All goals</a>
      <header class="page-head">
        <div class="page-head__text">
          <p class="t-label">Main goal · ${quest.subject}</p>
          <h1 class="t-h1">${quest.title}</h1>
          <p class="page-head__sub t-body">By ${fmtDate(quest.due, false)}: ${quest.endState.charAt(0).toLowerCase() + quest.endState.slice(1)}.</p>
        </div>
      </header>

      <div class="study-split">
        <div class="study-split__main">
          <section class="card qt-tree" aria-label="The coffee quest as a skill tree" data-tree>
            <svg class="qt-tree__svg" aria-hidden="true" data-tree-svg></svg>
            <div class="qt-tree__top">
              ${trend(quest)}
            </div>
            ${/* The tree grows up from its roots (design: MTQuestTree). The crown
                 counts skills done. Branches are drawn after layout (drawTree). */ ''}
            <div class="qt-crown">
              <div class="qt-seal" role="img" aria-label="${sum.done} of ${sum.total} skills done" data-crown>
                <span class="qt-seal__n">${sum.done} of ${sum.total}</span>
                <span class="qt-seal__l">skills done</span>
              </div>
            </div>

            ${locked.length ? html`
              <h2 class="t-label qt-tier__h">Locked</h2>
              <ul class="qt-tier">${locked.map(node)}</ul>
              <p class="t-body-sm t-muted qt-tier__note">A locked skill names its gate, never a price or a date.</p>` : ''}

            <h2 class="t-label qt-tier__h">Growing</h2>
            <ul class="qt-tier">${open.map(node)}</ul>

            ${done.length ? html`
              <h2 class="t-label qt-tier__h">Done</h2>
              <ul class="qt-tier">${done.map(node)}</ul>` : ''}

            <div class="qt-roots" data-roots>
              <span class="t-body-sm t-muted">Roots, from your lessons:</span>
              ${quest.roots.map((r) => html`<span class="${cls('qt-root', r.state === 'learning' && 'is-learning')}" lang="ja" data-root>${r.jp} ${r.state === 'learning' ? '· learning' : '✓'}</span>`)}
            </div>
          </section>
        </div>

        <aside class="study-split__rail">
          ${ready.length ? html`
            <section class="card study-panel qt-ready" aria-labelledby="ready-h">
              <h2 id="ready-h" class="t-label">${ready[0].title} is ready</h2>
              <p class="t-body">Done it with her? Tell us in 30 seconds.</p>
              <p class="t-body-sm t-muted">Your 3 questions, help, English, and one word for how it felt.</p>
              <a class="btn btn--primary btn--sm" href="#/study/did/${ready[0].id}">I did it</a>
            </section>` : ''}
          ${skillSheet()}
          <section class="card study-panel" aria-labelledby="new-h">
            <h2 id="new-h" class="t-label">Next small goal</h2>
            <p class="t-body-sm t-muted">Pick one when a growing skill is nearly done.</p>
            <a class="btn btn--secondary btn--sm" href="#/study/goal/new">${icon('plus', 'icon--sm')} New small goal</a>
          </section>
        </aside>
      </div>
    </div>`);
}

/* THE BRANCHES. Drawn after layout, because the nodes wrap with the screen
   width. A trunk runs from the roots up to the crown. Every skill hangs off
   the trunk on a curved branch. A locked skill also gets a dashed line down
   to the skill that opens it. Every control is still a plain link. */
function drawTree(root) {
  const tree = root.querySelector('[data-tree]');
  const svg = tree && tree.querySelector('[data-tree-svg]');
  if (!tree || !svg) return;
  const box = tree.getBoundingClientRect();
  const at = (el) => { const r = el.getBoundingClientRect(); return { x: r.left - box.left, y: r.top - box.top, w: r.width, h: r.height }; };
  const crown = tree.querySelector('[data-crown]');
  const roots = tree.querySelector('[data-roots]');
  if (!crown || !roots) return;
  const c = at(crown);
  const rb = at(roots);
  const tx = c.x + c.w / 2;
  const top = c.y + c.h;
  const base = rb.y;
  const paths = [`<path class="qt-trunk" d="M${tx} ${base} L${tx} ${top}"/>`];
  const nodes = Array.from(tree.querySelectorAll('[data-node]'));
  nodes.forEach((n) => {
    const r = at(n);
    const cx = r.x + r.w / 2;
    if (Math.abs(cx - tx) < r.w / 2) return; /* it sits on the trunk */
    const left = cx < tx;
    const sx = left ? r.x + r.w : r.x;
    const sy = r.y + r.h / 2;
    const jy = Math.min(base, sy + r.h * 0.6);
    paths.push(`<path class="qt-branch" d="M${tx} ${jy} C${tx} ${sy} ${(tx + sx) / 2} ${sy} ${sx} ${sy}"/>`);
  });
  nodes.filter((n) => n.dataset.gate).forEach((n) => {
    const g = tree.querySelector(`[data-node="${n.dataset.gate}"]`);
    if (!g) return;
    const a = at(n);
    const b = at(g);
    const ax = a.x + a.w / 2;
    const bx = b.x + b.w / 2;
    paths.push(`<path class="qt-gate" d="M${ax} ${a.y + a.h} C${ax} ${(a.y + a.h + b.y) / 2} ${bx} ${(a.y + a.h + b.y) / 2} ${bx} ${b.y}"/>`);
  });
  tree.querySelectorAll('[data-root]').forEach((el) => {
    const r = at(el);
    const cx = r.x + r.w / 2;
    paths.push(`<path class="qt-rootline" d="M${cx} ${r.y} C${cx} ${base - 8} ${tx} ${r.y} ${tx} ${base - 4}"/>`);
  });
  svg.setAttribute('viewBox', `0 0 ${box.width} ${box.height}`);
  svg.innerHTML = paths.join('');
}

let onResize = null;
export function mount(root) {
  requestAnimationFrame(() => drawTree(root));
  if (onResize) window.removeEventListener('resize', onResize);
  onResize = () => drawTree(root);
  window.addEventListener('resize', onResize);
  return function destroy() { window.removeEventListener('resize', onResize); onResize = null; };
}
