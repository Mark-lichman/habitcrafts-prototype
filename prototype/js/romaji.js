/* ============================================================================
   HabitCrafts — romaji.js                                               [E4]

   Typed answers on write cards. A learner without a Japanese keyboard types
   romaji ("hana"), and this turns it into hiragana (はな) as they type. Kana
   typed directly passes through untouched. Hepburn and the common kunrei
   spellings both work: shi/si, chi/ti, tsu/tu, fu/hu, ji/zi.
   ========================================================================= */

const MAP = {
  a: 'あ', i: 'い', u: 'う', e: 'え', o: 'お',
  ka: 'か', ki: 'き', ku: 'く', ke: 'け', ko: 'こ', ga: 'が', gi: 'ぎ', gu: 'ぐ', ge: 'げ', go: 'ご',
  sa: 'さ', shi: 'し', si: 'し', su: 'す', se: 'せ', so: 'そ', za: 'ざ', ji: 'じ', zi: 'じ', zu: 'ず', ze: 'ぜ', zo: 'ぞ',
  ta: 'た', chi: 'ち', ti: 'ち', tsu: 'つ', tu: 'つ', te: 'て', to: 'と', da: 'だ', di: 'ぢ', du: 'づ', de: 'で', do: 'ど',
  na: 'な', ni: 'に', nu: 'ぬ', ne: 'ね', no: 'の',
  ha: 'は', hi: 'ひ', fu: 'ふ', hu: 'ふ', he: 'へ', ho: 'ほ', ba: 'ば', bi: 'び', bu: 'ぶ', be: 'べ', bo: 'ぼ',
  pa: 'ぱ', pi: 'ぴ', pu: 'ぷ', pe: 'ぺ', po: 'ぽ',
  ma: 'ま', mi: 'み', mu: 'む', me: 'め', mo: 'も',
  ya: 'や', yu: 'ゆ', yo: 'よ',
  ra: 'ら', ri: 'り', ru: 'る', re: 'れ', ro: 'ろ',
  wa: 'わ', wo: 'を',
  kya: 'きゃ', kyu: 'きゅ', kyo: 'きょ', gya: 'ぎゃ', gyu: 'ぎゅ', gyo: 'ぎょ',
  sha: 'しゃ', shu: 'しゅ', sho: 'しょ', sya: 'しゃ', syu: 'しゅ', syo: 'しょ',
  ja: 'じゃ', ju: 'じゅ', jo: 'じょ', zya: 'じゃ', zyu: 'じゅ', zyo: 'じょ',
  cha: 'ちゃ', chu: 'ちゅ', cho: 'ちょ', tya: 'ちゃ', tyu: 'ちゅ', tyo: 'ちょ',
  nya: 'にゃ', nyu: 'にゅ', nyo: 'にょ', hya: 'ひゃ', hyu: 'ひゅ', hyo: 'ひょ',
  bya: 'びゃ', byu: 'びゅ', byo: 'びょ', pya: 'ぴゃ', pyu: 'ぴゅ', pyo: 'ぴょ',
  mya: 'みゃ', myu: 'みゅ', myo: 'みょ', rya: 'りゃ', ryu: 'りゅ', ryo: 'りょ',
  '-': 'ー',
};

/** Romaji to hiragana. Unfinished syllables stay as typed, so typing feels live. */
export function toHiragana(input) {
  const s = String(input || '').toLowerCase();
  let out = '';
  let i = 0;
  while (i < s.length) {
    const c = s[i];
    if (!/[a-z\-]/.test(c)) { out += c; i += 1; continue; }
    /* Double consonant: っ */
    if (c === s[i + 1] && /[bcdfghjkmpqrstvwxyz]/.test(c)) { out += 'っ'; i += 1; continue; }
    /* n before a consonant or at the end, or "nn": ん */
    if (c === 'n') {
      const nx = s[i + 1];
      /* "konnichiha": the second n starts に. "honn" or "nn " is a plain ん. */
      if (nx === 'n') { out += 'ん'; i += /[aiueoy]/.test(s[i + 2] || '') ? 1 : 2; continue; }
      if (nx === "'") { out += 'ん'; i += 2; continue; }
      if (nx && !/[aiueoy]/.test(nx)) { out += 'ん'; i += 1; continue; }
    }
    let hit = false;
    for (const len of [3, 2, 1]) {
      const k = s.slice(i, i + len);
      if (MAP[k]) { out += MAP[k]; i += len; hit = true; break; }
    }
    if (!hit) { out += s.slice(i); break; }
  }
  return out;
}

/** The form two answers are compared in: hiragana, no spaces, no 〜 or punctuation. */
export function answerForm(text) {
  let t = toHiragana(String(text || '').trim());
  if (/n$/.test(t)) t = t.replace(/n$/, 'ん');
  return t.replace(/[\s　〜~。、！？!?.,]/g, '').replace(/\[.*?\]/g, '');
}
