/*
 * Kana Slash — katakana helpers: tokenizing words into cuttable orbs,
 * romaji for each orb, and look-alike decoys.
 *
 * A "token" is what one orb carries: a single katakana, or a base kana plus
 * its small companion (キャ, ジュ, ファ, ティ…), since those are read as one
 * sound. ッ (small tsu) and ー (long-vowel mark) are tokens of their own.
 */
window.Kana = (() => {
  'use strict';

  const SMALL = 'ャュョァィゥェォ';

  const BASE = {
    ア: 'a', イ: 'i', ウ: 'u', エ: 'e', オ: 'o',
    カ: 'ka', キ: 'ki', ク: 'ku', ケ: 'ke', コ: 'ko',
    サ: 'sa', シ: 'shi', ス: 'su', セ: 'se', ソ: 'so',
    タ: 'ta', チ: 'chi', ツ: 'tsu', テ: 'te', ト: 'to',
    ナ: 'na', ニ: 'ni', ヌ: 'nu', ネ: 'ne', ノ: 'no',
    ハ: 'ha', ヒ: 'hi', フ: 'fu', ヘ: 'he', ホ: 'ho',
    マ: 'ma', ミ: 'mi', ム: 'mu', メ: 'me', モ: 'mo',
    ヤ: 'ya', ユ: 'yu', ヨ: 'yo',
    ラ: 'ra', リ: 'ri', ル: 'ru', レ: 're', ロ: 'ro',
    ワ: 'wa', ヲ: 'wo', ン: 'n',
    ガ: 'ga', ギ: 'gi', グ: 'gu', ゲ: 'ge', ゴ: 'go',
    ザ: 'za', ジ: 'ji', ズ: 'zu', ゼ: 'ze', ゾ: 'zo',
    ダ: 'da', ヂ: 'ji', ヅ: 'zu', デ: 'de', ド: 'do',
    バ: 'ba', ビ: 'bi', ブ: 'bu', ベ: 'be', ボ: 'bo',
    パ: 'pa', ピ: 'pi', プ: 'pu', ペ: 'pe', ポ: 'po',
  };

  // Look-alikes (shape) and voicing families (゛/゜). A decoy drawn from the
  // same group as the needed kana is what actually teaches the difference.
  const GROUPS = [
    'シツッ', 'ソンリノ', 'クケタ', 'ワウフク', 'フヌス', 'マアム', 'チテナ',
    'コユロヨエ', 'ノメナ', 'ハル', 'セヒサ', 'ラヲフ', 'ホキモ', 'トドヤイ',
    'レルン', 'ネホオ', 'ミシ', 'ーニ',
    'カガ', 'キギ', 'クグ', 'ケゲ', 'コゴ', 'サザ', 'シジ', 'スズ', 'セゼ', 'ソゾ',
    'タダ', 'チヂ', 'ツヅ', 'テデ', 'トド', 'ハバパ', 'ヒビピ', 'フブプ', 'ヘベペ', 'ホボポ',
  ];

  const EXTENDED = ['ファ', 'フィ', 'フェ', 'フォ', 'ティ', 'ディ', 'ウィ', 'ウェ', 'ウォ', 'シェ', 'ジェ', 'チェ'];

  // Common single kana used to pad decoys when no look-alike is left.
  const POOL = Object.keys(BASE).filter((k) => !'ヲヂヅヌ'.includes(k));

  function tokenize(word) {
    const out = [];
    for (const ch of word) {
      if (SMALL.includes(ch) && out.length) out[out.length - 1] += ch;
      else out.push(ch);
    }
    return out;
  }

  function romaji(tok) {
    if (tok === 'ッ') return '(tsu)';
    if (tok === 'ー') return '~';
    if (BASE[tok]) return BASE[tok];
    if (tok.length === 2 && BASE[tok[0]]) {
      const b = BASE[tok[0]], s = tok[1];
      if ('ャュョ'.includes(s)) {
        const v = { ャ: 'a', ュ: 'u', ョ: 'o' }[s];
        const stem = b.slice(0, -1);
        return /(sh|ch|j)$/.test(stem) ? stem + v : stem + 'y' + v;
      }
      const v = { ァ: 'a', ィ: 'i', ゥ: 'u', ェ: 'e', ォ: 'o' }[s];
      const stem = b.replace(/[aiueo]$/, '') || 'w';
      return stem + v;
    }
    return tok;
  }

  function lookalikes(ch) {
    const set = new Set();
    for (const g of GROUPS) if (g.includes(ch)) for (const c of g) if (c !== ch) set.add(c);
    return [...set];
  }

  function shuffle(a) {
    for (let i = a.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [a[i], a[j]] = [a[j], a[i]];
    }
    return a;
  }

  // Up to `n` decoy tokens for `tok`, never one in `exclude` (the word's own
  // tokens). Look-alikes first (~70% of picks), then random fill.
  function decoys(tok, exclude, n) {
    let near;
    if (tok.length === 2) {
      // Digraph: swap the small kana (キャ→キュ/キョ) or the base (キャ→ギャ).
      const base = tok[0], small = tok[1];
      if ('ャュョ'.includes(small)) {
        near = [...'ャュョ'].filter((s) => s !== small).map((s) => base + s);
        // Only i-row kana combine with ャュョ (キャ, ギャ, ピャ…).
        near = near.concat(lookalikes(base).filter((b) => b !== 'ヂ' && /i$/.test(BASE[b] || '')).map((b) => b + small));
      } else {
        // Loanword combos (ファ, ティ, ウェ…): only real ones, sharing a part.
        near = EXTENDED.filter((c) => c[0] === base || c[1] === small);
      }
    } else {
      near = lookalikes(tok);
    }
    const out = [];
    const ok = (c) => c && !exclude.has(c) && !out.includes(c) && c !== tok;
    shuffle(near);
    for (const c of near) {
      if (out.length >= n) break;
      if (Math.random() < 0.7 && ok(c)) out.push(c);
    }
    let guard = 0;
    while (out.length < n && guard++ < 200) {
      const c = POOL[Math.floor(Math.random() * POOL.length)];
      if (ok(c)) out.push(c);
    }
    return out;
  }

  // Romaji for a whole kana string (hiragana or katakana): ッ doubles the next
  // consonant, ー and おう/おお/うう/ああ/ええ become macrons (tōkyō, kōhī), ん before a
  // vowel or y gets an apostrophe. `next` is the kana that follows (so the
  // reading がっ before こう gives "gak").
  const MACRON = { a: 'ā', i: 'ī', u: 'ū', e: 'ē', o: 'ō' };
  function toKatakana(str) {
    return [...str].map((c) => (c >= 'ぁ' && c <= 'ゖ' ? String.fromCharCode(c.charCodeAt(0) + 0x60) : c)).join('');
  }
  function fromKana(str, next = '') {
    const toks = tokenize(toKatakana(str));
    const nextRo = next ? romaji(tokenize(toKatakana(next))[0] || '') : '';
    let out = '';
    toks.forEach((t, i) => {
      if (t === 'ッ') {
        const after = i + 1 < toks.length ? romaji(toks[i + 1]) : nextRo;
        out += after.startsWith('ch') ? 't' : (after[0] || '');
        return;
      }
      const last = out.slice(-1);
      if (t === 'ー') { if (MACRON[last]) out = out.slice(0, -1) + MACRON[last]; return; }
      const ro = romaji(t);
      // Long vowels written with kana: おう/おお → ō, うう → ū, ああ → ā, ええ → ē.
      if (ro.length === 1 && MACRON[last] && (ro === last || (last === 'o' && ro === 'u')) && last !== 'i') {
        out = out.slice(0, -1) + MACRON[last];
        return;
      }
      if (last === 'n' && toks[i - 1] === 'ン' && /^[aiueoy]/.test(ro)) out += "'";
      out += ro;
    });
    return out;
  }

  return { tokenize, romaji, decoys, shuffle, fromKana };
})();
