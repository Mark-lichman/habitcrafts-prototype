/* ============================================================================
   contrast.mjs — the check behind [D 2.0 §8].

   Reads the RAW palette out of prototype/css/tokens.css and asserts two things
   about it. No browser, no dependencies, same contract as smoke.mjs.

     WCAG ratio   answers "can this be read".  A floor: 4.5 text, 3.0 UI.
     OKLCH dL     answers "is this harsh".     A band, not a floor.

   The second one is the point. v1 cleared AA everywhere and still read wrong,
   because its borders sat 67 to 81 dL from their own surfaces. "Too sharp" and
   "too characterless" are the same complaint measured from opposite ends, and
   a WCAG checker sees neither.

   Run:  node scripts/contrast.mjs
   ========================================================================= */

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const TOKENS = path.join(HERE, '..', 'prototype', 'css', 'tokens.css');

/* --- colour maths ---------------------------------------------------------- */

const channels = (hex) => {
  const s = hex.replace('#', '');
  return [0, 2, 4].map((i) => parseInt(s.slice(i, i + 2), 16) / 255);
};
const linear = (c) => (c <= 0.04045 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4));

function relativeLuminance(hex) {
  const [r, g, b] = channels(hex).map(linear);
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

function ratio(a, b) {
  const x = relativeLuminance(a), y = relativeLuminance(b);
  const hi = Math.max(x, y), lo = Math.min(x, y);
  return (hi + 0.05) / (lo + 0.05);
}

/* OKLab L only. Bjorn Ottosson's matrices. */
function oklabL(hex) {
  const [r, g, b] = channels(hex).map(linear);
  const l = Math.cbrt(0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b);
  const m = Math.cbrt(0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b);
  const s = Math.cbrt(0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b);
  return 0.2104542553 * l + 0.7936177850 * m - 0.0040720468 * s;
}
const deltaL = (a, b) => Math.abs(oklabL(a) - oklabL(b)) * 100;

/* --- read the palette out of the file, never a second copy ----------------- */

const css = fs.readFileSync(TOKENS, 'utf8');
const palette = {};
for (const m of css.matchAll(/^\s*(--[ld]-[a-z0-9-]+):\s*(#[0-9A-Fa-f]{6});/gm)) {
  palette[m[1]] = m[2].toUpperCase();
}
const v = (name) => {
  const hex = palette[name];
  if (!hex) throw new Error('tokens.css no longer declares ' + name);
  return hex;
};

/* --- what must hold -------------------------------------------------------- */

const TEXT = 4.5, UI = 3.0;

const legibility = [
  ['light', 'ink on canvas',            '--l-ink',            '--l-canvas',        TEXT],
  ['light', 'ink on surface',           '--l-ink',            '--l-surface',       TEXT],
  ['light', 'ink-strong on canvas',     '--l-ink-strong',     '--l-canvas',        TEXT],
  ['light', 'ink-muted on canvas',      '--l-ink-muted',      '--l-canvas',        TEXT],
  ['light', 'ink-muted on surface',     '--l-ink-muted',      '--l-surface',       TEXT],
  ['light', 'ink-subtle on surface',    '--l-ink-subtle',     '--l-surface',       UI],
  ['light', 'border-control on surface','--l-border-control', '--l-surface',       UI],
  ['light', 'border-focus on canvas',   '--l-border-focus',   '--l-canvas',        UI],
  ['light', 'brand-600 on canvas',      '--l-brand-600',      '--l-canvas',        TEXT],
  ['light', 'gold-700 on canvas',       '--l-gold-700',       '--l-canvas',        TEXT],
  ['light', 'gold-700 on gold-surface', '--l-gold-700',       '--l-gold-surface',  TEXT],
  ['light', 'gold-700 on surface',      '--l-gold-700',       '--l-surface',       UI],
  ['light', 'sage-600 on canvas',       '--l-sage-600',       '--l-canvas',        TEXT],
  ['light', 'clay-600 on canvas',       '--l-clay-600',       '--l-canvas',        TEXT],
  ['light', 'amber-700 on canvas',      '--l-amber-700',      '--l-canvas',        TEXT],
  ['dark',  'ink on canvas',            '--d-ink',            '--d-canvas',        TEXT],
  ['dark',  'ink on surface',           '--d-ink',            '--d-surface',       TEXT],
  ['dark',  'ink-strong on canvas',     '--d-ink-strong',     '--d-canvas',        TEXT],
  ['dark',  'ink-muted on surface',     '--d-ink-muted',      '--d-surface',       TEXT],
  ['dark',  'ink-subtle on surface',    '--d-ink-subtle',     '--d-surface',       UI],
  ['dark',  'border-control on surface','--d-border-control', '--d-surface',       UI],
  ['dark',  'brand on surface',         '--d-brand',          '--d-surface',       TEXT],
  ['dark',  'gold on surface',          '--d-gold',           '--d-surface',       TEXT],
  ['dark',  'gold on brand-hero',       '--d-gold',           '--d-brand-hero',    TEXT],
  ['dark',  'sage on surface',          '--d-sage',           '--d-surface',       TEXT],
  ['dark',  'clay on surface',          '--d-clay',           '--d-surface',       TEXT],
  ['dark',  'amber on surface',         '--d-amber',          '--d-surface',       TEXT],
];

/* [theme, label, a, b, min dL, max dL] — the bands in [D 2.0 §8]. */
const harshness = [
  ['light', 'surface vs canvas',     '--l-surface',      '--l-canvas',   0,  5],
  ['light', 'sunken vs canvas',      '--l-canvas-sunken','--l-canvas',   0,  5],
  ['light', 'border vs surface',     '--l-border',       '--l-surface',  10, 18],
  ['light', 'THE LOUD OBJECT (clay)','--l-clay-600',     '--l-surface',  45, 50],
  ['light', 'earned gold (gold-700)','--l-gold-700',     '--l-surface',  40, 99],
  ['dark',  'surface vs canvas',     '--d-surface',      '--d-canvas',   0,  5],
  ['dark',  'border vs surface',     '--d-border',       '--d-surface',  6,  18],
  ['dark',  'THE LOUD OBJECT (clay)','--d-clay',         '--d-surface',  40, 55],
  ['dark',  'earned gold',           '--d-gold',         '--d-surface',  40, 99],
];

/* --- run ------------------------------------------------------------------- */

let failures = 0;
const pad = (s, n) => String(s).padEnd(n);

console.log('\nLEGIBILITY — WCAG ratio, a floor\n');
for (const [theme, label, a, b, floor] of legibility) {
  const r = ratio(v(a), v(b));
  const ok = r >= floor;
  if (!ok) failures++;
  console.log('  ' + pad(theme, 6) + pad(label, 26) + r.toFixed(2).padStart(6)
    + '  needs ' + floor.toFixed(1) + (ok ? '   ok' : '   ** FAIL **'));
}

console.log('\nHARSHNESS — OKLCH dL, a band [D 2.0 §8]\n');
for (const [theme, label, a, b, lo, hi] of harshness) {
  const d = deltaL(v(a), v(b));
  const ok = d >= lo && d <= hi;
  if (!ok) failures++;
  console.log('  ' + pad(theme, 6) + pad(label, 26) + d.toFixed(1).padStart(6)
    + '  band ' + pad(lo + ' to ' + hi, 9) + (ok ? '  ok' : '  ** OUT OF BAND **'));
}

console.log('');
if (failures) {
  console.error(failures + ' problem(s). The palette is closed: fix the value in tokens.css,');
  console.error('or change the band in docs/design-direction.md §8 and say why.\n');
  process.exit(1);
}
console.log('Palette clears every floor and sits in every band.\n');
