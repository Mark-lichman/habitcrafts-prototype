/* ============================================================================
   HabitCrafts — views/study-new.js
   BRING A STUDY SHEET.  #/study/new                                    [E4]

   Two steps: tell us when the exam is and pick the sheet, then build. Shorter
   than Sources on purpose. A creator is making something for an audience and
   will happily choose outputs; a student wants their lessons and wants them
   now, so there are no output toggles and no guiding prompt. Every deck gets
   lessons, questions and diagrams.

   THE BUILD IS HONEST, same as Sources: a determinate meter over named stages,
   no spinner. The prototype does not read files. The drop target picks the
   first sample and the screen says so.
   ========================================================================= */

import * as store from '../store.js';
import * as router from '../router.js';
import { flag } from '../config.js';
import { html, icon, on, cls, plural } from '../ui.js';

export const meta = {
  title: 'New sheet',
  nav: 'studySheets',
  level: 1,
};

const WHEN = [
  { days: 5,  label: 'In 5 days' },
  { days: 9,  label: 'In 9 days' },
  { days: 14, label: 'In 2 weeks' },
];

const STAGES = [
  'Reading your sheet',
  'Finding the big ideas',
  'Drawing the diagrams',
  'Writing the questions',
  'Spacing it out to your exam',
];

const BLANK = { stage: 'pick', sheetId: null, examInDays: 9, startedAt: 0 };
let draft = Object.assign({}, BLANK);

function sheetPreview(s, picked) {
  return html`
    <button class="${cls('card', 'card--interactive', 'sheet-pick', picked && 'is-picked')}"
            type="button" data-sheet="${s.id}" aria-pressed="${picked ? 'true' : 'false'}">
      <span class="sheet-pick__kind t-label">${s.course} · ${s.kind}</span>
      <span class="sheet-pick__title t-h3">${s.title}</span>
      <span class="sheet-paper sheet-paper--peek" aria-hidden="true">
        ${s.lines.slice(0, 3).map((l) => html`<span class="sheet-paper__line">${l}</span>`)}
      </span>
      <span class="t-body-sm t-muted">${s.blurb}</span>
    </button>`;
}

function stepPick() {
  const sheets = store.studySheets();
  return html`
    <div class="study-new">
      <section aria-labelledby="when-h">
        <h2 id="when-h" class="t-label">When is the exam?</h2>
        <div class="chip-row" role="group" aria-labelledby="when-h">
          ${WHEN.map((w) => html`
            <button class="chip" type="button" data-when="${w.days}"
                    aria-pressed="${draft.examInDays === w.days ? 'true' : 'false'}">${w.label}</button>`)}
        </div>
      </section>

      <section aria-labelledby="sheet-h">
        <h2 id="sheet-h" class="t-label">Your study sheet</h2>
        <button class="source-drop study-drop" type="button" data-drop aria-describedby="drop-help">
          ${icon('doc')}
          <span class="source-drop__title">Take a photo or choose a PDF</span>
          <span class="source-drop__sub t-body-sm">Handwritten, typed or printed. Or pick a sample below.</span>
        </button>
        <p id="drop-help" class="visually-hidden">
          The prototype does not read real files. Choosing a sample runs the same
          build with prepared content.
        </p>
        <div class="sheet-picks">
          ${sheets.map((s) => sheetPreview(s, draft.sheetId === s.id))}
        </div>
      </section>

      <div class="source-actions">
        <button class="btn btn--primary" type="button" data-build ${draft.sheetId ? '' : 'disabled'}>
          Make my lessons
        </button>
        <a class="btn btn--ghost" href="#/study">Cancel</a>
      </div>
    </div>`;
}

function stepBuilding() {
  const sheet = store.sheetById(draft.sheetId);
  return html`
    <div class="card card--roomy source-building study-build">
      <span class="sheet-paper" aria-hidden="true">
        ${sheet.lines.map((l, i) => html`<span class="sheet-paper__line" data-build-line="${i}">${l}</span>`)}
      </span>
      <p class="source-building__stage t-body">${STAGES[0]}</p>
      <div class="week-meter" role="progressbar" aria-valuenow="0"
           aria-valuemin="0" aria-valuemax="100" aria-label="Building progress">
        <span class="week-meter__bar"><span class="week-meter__fill" style="inline-size:0%"></span></span>
        <span class="week-meter__label t-body-sm">0%</span>
      </div>
      <p class="t-body-sm t-muted source-building__note">
        ${plural(sheet.lessons.length, 'lesson')} from ${plural(sheet.lines.length, 'line')}.
        Each card will point back to the line on your sheet it came from.
      </p>
    </div>`;
}

