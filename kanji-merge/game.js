/*
 * Kanji Merge — build N5/N4 kanji from their parts.
 *
 * Tap an empty square to place the next dealt part; drag a tile onto another
 * to fuse them when they form a kanji (人 + 木 = 休) or a word (休 + 日 = 休日).
 * Three identical parts placed side by side fuse on their own (口口口 = 品).
 * Orders ask for a kanji by meaning/reading; matching kanji fly to them.
 * Words cash out and free their square. Classic ends when the board is stuck;
 * Zen never ends (unlimited bin).
 *
 * Two clocks: S.t is game time (stops while the discovery card is open),
 * A is animation time (always runs).
 */
(() => {
  'use strict';

  const D = window.KanjiData;
  const T = (k, v) => I18N.t(k, v);

  // ---------- Tuning ----------
  const COLS = 6, ROWS = 7, QUEUE_LEN = 3;
  const CHAIN_WINDOW = 2.8;       // s between merges that keep a chain alive
  const HINT_AFTER = 14;          // s before an order reveals its recipe
  const ORDER_SLOTS = 3;
  const ORDERS_PER_CHAPTER = 4;   // orders to fill before the next chapter opens
  const START_TILES = 4;
  const BIN_START = 3, BIN_MAX = 5;
  const SMART_DEAL = 0.6;         // chance a deal is a part some order still needs
  const LISTEN_CHANCE = 0.35;     // chapter 3+: known kanji asked by reading only
  const PTS = { place: 1, part: 10, kanji: 25, word: 80, order: 100, speedMax: 100 };
  const CHEERS = ['いいね！', 'すごい！', 'うまい！', '最高！', '完璧！'];
  const JP = '"Hiragino Mincho ProN", "Yu Mincho", "Noto Serif JP", "Noto Serif CJK JP", serif';
  const UI = '"Avenir Next", "Segoe UI", system-ui, sans-serif';

  // ---------- Data index ----------
  const INFO = {};
  D.PARTS.forEach((p) => { INFO[p.g] = p; });
  D.KANJI.forEach((k) => { INFO[k.g] = k; });
  D.WORDS.forEach((w) => { INFO[w.g] = w; });

  const key = (a, b) => (a < b ? a + '|' + b : b + '|' + a);
  const RECIPES = {};   // 'a|b' -> output glyph
  const TRIPLES = {};   // part -> output glyph
  function addRecipe(a, b, g) {
    const k = key(a, b);
    if (RECIPES[k]) console.warn('Kanji Merge: duplicate recipe', k, RECIPES[k], g);
    RECIPES[k] = g;
  }
  D.KANJI.forEach((k) => {
    if (k.triple) TRIPLES[k.parts[0]] = k.g;
    else addRecipe(k.parts[0], k.parts[1], k.g);
  });
  D.WORDS.forEach((w) => addRecipe(w.parts[0], w.parts[1], w.g));
  const chOf = (g) => INFO[g].ch || Math.max(...INFO[g].parts.map(chOf));
  D.WORDS.forEach((w) => { w.ch = chOf(w.g); });

  const mean = (info) => info[I18N.lang] || info.en;
  const sayText = (info) => (info.kind === 'part' ? info.reading : info.kind === 'kanji' ? info.word.say : info.say);
  const recipeText = (info) => (info.triple ? info.parts[0] + ' ×3' : info.parts.join(' ＋ '));

  // ---------- Collection (persistent) ----------
  const FOUND_KEY = 'kanjimerge-found';
  let found = new Set();
  try { found = new Set(JSON.parse(localStorage.getItem(FOUND_KEY) || '[]')); } catch (e) { /* fresh */ }
  function addFound(g) {
    if (found.has(g)) return false;
    found.add(g);
    try { localStorage.setItem(FOUND_KEY, JSON.stringify([...found])); } catch (e) { /* storage unavailable */ }
    return true;
  }

  // ---------- DOM ----------
  const $ = (id) => document.getElementById(id);
  const canvas = $('game');
  const ctx = canvas.getContext('2d');
  let W = 0, H = 0, dpr = 1;
  const L = {};

  function layout() {
    dpr = Math.min(window.devicePixelRatio || 1, 2);
    W = window.innerWidth; H = window.innerHeight;
    canvas.width = Math.round(W * dpr); canvas.height = Math.round(H * dpr);
    canvas.style.width = W + 'px'; canvas.style.height = H + 'px';
    const top = 58;
    const c = Math.floor(Math.min((W - 20) / COLS, (H - top - 24) / (ROWS + 2.5), 86));
    L.c = c;
    L.bw = c * COLS; L.bh = c * ROWS;
    L.x = Math.round((W - L.bw) / 2);
    L.ordersY = top; L.ordersH = Math.round(c * 1.4);
    L.y = L.ordersY + L.ordersH + 8;
    L.barY = L.y + L.bh + 8; L.barH = Math.round(c * 1.1);
    const gap = 8;
    const cw = (L.bw - gap * 2) / ORDER_SLOTS;
    L.cards = [];
    for (let i = 0; i < ORDER_SLOTS; i++) L.cards.push({ x: L.x + i * (cw + gap), y: L.ordersY, w: cw, h: L.ordersH });
    L.bin = { x: L.x + L.bw - L.barH, y: L.barY, w: L.barH, h: L.barH };
    L.next = { x: L.x, y: L.barY, w: L.barH, h: L.barH };
  }
  window.addEventListener('resize', layout);
  layout();

  const cellXY = (i) => ({ x: L.x + (i % COLS) * L.c + L.c / 2, y: L.y + Math.floor(i / COLS) * L.c + L.c / 2 });
  const inRect = (x, y, r) => x >= r.x && x <= r.x + r.w && y >= r.y && y <= r.y + r.h;
  function hitCell(x, y) {
    if (x < L.x || y < L.y || x >= L.x + L.bw || y >= L.y + L.bh) return -1;
    return Math.floor((y - L.y) / L.c) * COLS + Math.floor((x - L.x) / L.c);
  }
  const hitCard = (x, y) => L.cards.findIndex((r) => inRect(x, y, r));

  // ---------- Audio (tiny synth, no assets) ----------
  let AC = null;
  let muted = false;
  try { muted = localStorage.getItem('kanjimerge-mute') === '1'; } catch (e) { /* default on */ }

  function ensureAudio() {
    if (!AC) {
      const Ctor = window.AudioContext || window.webkitAudioContext;
      if (Ctor) AC = new Ctor();
    }
    if (AC && AC.state === 'suspended') AC.resume();
  }

  function tone(freq, dur, type, vol, delay = 0, slideTo = 0) {
    if (!AC || muted) return;
    const t0 = AC.currentTime + delay;
    const osc = AC.createOscillator();
    const g = AC.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t0);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, t0 + dur);
    g.gain.setValueAtTime(0, t0);
    g.gain.linearRampToValueAtTime(vol, t0 + 0.01);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    osc.connect(g).connect(AC.destination);
    osc.start(t0);
    osc.stop(t0 + dur + 0.05);
  }

  // Pentatonic steps so any chain sounds musical.
  const PENTA = [0, 2, 4, 7, 9];
  const note = (n, base = 523.25) => base * Math.pow(2, (Math.floor(n / 5) * 12 + PENTA[((n % 5) + 5) % 5]) / 12);
  function bell(f, vol, delay = 0) {
    tone(f, 0.6, 'sine', vol, delay);
    tone(f * 2, 0.35, 'sine', vol * 0.35, delay);
    tone(f * 3.01, 0.18, 'triangle', vol * 0.12, delay);
  }
  const sfx = {
    place: () => { tone(260, 0.09, 'triangle', 0.16, 0, 140); tone(1200, 0.03, 'square', 0.02); },
    pick: () => tone(700, 0.05, 'sine', 0.06),
    bonk: () => { tone(140, 0.16, 'square', 0.05, 0, 90); tone(90, 0.2, 'sine', 0.12); },
    merge: (chain, kind) => {
      const n = Math.min(chain - 1, 9) + (kind === 'word' ? 2 : 0);
      bell(note(n), 0.16);
      if (chain >= 3) bell(note(n + 2), 0.08, 0.06);
      if (kind === 'word') [0, 2, 4, 5].forEach((s, i) => bell(note(n + s), 0.07, 0.08 + i * 0.07));
    },
    order: () => { bell(1318.5, 0.12); bell(1975.5, 0.1, 0.08); },
    cash: () => [0, 1, 2, 3, 4].forEach((s, i) => tone(note(s + 5), 0.12, 'triangle', 0.06, i * 0.04)),
    discover: () => [0, 1, 2, 3, 4, 5, 7].forEach((s, i) => bell(note(s), 0.07, i * 0.06)),
    unlock: () => [0, 2, 4].forEach((s) => bell(note(s, 392), 0.09, 0)),
    trash: () => tone(400, 0.18, 'sawtooth', 0.04, 0, 120),
    over: () => [4, 2, 0, -3].forEach((s, i) => tone(note(s, 392), 0.4, 'triangle', 0.08, i * 0.18)),
  };

  // ---------- Voice ----------
  let voiceWarned = false;
  function speak(info) {
    const ok = window.Voice && Voice.say({ say: sayText(info) });
    if (ok === false && !voiceWarned) { voiceWarned = true; toast(T('noVoice'), 3.5); }
  }

  // ---------- State ----------
  let phase = 'menu';
  let S = null;
  let A = 0; // animation clock
  let drag = null;
  const ghosts = [], particles = [], rings = [], floats = [];
  let uid = 1;

  function newState(mode) {
    return {
      mode, board: new Array(COLS * ROWS).fill(null), queue: [], orders: [],
      chapter: 1, chapterDone: 0, score: 0, chain: 0, chainT: -99, bestChain: 0,
      bin: BIN_START, newFound: 0, ordersDone: 0,
      weak: new Set(), review: new Set(), fails: {},
      t: 0, paused: false, timers: [], lastDeal: [], discQueue: [], shake: 0, overCheck: 0,
    };
  }
  const mkTile = (g, from) => ({ g, id: uid++, born: A, from: from ? { x: from.x, y: from.y, t0: A } : null });
  const later = (sec, fn) => S.timers.push({ t: sec, fn });
  const chainLive = () => S.t - S.chainT <= CHAIN_WINDOW;
  const MAX_MULT = 5;
  const mult = () => Math.min(MAX_MULT, 1 + 0.5 * (S.chain - 1));

  // ---------- Dealer ----------
  function inventory() {
    const inv = {};
    S.board.forEach((t) => { if (t) inv[t.g] = (inv[t.g] || 0) + 1; });
    S.queue.forEach((g) => { inv[g] = (inv[g] || 0) + 1; });
    return inv;
  }
  // Parts still missing to build g, given what is on the board/queue.
  function missing(g, inv, out) {
    if (inv[g] > 0) { inv[g]--; return; }
    const info = INFO[g];
    if (info.kind === 'part') { out.push(g); return; }
    if (info.triple) { for (let k = 0; k < 3; k++) missing(info.parts[0], inv, out); return; }
    info.parts.forEach((p) => missing(p, inv, out));
  }
  function weighted(items, wfn) {
    const ws = items.map(wfn);
    let r = Math.random() * ws.reduce((a, b) => a + b, 0);
    for (let i = 0; i < items.length; i++) { r -= ws[i]; if (r <= 0) return items[i]; }
    return items[items.length - 1];
  }
  function deal() {
    const inv = inventory();
    const need = [];
    S.orders.forEach((o) => { if (!o.done) missing(o.g, inv, need); });
    const parts = D.PARTS.filter((p) => p.ch <= S.chapter);
    let g;
    for (let tries = 0; tries < 4; tries++) {
      g = need.length && Math.random() < SMART_DEAL
        ? need[Math.floor(Math.random() * need.length)]
        : weighted(parts, (p) => (p.ch === S.chapter ? 2 : 1)).g;
      if (!(S.lastDeal.length === 2 && S.lastDeal.every((x) => x === g))) break;
    }
    S.lastDeal.push(g);
    if (S.lastDeal.length > 2) S.lastDeal.shift();
    return g;
  }

  // ---------- Orders ----------
  function newOrder() {
    const taken = new Set(S.orders.filter((o) => o && !o.done).map((o) => o.g));
    const pool = D.KANJI.filter((k) => k.ch <= S.chapter && !taken.has(k.g));
    const k = weighted(pool, (q) => (q.ch === S.chapter ? 3 : 1) + (S.weak.has(q.g) ? 3 : 0));
    const isNew = !found.has(k.g);
    const o = {
      g: k.g, t0: S.t, born: A, showRecipe: isNew, hinted: false,
      listen: !isNew && S.chapter >= 3 && Math.random() < LISTEN_CHANCE, done: false, doneA: 0,
    };
    if (o.listen) later(0.3, () => speak(k));
    return o;
  }

  function tapOrder(i) {
    const o = S.orders[i];
    if (!o || o.done) return;
    speak(INFO[o.g]);
    if (!o.showRecipe) { o.showRecipe = true; o.hinted = true; }
  }

  function deliver(idx, oi, fromXY) {
    const t = S.board[idx];
    const o = S.orders[oi];
    if (!t || !o || o.done || t.g !== o.g) return false;
    S.board[idx] = null;
    const card = L.cards[oi];
    const c = { x: card.x + card.w / 2, y: card.y + card.h / 2 };
    const from = fromXY || cellXY(idx);
    ghosts.push({ g: t.g, x0: from.x, y0: from.y, x1: c.x, y1: c.y, s0: 1, s1: 0.5, t0: A, dur: 0.35 });
    o.done = true; o.doneA = A;
    bumpChain();
    const speed = o.hinted ? 0 : Math.max(0, Math.round(PTS.speedMax - (S.t - o.t0) * 4));
    addScore(Math.round((PTS.order + speed) * mult()), c.x, c.y + card.h * 0.2);
    later(0.3, () => { sfx.order(); burst(c.x, c.y, '#ffe2a8', 22); ring(c.x, c.y, '#ffe2a8'); });
    S.ordersDone++;
    if (S.mode === 'classic') S.bin = Math.min(BIN_MAX, S.bin + 1);
    if (o.hinted) { S.weak.add(o.g); S.review.add(o.g); } else S.weak.delete(o.g);
    S.chapterDone++;
    if (S.chapterDone >= ORDERS_PER_CHAPTER && S.chapter < D.CHAPTERS.length) later(0.8, unlockChapter);
    later(0.9, () => { S.orders[oi] = newOrder(); checkAutoDeliver(); });
    return true;
  }

  function unlockChapter() {
    S.chapter++;
    S.chapterDone = 0;
    const ch = D.CHAPTERS[S.chapter - 1];
    const parts = D.PARTS.filter((p) => p.ch === S.chapter).map((p) => p.g).join(' ');
    banner(ch.key + ' ' + (ch[I18N.lang] || ch.en), T('chapterUnlocked', { n: S.chapter }) + ' · ' + T('newParts', { list: parts }), 2.4);
    sfx.unlock();
    if (S.mode === 'classic') S.bin = Math.min(BIN_MAX, S.bin + 1);
  }

  function checkAutoDeliver() {
    if (!S || phase !== 'play') return;
    for (let oi = 0; oi < S.orders.length; oi++) {
      const o = S.orders[oi];
      if (!o || o.done) continue;
      const idx = S.board.findIndex((t, i) => t && t.g === o.g && !(drag && drag.idx === i));
      if (idx >= 0) { deliver(idx, oi); later(0.25, checkAutoDeliver); return; }
    }
  }

  // ---------- Core moves ----------
  function bumpChain() {
    S.chain = chainLive() ? S.chain + 1 : 1;
    S.chainT = S.t;
    S.bestChain = Math.max(S.bestChain, S.chain);
    if (S.chain >= 3) banner(CHEERS[Math.min(CHEERS.length - 1, S.chain - 3)], T('chainSub', { n: S.chain }), 0.9);
  }

  function addScore(pts, x, y) {
    S.score += pts;
    if (x !== undefined && pts > 1) floats.push({ text: '+' + pts, x, y, t0: A, dur: 0.9, color: '#ffe2a8', size: 18, font: UI });
  }

  function place(idx) {
    if (!S || S.board[idx] || !S.queue.length) return false;
    const g = S.queue.shift();
    S.queue.push(deal());
    markQueue();
    S.board[idx] = mkTile(g);
    addScore(PTS.place);
    sfx.place();
    checkTriple(idx);
    return true;
  }

  function flood(idx, g) {
    const seen = new Set([idx]);
    const q = [idx];
    while (q.length) {
      const i = q.shift();
      const c = i % COLS, r = Math.floor(i / COLS);
      for (const [dc, dr] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        const nc = c + dc, nr = r + dr;
        if (nc < 0 || nr < 0 || nc >= COLS || nr >= ROWS) continue;
        const j = nr * COLS + nc;
        if (!seen.has(j) && S.board[j] && S.board[j].g === g) { seen.add(j); q.push(j); }
      }
    }
    return [...seen];
  }

  function checkTriple(idx) {
    const g = S.board[idx] && S.board[idx].g;
    const out = TRIPLES[g];
    if (!out) return false;
    const group = flood(idx, g);
    if (group.length < 3) return false;
    const to = cellXY(idx);
    group.filter((i) => i !== idx).slice(0, 2).forEach((i) => {
      const p = cellXY(i);
      ghosts.push({ g, x0: p.x, y0: p.y, x1: to.x, y1: to.y, s0: 1, s1: 0.4, t0: A, dur: 0.2 });
      S.board[i] = null;
    });
    S.board[idx] = null;
    create(out, idx, [g, g, g]);
    return true;
  }

  // Drag tile `from` onto tile `to`. Returns true when they fused.
  function tryMerge(from, to, dropXY) {
    const a = S.board[from], b = S.board[to];
    if (!a || !b || from === to) return false;
    const out = RECIPES[key(a.g, b.g)];
    const pFrom = cellXY(from), pTo = cellXY(to);
    if (!out) {
      S.board[from] = b; S.board[to] = a;
      a.from = { ...(dropXY || pFrom), t0: A };
      b.from = { ...pTo, t0: A };
      sfx.bonk();
      S.fails[a.g] = (S.fails[a.g] || 0) + 1;
      if (S.fails[a.g] >= 2) { S.fails[a.g] = 0; showPartners(a.g); }
      return false;
    }
    S.board[from] = null;
    const d = dropXY || pFrom;
    ghosts.push({ g: a.g, x0: d.x, y0: d.y, x1: pTo.x, y1: pTo.y, s0: 1.1, s1: 0.5, t0: A, dur: 0.14 });
    S.board[to] = null;
    create(out, to, [a.g, b.g]);
    return true;
  }

  function create(g, idx, src) {
    const info = INFO[g];
    const tile = mkTile(g);
    S.board[idx] = tile;
    const p = cellXY(idx);
    bumpChain();
    const base = info.kind === 'word' ? PTS.word : src.every((s) => INFO[s].kind === 'part') ? PTS.part : PTS.kanji;
    addScore(Math.round(base * mult()), p.x, p.y - L.c * 0.5);
    sfx.merge(S.chain, info.kind);
    const color = info.kind === 'word' ? '#ffe7a8' : info.kind === 'kanji' ? '#ff8a66' : '#e8b85a';
    burst(p.x, p.y, color, info.kind === 'word' ? 34 : 18);
    ring(p.x, p.y, color);
    floats.push({ text: mean(info), x: p.x, y: p.y + L.c * 0.55, t0: A, dur: 1.2, color: '#fff3d6', size: 14, font: UI });
    if (info.kind === 'kanji' && src.includes('人')) {
      floats.push({ text: '人 → 亻', x: p.x, y: p.y - L.c * 0.9, t0: A, dur: 1.3, color: '#ffb9a6', size: 18, font: JP });
    }
    speak(info);
    if (addFound(g)) { S.newFound++; later(0.45, () => queueDiscovery(g)); }
    if (info.kind === 'word') {
      S.shake = 9;
      later(0.9, () => cashWord(idx, tile));
    } else {
      later(0.5, checkAutoDeliver);
    }
  }

  function cashWord(idx, tile) {
    if (S.board[idx] !== tile) return;
    S.board[idx] = null;
    const p = cellXY(idx);
    ghosts.push({ g: tile.g, x0: p.x, y0: p.y, x1: W / 2 - 80, y1: 20, s0: 1, s1: 0.3, t0: A, dur: 0.45 });
    sfx.cash();
    floats.push({ text: T('wordCash', { n: Math.round(PTS.word * 0.5) }), x: p.x, y: p.y, t0: A, dur: 1, color: '#ffe7a8', size: 16, font: UI });
    addScore(Math.round(PTS.word * 0.5));
  }

  function moveTile(from, to, dropXY) {
    const t = S.board[from];
    S.board[from] = null;
    S.board[to] = t;
    t.from = { ...dropXY, t0: A };
    sfx.place();
  }

  function trash(idx, dropXY) {
    const t = S.board[idx];
    if (S.mode === 'classic' && S.bin <= 0) {
      t.from = { ...dropXY, t0: A };
      sfx.bonk();
      toast(T('binEmpty'), 1.5);
      return false;
    }
    S.board[idx] = null;
    if (S.mode === 'classic') S.bin--;
    ghosts.push({ g: t.g, x0: dropXY.x, y0: dropXY.y, x1: L.bin.x + L.bin.w / 2, y1: L.bin.y + L.bin.h / 2, s0: 1, s1: 0.1, t0: A, dur: 0.25 });
    sfx.trash();
    return true;
  }

  // What can this tile combine with (unlocked recipes only)?
  function showPartners(g) {
    const list = [];
    for (const k in RECIPES) {
      const [a, b] = k.split('|');
      if (a !== g && b !== g) continue;
      const out = INFO[RECIPES[k]];
      if (out.ch > S.chapter || (out.kind === 'word' && !found.has(out.g))) continue;
      list.push(g + ' ＋ ' + (a === g ? b : a));
    }
    if (TRIPLES[g]) list.push(g + ' ×3');
    if (list.length) toast(T('tryHint', { list: list.join(' · ') }), 3);
  }

  function boardStuck() {
    if (S.board.some((t) => !t)) return false;
    if (S.mode === 'zen' || S.bin > 0) return false;
    const gs = S.board.map((t) => t.g);
    if (S.orders.some((o) => o && !o.done && gs.includes(o.g))) return false;
    for (let i = 0; i < gs.length; i++) for (let j = i + 1; j < gs.length; j++) if (RECIPES[key(gs[i], gs[j])]) return false;
    return true;
  }

  // ---------- Effects ----------
  function burst(x, y, color, n) {
    for (let i = 0; i < n; i++) {
      const a = Math.random() * Math.PI * 2, sp = 60 + Math.random() * 200;
      particles.push({ x, y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp - 40, life: 0, max: 0.5 + Math.random() * 0.4, color, r: 1.5 + Math.random() * 3 });
    }
  }
  const ring = (x, y, color) => rings.push({ x, y, t0: A, dur: 0.45, r0: L.c * 0.3, r1: L.c * 1.1, color });

  let bannerTimer = 0, toastTimer = 0;
  function banner(text, sub, dur) {
    $('banner-text').textContent = text;
    $('banner-sub').textContent = sub || '';
    const b = $('banner');
    b.classList.add('hidden'); void b.offsetWidth; b.classList.remove('hidden');
    bannerTimer = dur;
  }
  function toast(text, dur) {
    $('toast').textContent = text;
    $('toast').classList.remove('hidden');
    toastTimer = dur;
  }

  // ---------- Tap info tip ----------
  let tipTimer = 0;
  function showTip(idx) {
    const info = INFO[S.board[idx].g];
    const p = cellXY(idx);
    let reading, extra = '';
    if (info.kind === 'part') { reading = info.reading; if (info.note) extra = info.note[I18N.lang === 'tr' ? 1 : 0]; }
    else if (info.kind === 'kanji') { reading = info.kun + ' · ' + info.on; extra = recipeText(info); }
    else { reading = info.say; extra = info.parts.join(' ＋ '); }
    const tip = $('tip');
    tip.innerHTML = '';
    const add = (cls, text) => { const d = document.createElement('div'); d.className = cls; d.textContent = text; tip.appendChild(d); };
    add('tip-g', info.g); add('tip-r', reading); add('', mean(info));
    if (extra) add('tip-m', extra);
    tip.style.left = Math.max(110, Math.min(W - 110, p.x)) + 'px';
    tip.style.top = (p.y - L.c * 0.45) + 'px';
    tip.classList.remove('hidden');
    tipTimer = 2.6;
    speak(info);
  }
  const hideTip = () => { $('tip').classList.add('hidden'); tipTimer = 0; };

  // ---------- Discovery card ----------
  function queueDiscovery(g) {
    S.discQueue.push(g);
    if ($('discover').classList.contains('hidden')) showNextDiscovery();
  }
  function showNextDiscovery() {
    const g = S.discQueue.shift();
    if (!g) { S.paused = false; return; }
    const info = INFO[g];
    S.paused = true;
    hideTip();
    $('disc-label').textContent = info.kind === 'word' ? T('newWord') : T('newKanji');
    const glyph = $('disc-glyph');
    glyph.textContent = g;
    glyph.classList.toggle('word', info.kind === 'word');
    glyph.style.animation = 'none'; void glyph.offsetWidth; glyph.style.animation = '';
    $('disc-recipe').textContent = info.kind === 'word' ? info.parts.join(' ＋ ') : recipeText(info);
    $('disc-meaning').textContent = mean(info);
    const rd = $('disc-readings');
    const ex = $('disc-word');
    if (info.kind === 'kanji') {
      rd.innerHTML = '';
      [['kunLabel', info.kun], ['onLabel', info.on]].forEach(([k, v]) => {
        const b = document.createElement('b'); b.textContent = T(k); rd.appendChild(b);
        rd.appendChild(document.createTextNode(v));
      });
      $('disc-story').textContent = info.story[I18N.lang] || info.story.en;
      ex.textContent = '🔊 ' + info.word.w + '（' + info.word.say + '）' + (info.word[I18N.lang] || info.word.en);
      ex.classList.remove('hidden');
      $('disc-tag').textContent = info.tag === 'story' ? '⚠ ' + T('storyTag') : '✓ ' + T('shapeTag');
    } else {
      rd.textContent = info.say;
      $('disc-story').textContent = '';
      ex.classList.add('hidden');
      $('disc-tag').textContent = '';
    }
    $('discover').classList.remove('hidden');
    sfx.discover();
    speak(info);
    ex.onclick = () => speak(info);
  }
  $('disc-ok').addEventListener('click', () => {
    $('discover').classList.add('hidden');
    showNextDiscovery();
  });

  // ---------- Input ----------
  function eventXY(e) { return { x: e.clientX, y: e.clientY }; }

  canvas.addEventListener('pointerdown', (e) => {
    ensureAudio();
    hideTip();
    if (phase !== 'play' || S.paused || drag) return;
    const { x, y } = eventXY(e);
    const oi = hitCard(x, y);
    if (oi >= 0) { tapOrder(oi); return; }
    const idx = hitCell(x, y);
    if (idx < 0) return;
    if (S.board[idx]) {
      drag = { idx, tile: S.board[idx], x, y, sx: x, sy: y, moved: false, pid: e.pointerId };
      try { canvas.setPointerCapture(e.pointerId); } catch (err) { /* ok */ }
    } else {
      place(idx);
    }
  });

  canvas.addEventListener('pointermove', (e) => {
    if (!drag || e.pointerId !== drag.pid) return;
    drag.x = e.clientX; drag.y = e.clientY;
    if (!drag.moved && Math.hypot(drag.x - drag.sx, drag.y - drag.sy) > 8) { drag.moved = true; sfx.pick(); }
  });

  function endDrag(e, cancel) {
    if (!drag || e.pointerId !== drag.pid) return;
    const d = drag;
    drag = null;
    if (cancel || phase !== 'play' || S.board[d.idx] !== d.tile) return;
    if (!d.moved) { showTip(d.idx); return; }
    const xy = { x: d.x, y: d.y };
    const to = hitCell(d.x, d.y);
    if (to >= 0 && to !== d.idx) {
      if (S.board[to]) tryMerge(d.idx, to, xy);
      else moveTile(d.idx, to, xy);
      return;
    }
    const oi = hitCard(d.x, d.y);
    if (oi >= 0) {
      if (!deliver(d.idx, oi, xy)) { d.tile.from = { ...xy, t0: A }; sfx.bonk(); }
      return;
    }
    if (inRect(d.x, d.y, L.bin)) { trash(d.idx, xy); return; }
    d.tile.from = { ...xy, t0: A };
  }
  canvas.addEventListener('pointerup', (e) => endDrag(e, false));
  canvas.addEventListener('pointercancel', (e) => endDrag(e, true));

  // Block Chrome/Safari edge swipe-back on touch (iOS), as in moon-merge.
  const EDGE = 32;
  canvas.addEventListener('touchstart', (e) => {
    const x = e.touches[0].clientX;
    if (x <= EDGE || x >= window.innerWidth - EDGE) e.preventDefault();
  }, { passive: false });
  canvas.addEventListener('touchmove', (e) => { e.preventDefault(); }, { passive: false });

  // ---------- Update ----------
  function update(dt) {
    A += dt;
    if (phase === 'play' && S && !S.paused) {
      S.t += dt;
      if (S.timers.length) {
        const due = [];
        S.timers.forEach((tm) => { tm.t -= dt; });
        S.timers = S.timers.filter((tm) => tm.t > 0 || (due.push(tm), false));
        due.forEach((tm) => tm.fn());
      }
      S.orders.forEach((o) => {
        if (o && !o.done && !o.showRecipe && S.t - o.t0 > HINT_AFTER) { o.showRecipe = true; o.hinted = true; }
      });
      S.overCheck -= dt;
      if (S.overCheck <= 0) {
        S.overCheck = 0.3;
        if (!drag && !S.timers.length && boardStuck()) endGame();
      }
    }
    if (S) S.shake = Math.max(0, S.shake - dt * 30);
    for (let i = particles.length - 1; i >= 0; i--) {
      const p = particles[i];
      p.life += dt; p.x += p.vx * dt; p.y += p.vy * dt; p.vy += 320 * dt; p.vx *= 0.98;
      if (p.life >= p.max) particles.splice(i, 1);
    }
    [ghosts, rings, floats].forEach((arr) => {
      for (let i = arr.length - 1; i >= 0; i--) if (A - arr[i].t0 >= arr[i].dur) arr.splice(i, 1);
    });
    if (bannerTimer > 0 && (bannerTimer -= dt) <= 0) $('banner').classList.add('hidden');
    if (toastTimer > 0 && (toastTimer -= dt) <= 0) $('toast').classList.add('hidden');
    if (tipTimer > 0 && (tipTimer -= dt) <= 0) hideTip();
    updateHud();
  }

  let hudCache = '';
  function updateHud() {
    if (phase !== 'play' || !S) return;
    const live = chainLive() && S.chain >= 2;
    const ch = D.CHAPTERS[S.chapter - 1];
    const dots = S.chapter < D.CHAPTERS.length
      ? '●'.repeat(Math.min(S.chapterDone, ORDERS_PER_CHAPTER)) + '○'.repeat(Math.max(0, ORDERS_PER_CHAPTER - S.chapterDone))
      : '★';
    const sig = S.score + '|' + (live ? S.chain : 0) + '|' + ch.key + dots;
    if (sig === hudCache) return;
    hudCache = sig;
    $('score').textContent = S.score;
    $('chain').textContent = live ? '×' + S.chain : '—';
    $('chain').classList.toggle('hot', live && S.chain >= 3);
    $('chapter').textContent = ch.key;
    $('chapter-dots').textContent = dots;
  }

  // ---------- Render ----------
  const easeOutBack = (t) => { const c1 = 1.70158, c3 = c1 + 1; return 1 + c3 * Math.pow(t - 1, 3) + c1 * Math.pow(t - 1, 2); };
  const easeInOut = (t) => (t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2);
  const lerp = (a, b, t) => a + (b - a) * t;

  function rrect(x, y, w, h, r) {
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.arcTo(x + w, y, x + w, y + h, r);
    ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r);
    ctx.arcTo(x, y, x + w, y, r);
    ctx.closePath();
  }

  function fitFont(text, maxW, size, family, weight = '') {
    ctx.font = `${weight} ${size}px ${family}`;
    const w = ctx.measureText(text).width;
    if (w > maxW) { size = Math.max(8, Math.floor(size * maxW / w)); ctx.font = `${weight} ${size}px ${family}`; }
    return size;
  }

  const STYLE = {
    part: { fill: '#efe3c8', edge: '#b99f78', ink: '#2a1f1a', sub: '#7a6048', line: 1.5 },
    kanji: { fill: '#fff6e2', edge: '#c8432c', ink: '#1f1612', sub: '#a0412e', line: 3 },
    word: { fill: '#ffe39a', edge: '#b8862a', ink: '#3a2408', sub: '#7a5410', line: 3 },
  };

  function drawTile(g, cx, cy, size, o = {}) {
    const info = INFO[g];
    const st = STYLE[info.kind];
    const s = size * (o.scale || 1);
    const w = s * 0.9, h = s * 0.9, r = s * 0.16;
    const x = cx - w / 2, y = cy - h / 2;
    ctx.save();
    ctx.globalAlpha = o.alpha === undefined ? 1 : o.alpha;
    if (o.glow) { ctx.shadowColor = o.glow; ctx.shadowBlur = 18; }
    ctx.fillStyle = 'rgba(0,0,0,0.35)';
    rrect(x, y + s * (o.lift ? 0.1 : 0.05), w, h, r); ctx.fill();
    ctx.shadowBlur = 0;
    rrect(x, y, w, h, r);
    if (info.kind === 'word') {
      const gr = ctx.createLinearGradient(x, y, x, y + h);
      gr.addColorStop(0, '#fff1c4'); gr.addColorStop(1, '#e8b85a');
      ctx.fillStyle = gr;
    } else ctx.fillStyle = st.fill;
    ctx.fill();
    ctx.lineWidth = st.line;
    ctx.strokeStyle = o.glow || st.edge;
    ctx.stroke();
    ctx.fillStyle = st.ink;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    const fs = info.kind === 'word' ? s * 0.34 : s * 0.5;
    fitFont(g, w * 0.9, fs, JP, '600');
    ctx.fillText(g, cx, cy - s * 0.07);
    if (s > 34) {
      ctx.fillStyle = st.sub;
      fitFont(mean(info), w * 0.92, Math.max(8, s * 0.13), UI, '600');
      ctx.fillText(mean(info), cx, cy + s * 0.3);
    }
    ctx.restore();
  }

  function drawBackground() {
    const gr = ctx.createLinearGradient(0, 0, 0, H);
    gr.addColorStop(0, '#221822'); gr.addColorStop(1, '#100c15');
    ctx.fillStyle = gr;
    ctx.fillRect(0, 0, W, H);
    if (S) {
      ctx.save();
      ctx.globalAlpha = 0.045;
      ctx.fillStyle = '#ffe2c0';
      ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.font = `${Math.round(L.bh * 0.8)}px ${JP}`;
      ctx.fillText(D.CHAPTERS[S.chapter - 1].key, W / 2, L.y + L.bh / 2);
      ctx.restore();
    }
  }

  function drawBoard() {
    ctx.fillStyle = 'rgba(255,236,210,0.05)';
    rrect(L.x - 6, L.y - 6, L.bw + 12, L.bh + 12, 14); ctx.fill();
    ctx.strokeStyle = 'rgba(232,184,90,0.25)'; ctx.lineWidth = 1; ctx.stroke();
    const c = L.c;
    for (let i = 0; i < COLS * ROWS; i++) {
      const x = L.x + (i % COLS) * c, y = L.y + Math.floor(i / COLS) * c;
      ctx.fillStyle = 'rgba(255,255,255,0.035)';
      rrect(x + 3, y + 3, c - 6, c - 6, c * 0.14); ctx.fill();
      // 田字格 practice-grid guides
      ctx.strokeStyle = 'rgba(255,190,160,0.08)';
      ctx.setLineDash([3, 4]);
      ctx.beginPath();
      ctx.moveTo(x + c / 2, y + 8); ctx.lineTo(x + c / 2, y + c - 8);
      ctx.moveTo(x + 8, y + c / 2); ctx.lineTo(x + c - 8, y + c / 2);
      ctx.stroke();
      ctx.setLineDash([]);
    }
  }

  function dropTargetGlow(i) {
    if (!drag || !drag.moved || i === drag.idx) return null;
    if (hitCell(drag.x, drag.y) !== i || !S.board[i]) return null;
    return RECIPES[key(drag.tile.g, S.board[i].g)] ? '#7dffa8' : null;
  }

  function drawTiles() {
    for (let i = 0; i < S.board.length; i++) {
      const t = S.board[i];
      if (!t) continue;
      const p = cellXY(i);
      if (drag && drag.moved && drag.idx === i) {
        ctx.strokeStyle = 'rgba(255,226,168,0.35)'; ctx.setLineDash([5, 5]); ctx.lineWidth = 2;
        rrect(p.x - L.c * 0.42, p.y - L.c * 0.42, L.c * 0.84, L.c * 0.84, L.c * 0.14); ctx.stroke();
        ctx.setLineDash([]);
        continue;
      }
      let x = p.x, y = p.y;
      if (t.from) {
        const k = Math.min(1, (A - t.from.t0) / 0.16);
        x = lerp(t.from.x, p.x, easeInOut(k)); y = lerp(t.from.y, p.y, easeInOut(k));
        if (k >= 1) t.from = null;
      }
      const age = A - t.born;
      const scale = age < 0.3 ? Math.max(0.05, easeOutBack(age / 0.3)) : 1;
      drawTile(t.g, x, y, L.c, { scale, glow: dropTargetGlow(i) });
    }
  }

  function drawOrders() {
    S.orders.forEach((o, i) => {
      if (!o) return;
      const r = L.cards[i];
      const age = A - o.born;
      const appear = Math.min(1, age / 0.3);
      ctx.save();
      ctx.translate(r.x + r.w / 2, r.y + r.h / 2);
      let sc = easeOutBack(appear);
      let alpha = 1;
      if (o.done) { const k = Math.min(1, (A - o.doneA) / 0.8); sc = 1 + k * 0.1; alpha = 1 - Math.max(0, k - 0.5) * 2; }
      ctx.scale(Math.max(0.01, sc), Math.max(0.01, sc));
      ctx.globalAlpha = alpha;
      const x = -r.w / 2, y = -r.h / 2;
      const matching = drag && drag.moved && drag.tile.g === o.g && !o.done;
      if (matching) { ctx.shadowColor = '#ffe2a8'; ctx.shadowBlur = 20; }
      ctx.fillStyle = '#f6ecd6';
      rrect(x, y, r.w, r.h, 12); ctx.fill();
      ctx.shadowBlur = 0;
      ctx.lineWidth = matching ? 3 : 1.5;
      ctx.strokeStyle = matching ? '#e8b85a' : '#c8a97a';
      ctx.stroke();
      const info = INFO[o.g];
      ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.fillStyle = '#9a7a66';
      ctx.font = `${Math.round(r.h * 0.13)}px ${UI}`;
      ctx.fillText('🔊', x + r.h * 0.13, y + r.h * 0.14);
      const hidden = o.listen && !o.showRecipe;
      ctx.fillStyle = '#2a1f1a';
      fitFont(hidden ? '?' : mean(info), r.w * 0.86, Math.round(r.h * 0.17), UI, '700');
      ctx.fillText(hidden ? '?' : mean(info), 0, y + r.h * 0.3);
      ctx.fillStyle = '#c8432c';
      fitFont(info.word.say, r.w * 0.86, Math.round(r.h * 0.2), JP, '600');
      ctx.fillText(info.word.say, 0, y + r.h * 0.54);
      if (o.showRecipe) {
        ctx.fillStyle = '#6b5040';
        fitFont(recipeText(info), r.w * 0.86, Math.round(r.h * 0.18), JP, '600');
        ctx.fillText(recipeText(info), 0, y + r.h * 0.8);
      } else if (!o.done) {
        const k = Math.min(1, (S.t - o.t0) / HINT_AFTER);
        ctx.fillStyle = 'rgba(200,67,44,0.25)';
        rrect(x + 10, y + r.h - 12, (r.w - 20), 4, 2); ctx.fill();
        ctx.fillStyle = '#c8432c';
        rrect(x + 10, y + r.h - 12, (r.w - 20) * (1 - k), 4, 2); ctx.fill();
      }
      if (o.done) {
        const k = Math.min(1, (A - o.doneA) / 0.25);
        ctx.save();
        ctx.rotate(-0.2);
        ctx.scale(lerp(2, 1, k), lerp(2, 1, k));
        ctx.strokeStyle = '#c8432c'; ctx.lineWidth = 3;
        ctx.beginPath(); ctx.arc(0, 0, r.h * 0.3, 0, Math.PI * 2); ctx.stroke();
        ctx.fillStyle = '#c8432c';
        ctx.font = `700 ${Math.round(r.h * 0.32)}px ${JP}`;
        ctx.fillText(o.g, 0, 2);
        ctx.restore();
      }
      ctx.restore();
    });
  }

  function drawBar() {
    const n = L.next;
    ctx.fillStyle = 'rgba(255,255,255,0.5)';
    ctx.font = `600 10px ${UI}`;
    ctx.textAlign = 'left'; ctx.textBaseline = 'alphabetic';
    if (S.queue[0]) {
      const age = A - (S.queueA || 0);
      drawTile(S.queue[0], n.x + n.w / 2, n.y + n.h / 2, n.w, { scale: age < 0.25 ? easeOutBack(age / 0.25) : 1 });
      ctx.fillStyle = 'rgba(255,255,255,0.5)';
      ctx.font = `600 10px ${UI}`;
      ctx.textAlign = 'left';
      ctx.fillText(T('next').toUpperCase(), n.x + n.w + 8, n.y + 12);
    }
    const small = n.w * 0.55;
    S.queue.slice(1).forEach((g, i) => {
      drawTile(g, n.x + n.w + 8 + small / 2 + i * (small + 4), n.y + n.h - small / 2 - 4, small, { alpha: 0.6 });
    });
    // Bin
    const b = L.bin;
    const over = drag && drag.moved && inRect(drag.x, drag.y, b);
    ctx.fillStyle = over ? 'rgba(200,67,44,0.45)' : 'rgba(255,255,255,0.06)';
    rrect(b.x + 4, b.y + 4, b.w - 8, b.h - 8, 12); ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,0.2)'; ctx.lineWidth = 1; ctx.stroke();
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.font = `${Math.round(b.h * 0.32)}px ${UI}`;
    ctx.fillStyle = '#fff';
    ctx.fillText('🗑', b.x + b.w / 2, b.y + b.h * 0.42);
    ctx.font = `700 ${Math.round(b.h * 0.18)}px ${UI}`;
    ctx.fillStyle = S.mode === 'zen' || S.bin > 0 ? '#ffe2a8' : '#ff8a66';
    ctx.fillText(S.mode === 'zen' ? '∞' : String(S.bin), b.x + b.w / 2, b.y + b.h * 0.76);
  }

  function drawFx() {
    ghosts.forEach((gh) => {
      const k = easeInOut(Math.min(1, (A - gh.t0) / gh.dur));
      drawTile(gh.g, lerp(gh.x0, gh.x1, k), lerp(gh.y0, gh.y1, k), L.c, { scale: lerp(gh.s0, gh.s1, k), alpha: 1 - k * 0.6 });
    });
    rings.forEach((r) => {
      const k = (A - r.t0) / r.dur;
      ctx.strokeStyle = r.color; ctx.globalAlpha = 1 - k; ctx.lineWidth = 3 * (1 - k) + 1;
      ctx.beginPath(); ctx.arc(r.x, r.y, lerp(r.r0, r.r1, k), 0, Math.PI * 2); ctx.stroke();
      ctx.globalAlpha = 1;
    });
    particles.forEach((p) => {
      ctx.globalAlpha = 1 - p.life / p.max;
      ctx.fillStyle = p.color;
      ctx.beginPath(); ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2); ctx.fill();
    });
    ctx.globalAlpha = 1;
    floats.forEach((f) => {
      const k = (A - f.t0) / f.dur;
      ctx.globalAlpha = 1 - Math.max(0, k - 0.6) / 0.4;
      ctx.fillStyle = f.color;
      ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.font = `700 ${f.size}px ${f.font}`;
      ctx.shadowColor = 'rgba(0,0,0,0.8)'; ctx.shadowBlur = 4;
      ctx.fillText(f.text, f.x, f.y - k * 30);
      ctx.shadowBlur = 0;
    });
    ctx.globalAlpha = 1;
  }

  function render() {
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    drawBackground();
    if (!S || phase === 'menu') return;
    if (S.shake > 0) ctx.translate((Math.random() - 0.5) * S.shake, (Math.random() - 0.5) * S.shake);
    drawOrders();
    drawBoard();
    drawTiles();
    drawBar();
    drawFx();
    if (drag && drag.moved) drawTile(drag.tile.g, drag.x, drag.y - 10, L.c, { scale: 1.12, lift: true });
  }

  let last = performance.now();
  function frame(now) {
    const dt = Math.min(0.05, (now - last) / 1000);
    last = now;
    update(dt);
    render();
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);

  // Track when the queue head changes so the next tile pops in.
  function markQueue() { if (S) S.queueA = A; }

  // ---------- Game flow ----------
  function startGame(mode) {
    S = newState(mode);
    ghosts.length = particles.length = rings.length = floats.length = 0;
    drag = null;
    for (let i = 0; i < ORDER_SLOTS; i++) S.orders.push(newOrder());
    for (let i = 0; i < QUEUE_LEN; i++) S.queue.push(deal());
    const cells = [...Array(COLS * ROWS).keys()].sort(() => Math.random() - 0.5);
    for (let i = 0; i < START_TILES; i++) S.board[cells[i]] = mkTile(deal());
    markQueue();
    phase = 'play';
    hudCache = '';
    ['menu', 'end', 'book', 'discover'].forEach((id) => $(id).classList.add('hidden'));
    $('hud').classList.remove('hidden');
  }

  function rankFor(score) {
    if (score >= 6000) return 'Master';
    if (score >= 3000) return 'Scholar';
    if (score >= 1200) return 'Apprentice';
    return 'Seedling';
  }

  let lastRank = -1;
  function endGame() {
    phase = 'end';
    drag = null;
    sfx.over();
    toast(T('boardFull'), 1.2);
    setTimeout(showEnd, 900);
  }

  function showEnd() {
    const r = rankFor(S.score);
    $('rank-title').textContent = T('rank' + r);
    $('rank-flavor').textContent = T('rank' + r + 'Flavor');
    $('stat-score').textContent = S.score;
    $('stat-found').textContent = S.newFound;
    $('stat-chain').textContent = S.bestChain;
    $('stat-orders').textContent = S.ordersDone;
    const rl = $('review-list');
    rl.innerHTML = '';
    S.review.forEach((g) => {
      const d = document.createElement('div');
      d.className = 'review-item';
      const sp = document.createElement('span'); sp.textContent = g;
      d.appendChild(sp);
      d.appendChild(document.createTextNode(INFO[g].word.say + ' · ' + mean(INFO[g])));
      rl.appendChild(d);
    });
    $('review').classList.toggle('hidden', !S.review.size);
    const classic = S.mode === 'classic';
    $('board').classList.toggle('hidden', !classic);
    lastRank = -1;
    if (classic) {
      const q = Leaderboard.qualifies('classic', S.score);
      $('hs-entry').classList.toggle('hidden', !q);
      $('hs-name').value = Leaderboard.lastName();
      renderLeaderboard();
    }
    $('hud').classList.add('hidden');
    $('end').classList.remove('hidden');
  }

  function renderLeaderboard() {
    const body = $('leaderboard-body');
    body.innerHTML = '';
    const top = Leaderboard.top('classic');
    if (!top.length) {
      const tr = document.createElement('tr');
      const td = document.createElement('td');
      td.colSpan = 3; td.className = 'board-empty'; td.textContent = T('emptyBoard');
      tr.appendChild(td); body.appendChild(tr);
      return;
    }
    top.forEach((e, i) => {
      const tr = document.createElement('tr');
      if (i + 1 === lastRank) tr.className = 'you';
      [String(i + 1), e.name, String(e.score)].forEach((v) => {
        const td = document.createElement('td'); td.textContent = v; tr.appendChild(td);
      });
      body.appendChild(tr);
    });
  }

  $('hs-save').addEventListener('click', () => {
    lastRank = Leaderboard.submit('classic', $('hs-name').value, S.score);
    $('hs-entry').classList.add('hidden');
    renderLeaderboard();
  });
  $('hs-name').addEventListener('keydown', (e) => { if (e.key === 'Enter') $('hs-save').click(); });

  // ---------- Kanji book ----------
  function openBook() {
    const grid = $('book-grid');
    grid.innerHTML = '';
    $('book-detail').classList.add('hidden');
    const all = D.KANJI.concat(D.WORDS);
    $('book-count').textContent = T('bookFound', { n: all.filter((k) => found.has(k.g)).length, total: all.length });
    const section = (title, items) => {
      const h = document.createElement('h3'); h.textContent = title; grid.appendChild(h);
      items.forEach((info) => {
        const has = found.has(info.g);
        const cell = document.createElement('div');
        cell.className = 'book-cell' + (info.kind === 'word' ? ' word' : '') + (has ? '' : ' locked');
        const g = document.createElement('div'); g.className = 'bg'; g.textContent = has ? info.g : '？';
        const m = document.createElement('div'); m.className = 'bm'; m.textContent = has ? mean(info) : T('notYet');
        cell.appendChild(g); cell.appendChild(m);
        if (has) cell.addEventListener('click', () => showBookDetail(info));
        grid.appendChild(cell);
      });
    };
    D.CHAPTERS.forEach((ch) => section(ch.key + ' ' + (ch[I18N.lang] || ch.en), D.KANJI.filter((k) => k.ch === ch.id)));
    section(T('wordsTitle'), D.WORDS);
    $('book').classList.remove('hidden');
  }

  function showBookDetail(info) {
    const d = $('book-detail');
    d.innerHTML = '';
    const add = (cls, text) => { const e = document.createElement('div'); if (cls) e.className = cls; e.textContent = text; d.appendChild(e); };
    add('dg', info.g);
    if (info.kind === 'kanji') {
      add('', recipeText(info) + '  ·  ' + mean(info));
      add('', T('kunLabel') + ' ' + info.kun + '   ' + T('onLabel') + ' ' + info.on + '   · N' + info.level);
      add('', info.story[I18N.lang] || info.story.en);
      add('', '🔊 ' + info.word.w + '（' + info.word.say + '）' + (info.word[I18N.lang] || info.word.en));
      if (info.tag === 'story') add('', '⚠ ' + T('storyTag'));
    } else {
      add('', info.parts.join(' ＋ ') + '  ·  ' + info.say + '  ·  ' + mean(info));
    }
    d.classList.remove('hidden');
    ensureAudio();
    speak(info);
  }

  // ---------- Buttons ----------
  $('classic-btn').addEventListener('click', () => { ensureAudio(); startGame('classic'); });
  $('zen-btn').addEventListener('click', () => { ensureAudio(); startGame('zen'); });
  $('book-btn').addEventListener('click', openBook);
  $('book-close').addEventListener('click', () => $('book').classList.add('hidden'));
  $('retry-btn').addEventListener('click', () => startGame(S.mode));
  $('menu-btn').addEventListener('click', () => {
    phase = 'menu';
    $('end').classList.add('hidden');
    $('menu').classList.remove('hidden');
  });
  const muteBtn = $('mute-btn');
  muteBtn.classList.toggle('muted', muted);
  muteBtn.addEventListener('click', () => {
    muted = !muted;
    muteBtn.classList.toggle('muted', muted);
    try { localStorage.setItem('kanjimerge-mute', muted ? '1' : '0'); } catch (e) { /* storage unavailable */ }
  });
  I18N.onChange(() => { hudCache = ''; });

  // Headless (Playwright) hook.
  window.__kanjiMerge = {
    get S() { return S; }, get phase() { return phase; },
    startGame, place, tryMerge, deliver, checkTriple, boardStuck, RECIPES, TRIPLES, INFO, key,
  };
})();