export function render() {
  if (!flag('studySheet')) {
    return String(html`<div class="page"><div class="empty-state">
      <p class="empty-state__title">Study sheets are off in this configuration</p>
      <a class="btn btn--primary" href="#/home">Back to today</a></div></div>`);
  }
  const building = draft.stage === 'building';
  return String(html`
    <div class="page">
      <a class="page-back" href="#/study">${icon('arrow-back', 'icon--sm')} Tonight</a>
      <header class="page-head">
        <div class="page-head__text">
          <h1 class="t-h1">${building ? 'Making your lessons' : 'Bring a study sheet'}</h1>
          <p class="page-head__sub t-body">
            ${building
              ? 'About three seconds. Then you can start the first one.'
              : "Your own notes or a teacher's handout. One page is plenty."}
          </p>
        </div>
      </header>
      ${building ? stepBuilding() : stepPick()}
    </div>`);
}

export function mount(root) {
  let raf = null;
  if (draft.stage === 'building') {
    const fill = root.querySelector('.week-meter__fill');
    const meter = root.querySelector('[role="progressbar"]');
    const pctLabel = root.querySelector('.week-meter__label');
    const stageLabel = root.querySelector('.source-building__stage');
    const lines = Array.from(root.querySelectorAll('[data-build-line]'));
    const TOTAL = 3000;
    const tick = (now) => {
      const t = Math.min(1, (now - draft.startedAt) / TOTAL);
      const pct = Math.round(t * 100);
      if (fill) fill.style.inlineSize = pct + '%';
      if (meter) meter.setAttribute('aria-valuenow', String(pct));
      if (pctLabel) pctLabel.textContent = pct + '%';
      if (stageLabel) stageLabel.textContent = STAGES[Math.min(STAGES.length - 1, Math.floor(t * STAGES.length))];
      const lit = Math.floor(t * lines.length * 1.2);
      lines.forEach((el, i) => el.classList.toggle('is-read', i < lit));
      if (t < 1) { raf = requestAnimationFrame(tick); return; }
      raf = null;
      const deck = store.createDeck({ sheetId: draft.sheetId, examInDays: draft.examInDays });
      draft = Object.assign({}, BLANK);
      router.go(deck ? '/study/deck/' + deck.id : '/study');
    };
    raf = requestAnimationFrame(tick);
  }

  /* Bound once per root (see create.js): mount() runs again on every refresh. */
  if (!root.__hcStudyNewBound) {
    root.__hcStudyNewBound = true;
    on(root, 'click', '[data-when]', (e, el) => {
      draft.examInDays = Number(el.getAttribute('data-when'));
      router.refresh();
    });
    on(root, 'click', '[data-sheet]', (e, el) => {
      draft.sheetId = el.getAttribute('data-sheet');
      router.refresh();
    });
    on(root, 'click', '[data-drop]', () => {
      draft.sheetId = store.studySheets()[0].id;
      router.refresh();
    });
    on(root, 'click', '[data-build]', () => {
      if (!draft.sheetId) return;
      draft.stage = 'building';
      draft.startedAt = performance.now();
      router.refresh();
    });
  }

  /* The frame loop must not outlive the view. A remount (a store commit
     elsewhere) resumes from draft.startedAt, so cancelling here loses nothing;
     leaving the route mid-build is handled by the hashchange listener below. */
  const abandon = () => {
    if (draft.stage === 'building' && !location.hash.startsWith('#/study/new')) {
      draft = Object.assign({}, BLANK);
    }
  };
  window.addEventListener('hashchange', abandon);
  return function destroy() {
    if (raf) { cancelAnimationFrame(raf); raf = null; }
    window.removeEventListener('hashchange', abandon);
  };
}
