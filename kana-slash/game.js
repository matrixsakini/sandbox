/*
 * Kanji Slash — a kanji (N5/N4) and katakana listening + slashing game.
 * Hear a word, then slice its kanji (or kana) orbs in order while look-alike
 * decoys fly. Unbroken combos light the lanterns along the bottom of the screen.
 */
(() => {
  'use strict';

  // ---------- Tuning ----------
  const SPRINT_SECONDS = 60;
  const SURVIVAL_HEARTS = 3;
  const LANTERNS = 12;          // combo needed to light every lantern
  const MEANING_DELAY = 3;      // s into a word without finishing it → meaning (and furigana) appear
  const HINT_DELAY = 5;         // s without progress → the next orb glows gold
  const REPLAY_DELAY = 6.5;     // s without progress → the word is said again
  const INTERLUDE = 1.7;        // s between words (timer paused)
  const MAX_ORBS = 8;
  const JP_FONT = '"Hiragino Sans", "Hiragino Kaku Gothic ProN", "Yu Gothic", "YuGothic", "Meiryo", "Noto Sans JP", "Noto Sans CJK JP", sans-serif';

  // Japanese cheers stay untranslated in every language.
  const CHEERS = { 10: 'いいね！', 20: 'すごい！', 30: 'かんぺき！', 45: 'てんさい！', 60: 'でんせつ！' };

  // ---------- DOM ----------
  const $ = (id) => document.getElementById(id);
  const canvas = $('game');
  const ctx = canvas.getContext('2d');
  const ui = {
    hud: $('hud'), score: $('score'), combo: $('combo'), timer: $('timer'),
    glowFill: $('glow-fill'), slots: $('slots'), meaning: $('word-meaning'),
    replayBtn: $('replay-btn'), voiceNote: $('voice-note'),
    banner: $('banner'), bannerText: $('banner-text'), bannerSub: $('banner-sub'),
    menu: $('menu'), end: $('end'),
    rankTitle: $('rank-title'), rankFlavor: $('rank-flavor'),
    statScore: $('stat-score'), statWords: $('stat-words'),
    statCombo: $('stat-combo'), statAccuracy: $('stat-accuracy'),
    learnedList: $('learned-list'), mixups: $('mixups'), mixupsList: $('mixups-list'),
    instructions: $('instructions'), levelSwitch: document.querySelector('.level-switch'),
    startBtn: $('start-btn'), retryBtn: $('retry-btn'), menuBtn: $('menu-btn'),
    muteBtn: $('mute-btn'),
    leaderboardBody: $('leaderboard-body'),
    hsEntry: $('hs-entry'), hsName: $('hs-name'), hsSave: $('hs-save'),
  };

  // ---------- Helpers ----------
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const lerp = (a, b, t) => a + (b - a) * t;
  const rand = (a, b) => a + Math.random() * (b - a);
  const pick = (arr) => arr[Math.floor(Math.random() * arr.length)];

  function hex(c) {
    return [parseInt(c.slice(1, 3), 16), parseInt(c.slice(3, 5), 16), parseInt(c.slice(5, 7), 16)];
  }
  function mix(c1, c2, t) {
    const a = hex(c1), b = hex(c2);
    return `rgb(${Math.round(lerp(a[0], b[0], t))},${Math.round(lerp(a[1], b[1], t))},${Math.round(lerp(a[2], b[2], t))})`;
  }

  // Distance from point p to segment a-b, plus the projection parameter t.
  function segHit(px, py, ax, ay, bx, by) {
    const dx = bx - ax, dy = by - ay;
    const len2 = dx * dx + dy * dy;
    const t = len2 === 0 ? 0 : clamp(((px - ax) * dx + (py - ay) * dy) / len2, 0, 1);
    return { d: Math.hypot(px - (ax + t * dx), py - (ay + t * dy)), t };
  }

  // What a token sounds like, in romaji (kanji: its reading in this word).
  function label(tok, i = -1) {
    if (script === 'kanji') {
      const part = i >= 0 ? S.layout.filter((p) => p.need)[i] : null;
      return part ? part.romaji : Kanji.meaning(tok, I18N.lang);
    }
    // In a word, ッ reads as the doubled consonant (painappuru → "p") and ー
    // as the lengthened vowel (erebētā → "ē"); out of context, as a word.
    if (tok === 'ッ') {
      const next = i >= 0 && S.tokens[i + 1];
      return next ? Kana.fromKana('ッ', next) || I18N.t('tokSokuon') : I18N.t('tokSokuon');
    }
    if (tok === 'ー') {
      const prev = i > 0 && S.tokens[i - 1];
      return prev ? Kana.fromKana(prev + 'ー').slice(-1) : I18N.t('tokLong');
    }
    return Kana.romaji(tok);
  }

  // What a token is, for a wrong cut: kanji show their meaning, kana their sound.
  function gist(tok) {
    return script === 'kanji' ? Kanji.meaning(tok, I18N.lang) : label(tok);
  }

  // ---------- Canvas / scenery ----------
  let W = 0, H = 0, DPR = 1;
  let stars = [];

  function resize() {
    DPR = Math.min(window.devicePixelRatio || 1, 2);
    W = window.innerWidth;
    H = window.innerHeight;
    canvas.width = Math.round(W * DPR);
    canvas.height = Math.round(H * DPR);
    canvas.style.width = W + 'px';
    canvas.style.height = H + 'px';
    ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
    stars = [];
    const n = Math.round((W * H) / 8000);
    for (let i = 0; i < n; i++) {
      stars.push({ x: Math.random(), y: Math.random() * 0.6, r: 0.5 + Math.random() * 1.4, tw: Math.random() * 6.28, sp: 0.8 + Math.random() * 2 });
    }
  }

  // ---------- Sound effects (tiny synth, no assets) ----------
  let AC = null;
  let muted = false;
  try { muted = localStorage.getItem('kanaslash-muted') === '1'; } catch (e) { /* storage unavailable */ }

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
    g.gain.linearRampToValueAtTime(vol, t0 + 0.008);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    osc.connect(g).connect(AC.destination);
    osc.start(t0);
    osc.stop(t0 + dur + 0.05);
  }

  function noise(dur, vol, delay = 0, hp = 1800) {
    if (!AC || muted) return;
    const t0 = AC.currentTime + delay;
    const len = Math.floor(AC.sampleRate * dur);
    const buf = AC.createBuffer(1, len, AC.sampleRate);
    const d = buf.getChannelData(0);
    for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / len);
    const src = AC.createBufferSource();
    src.buffer = buf;
    const f = AC.createBiquadFilter();
    f.type = 'highpass';
    f.frequency.value = hp;
    const g = AC.createGain();
    g.gain.value = vol;
    src.connect(f).connect(g).connect(AC.destination);
    src.start(t0);
  }

  // Japanese-flavoured pentatonic (in-sen-ish): each correct cut climbs it.
  const SCALE = [0, 2, 5, 7, 9, 12, 14, 17, 19, 21, 24, 26, 29];

  function sfxSlice(step) {
    noise(0.09, 0.12, 0, 2600); // the swish of the blade
    const f = 440 * Math.pow(2, SCALE[Math.min(step, SCALE.length - 1)] / 12);
    tone(f, 0.45, 'triangle', 0.2, 0.01);          // koto-ish pluck
    tone(f * 2, 0.25, 'sine', 0.07, 0.015);
    tone(f * 3.01, 0.12, 'sine', 0.03, 0.02);
  }

  function sfxWrong() {
    noise(0.12, 0.1, 0, 600);
    tone(180, 0.28, 'sawtooth', 0.09, 0, 90);
    tone(92, 0.4, 'sine', 0.2, 0.02);
  }

  function sfxWord(perfect) {
    const root = 523;
    [0, 5, 7, 12, 17].forEach((s, i) => tone(root * Math.pow(2, s / 12), 0.5, 'triangle', 0.12, i * 0.06));
    if (perfect) {
      tone(root * 4, 1.2, 'sine', 0.06, 0.32);
      tone(root * 6, 1.0, 'sine', 0.04, 0.36);
    }
  }

  function sfxGong() {
    tone(110, 1.8, 'sine', 0.22);
    tone(165, 1.4, 'sine', 0.1, 0.01);
    tone(220.5, 1.0, 'triangle', 0.06, 0.02);
  }

  function sfxHeartLost() {
    tone(330, 0.2, 'square', 0.06);
    tone(220, 0.35, 'square', 0.06, 0.12);
  }

  function sfxDeath() {
    tone(196, 0.6, 'triangle', 0.18);
    tone(147, 0.8, 'triangle', 0.16, 0.2);
    tone(98, 1.4, 'sine', 0.2, 0.45);
  }

  function updateMuteBtn() {
    ui.muteBtn.classList.toggle('muted', muted);
    ui.muteBtn.textContent = muted ? '♪̸' : '♪';
  }
  ui.muteBtn.addEventListener('click', () => {
    muted = !muted;
    try { localStorage.setItem('kanaslash-muted', muted ? '1' : '0'); } catch (e) { /* storage unavailable */ }
    updateMuteBtn();
    if (!muted) ensureAudio();
  });
  updateMuteBtn();

  // ---------- Mode (Sprint: 60s / Survival: 3 hearts) ----------
  const MODE_KEY = 'kanaslash-mode';
  let gameMode = 'sprint';
  try {
    const saved = localStorage.getItem(MODE_KEY);
    if (saved === 'sprint' || saved === 'survival') gameMode = saved;
  } catch (e) { /* storage unavailable */ }

  function setGameMode(next) {
    gameMode = next;
    try { localStorage.setItem(MODE_KEY, next); } catch (e) { /* storage unavailable */ }
    document.querySelectorAll('[data-mode]').forEach((btn) => {
      btn.classList.toggle('active', btn.getAttribute('data-mode') === gameMode);
    });
  }
  document.querySelectorAll('[data-mode]').forEach((btn) => {
    btn.addEventListener('click', () => setGameMode(btn.getAttribute('data-mode')));
  });
  setGameMode(gameMode);

  // ---------- Script (kanji / kana) and JLPT levels ----------
  const SCRIPT_KEY = 'kanaslash-script';
  const LEVELS_KEY = 'kanaslash-levels';
  let script = 'kanji';
  let levels = [5, 4];
  try {
    const sv = localStorage.getItem(SCRIPT_KEY);
    if (sv === 'kanji' || sv === 'kana') script = sv;
    const lv = (localStorage.getItem(LEVELS_KEY) || '').split(',').map(Number).filter((n) => n === 4 || n === 5);
    if (lv.length) levels = lv;
  } catch (e) { /* storage unavailable */ }

  function renderInstructions() {
    ui.instructions.innerHTML = I18N.tm('instructions', script);
  }

  function setScript(next) {
    script = next;
    try { localStorage.setItem(SCRIPT_KEY, next); } catch (e) { /* storage unavailable */ }
    document.querySelectorAll('[data-script]').forEach((btn) => {
      btn.classList.toggle('active', btn.getAttribute('data-script') === script);
    });
    ui.levelSwitch.classList.toggle('hidden', script !== 'kanji');
    renderInstructions();
  }
  document.querySelectorAll('[data-script]').forEach((btn) => {
    btn.addEventListener('click', () => setScript(btn.getAttribute('data-script')));
  });

  const levelBoxes = [...document.querySelectorAll('[data-level]')];
  function syncLevels() {
    levelBoxes.forEach((b) => { b.checked = levels.includes(Number(b.getAttribute('data-level'))); });
  }
  levelBoxes.forEach((b) => {
    b.addEventListener('change', () => {
      const next = levelBoxes.filter((x) => x.checked).map((x) => Number(x.getAttribute('data-level')));
      if (!next.length) { b.checked = true; return; } // at least one level stays on
      levels = next;
      try { localStorage.setItem(LEVELS_KEY, levels.join(',')); } catch (e) { /* storage unavailable */ }
    });
  });
  syncLevels();
  setScript(script);
  I18N.onChange(renderInstructions);

  // ---------- Words (shuffle bag per difficulty tier) ----------
  // Every word becomes { id, script, text, parts: [{ ch, need, reading, romaji }],
  // say (kana for the voice), reading (kana, kanji words only), romaji, en, tr,
  // level }. `need` parts are orbs; the others are kana already filled in.
  const KANA_WORDS = window.KanaWords.map((w) => ({
    id: w.id, script: 'kana', text: w.kana, say: w.kana, reading: '', romaji: w.romaji, en: w.en, tr: w.tr, level: 0,
    parts: Kana.tokenize(w.kana).map((t) => ({ ch: t, need: true, reading: t, romaji: null })), // label() at render (ッ/ー are translated)
  }));

  // Kanji words get their romaji piece by piece — each kanji's reading, then
  // each run of kana — so a long vowel never spans a boundary (思う is "omou",
  // not "omō"), while ッ at the end of a reading still doubles what follows.
  function kanjiWord(w) {
    const parts = Kanji.parse(w.w).map((p) => ({ ch: p.ch, need: p.kanji, reading: p.reading }));
    const segs = [];
    for (const p of parts) {
      const last = segs[segs.length - 1];
      if (!p.need && last && !last.need) last.text += p.ch;
      else segs.push({ need: p.need, text: p.reading, parts: [] });
      segs[segs.length - 1].parts.push(p);
    }
    let romaji = '';
    segs.forEach((g, i) => {
      g.romaji = Kana.fromKana(g.text, segs[i + 1] ? segs[i + 1].text : '');
      romaji += g.romaji;
      if (g.need) g.parts[0].romaji = g.romaji;
      else g.parts.forEach((p) => { p.romaji = Kana.fromKana(p.ch); });
    });
    const reading = parts.map((p) => p.reading).join('');
    return {
      id: 'k-' + w.id, script: 'kanji', text: parts.map((p) => p.ch).join(''), say: reading, reading, romaji,
      en: w.en, tr: w.tr, level: Math.min(...parts.filter((p) => p.need).map((p) => Kanji.level(p.ch))), parts,
    };
  }
  const KANJI_WORDS = window.KanjiWords.map(kanjiWord);

  // Shown under the slots: romaji always; reading/meaning as they are revealed.
  function wordLine(word, withMeaning) {
    const bits = [];
    if (withMeaning && word.reading) bits.push(word.reading);
    bits.push(word.romaji);
    if (withMeaning) bits.push(word[I18N.lang] || word.en);
    return bits.join(' · ');
  }

  let TIERS = [[], [], [], []];
  let bags = [[], [], [], []];
  let lastWordId = null;

  // Kana tiers: ≤2, 3, 4, 5+ orbs. Kanji tiers: 1 kanji, 2 kanji, 2+ kanji, then
  // everything mixed (later difficulty comes from decoys and speed). Only words
  // of the chosen levels are dealt.
  function buildTiers() {
    TIERS = [[], [], [], []];
    if (script === 'kanji') {
      for (const w of KANJI_WORDS) {
        if (!levels.includes(w.level)) continue;
        const n = w.parts.filter((p) => p.need).length;
        TIERS[n === 1 ? 0 : n === 2 ? 1 : 2].push(w);
        TIERS[3].push(w);
      }
      TIERS[2] = TIERS[2].concat(TIERS[1]);
    } else {
      for (const w of KANA_WORDS) {
        const n = w.parts.length;
        TIERS[n <= 2 ? 0 : n === 3 ? 1 : n === 4 ? 2 : 3].push(w);
      }
    }
    bags = [[], [], [], []];
  }

  function drawWord(want) {
    // Nearest tier that has words (a level filter can empty one).
    const tier = [0, 1, 2, 3].filter((t) => TIERS[t].length)
      .sort((x, y) => Math.abs(x - want) - Math.abs(y - want) || y - x)[0];
    if (!bags[tier].length) bags[tier] = Kana.shuffle(TIERS[tier].slice());
    let w = bags[tier].pop();
    if (w.id === lastWordId && bags[tier].length) { bags[tier].unshift(w); w = bags[tier].pop(); }
    lastWordId = w.id;
    return w;
  }

  function tierFor(done) {
    if (done < 3) return 0;
    if (done < 6) return 1;
    if (done < 10) return 2;
    return Math.random() < 0.55 ? 2 : 3;
  }

  // ---------- State ----------
  const S = {
    mode: 'menu',       // menu | playing | interlude | ending | dying | end
    time: SPRINT_SECONDS,
    hearts: SURVIVAL_HEARTS,
    score: 0, combo: 0, maxCombo: 0,
    hits: 0, mistakes: 0, wordsDone: 0,
    word: null, layout: [], tokens: [], idx: 0, wordMistakes: 0, hinted: false, showMeaning: false, wordTime: 0,
    sinceProgress: 0, sinceVoice: 0,
    orbs: [], queue: [], halves: [], parts: [], texts: [], petals: [], trail: [],
    spawnT: 0, interT: 0, endT: 0,
    glow: 0, shownGlow: 0, flash: 0, redFlash: 0, shake: 0,
    learned: [], mixups: new Map(),
  };

  // ---------- Banner ----------
  function showBanner(text, sub) {
    ui.bannerText.textContent = text;
    ui.bannerSub.textContent = sub || '';
    ui.banner.classList.remove('hidden', 'show');
    void ui.banner.offsetWidth; // restart the CSS animation
    ui.banner.classList.add('show');
  }

  // ---------- Word panel ----------
  // Romaji are always on screen: inside each empty slot (the sound to find)
  // and under each filled one. Kanji slots also get furigana above once the
  // meaning is revealed, and keep it after they are cut.
  function renderSlots(shakeIdx = -1) {
    ui.slots.innerHTML = '';
    const span = (el, cls, text) => {
      const x = document.createElement('span');
      x.className = cls;
      x.textContent = text;
      el.appendChild(x);
    };
    let i = -1;
    for (const part of S.layout) {
      const el = document.createElement('div');
      el.className = 'slot';
      if (!part.need) {
        // Okurigana / particles: already written, nothing to cut.
        el.classList.add('kana-fixed');
        el.textContent = part.ch;
        span(el, 'ro', part.romaji);
        ui.slots.appendChild(el);
        continue;
      }
      i++;
      const tok = part.ch;
      const kanji = script === 'kanji';
      if (kanji) el.classList.add('kanji-slot');
      if (i < S.idx) {
        el.classList.add('filled');
        if (i !== S.idx - 1) el.style.animation = 'none';
        el.textContent = tok;
        span(el, 'ro', label(tok, i));
        if (kanji) span(el, 'furi', part.reading);
      } else {
        if (i === S.idx && S.mode === 'playing') {
          el.classList.add('current');
          if (i === shakeIdx) el.classList.add('shake');
        }
        span(el, 'ro-hint', label(tok, i));
        if (kanji && S.showMeaning) span(el, 'furi', part.reading);
      }
      ui.slots.appendChild(el);
    }
  }

  function sayWord() {
    const ok = Voice.say(S.word);
    ui.replayBtn.classList.remove('ping');
    void ui.replayBtn.offsetWidth;
    ui.replayBtn.classList.add('ping');
    ui.voiceNote.textContent = I18N.tm('noVoice', script);
    ui.voiceNote.classList.toggle('hidden', ok);
    S.sinceVoice = 0;
  }

  ui.replayBtn.addEventListener('click', (e) => {
    e.stopPropagation();
    ensureAudio();
    if (S.word && (S.mode === 'playing' || S.mode === 'interlude')) sayWord();
  });
  ui.replayBtn.addEventListener('pointerdown', (e) => e.stopPropagation());

  window.addEventListener('keydown', (e) => {
    if ((e.code === 'Space' || e.key === ' ') && S.mode === 'playing' && document.activeElement !== ui.hsName) {
      e.preventDefault();
      sayWord();
    }
  });

  // Learner aid a few seconds in (or after a wrong cut): the meaning, and for
  // kanji the furigana, so the sound can be tied to a word.
  function revealMeaning() {
    if (S.showMeaning || !S.word) return;
    S.showMeaning = true;
    ui.meaning.textContent = wordLine(S.word, true);
    renderSlots();
  }

  function beginWord() {
    S.word = drawWord(tierFor(S.wordsDone));
    S.layout = S.word.parts;
    S.tokens = S.layout.filter((p) => p.need).map((p) => p.ch);
    S.idx = 0;
    S.wordMistakes = 0;
    S.hinted = false;
    S.sinceProgress = 0;
    S.showMeaning = false;
    S.wordTime = 0;
    S.mode = 'playing';
    S.spawnT = 0.75;
    ui.meaning.textContent = wordLine(S.word, false);
    ui.meaning.classList.add('show', 'romaji-hint');
    renderSlots();
    sayWord();
  }

  // ---------- Spawning ----------
  function difficulty() {
    const d = S.wordsDone;
    // Kanji words have few orbs, and dodging look-alikes is the lesson: one more decoy.
    const extra = script === 'kanji' ? 1 : 0;
    if (gameMode === 'sprint') {
      // Gentler pacing: floatier orbs, calmer waves, fewer decoys.
      return {
        decoys: Math.min(1 + extra + Math.floor(d / 4), 3 + extra),
        interval: lerp(1.9, 1.15, clamp(d / 18, 0, 1)),
        gravity: 0.6,
      };
    }
    return {
      decoys: Math.min(1 + extra + Math.floor(d / 3), 4 + extra),
      interval: lerp(1.6, 0.9, clamp(d / 16, 0, 1)),
      gravity: 0.85 + Math.min(d, 24) * 0.012,
    };
  }

  function liveCount(tok) {
    // Orbs carrying `tok` that the player can still reasonably reach.
    return S.orbs.filter((o) => o.tok === tok && !(o.vy > 0 && o.y > H * 0.8)).length
      + S.queue.filter((q) => q.tok === tok).length;
  }

  function spawnWave() {
    const diff = difficulty();
    const next = S.tokens[S.idx];
    const batch = [];
    if (liveCount(next) === 0) batch.push(next);
    // Upcoming kana too, to test order — cutting one early is a mistake.
    const remaining = S.tokens.length - S.idx - 1;
    if (remaining > 0 && Math.random() < 0.6) {
      const later = S.tokens[S.idx + 1 + Math.floor(Math.random() * Math.min(2, remaining))];
      if (liveCount(later) === 0) batch.push(later);
    }
    const nDecoy = Math.max(0, Math.round(diff.decoys * rand(0.6, 1.15)));
    // Decoys are never part of this word, nor already in the sky.
    const exclude = new Set([...S.tokens, ...S.orbs.map((o) => o.tok), ...S.queue.map((q) => q.tok)]);
    batch.push(...(script === 'kanji'
      ? Kanji.decoys(next, exclude, Math.max(1, nDecoy), levels)
      : Kana.decoys(next, exclude, nDecoy)));

    const room = Math.max(0, MAX_ORBS - S.orbs.length - S.queue.length);
    let wave = batch.slice(0, Math.max(room, batch[0] === next ? 1 : 0));
    // Keep the needed kana even when the sky is full.
    if (!wave.includes(next) && batch.includes(next)) wave = [next];
    Kana.shuffle(wave);
    const slots = Kana.shuffle(wave.map((_, i) => (i + 0.5) / wave.length));
    wave.forEach((tok, i) => S.queue.push({ tok, at: i * rand(0.1, 0.2), slot: slots[i] }));
    S.spawnT = diff.interval * rand(0.85, 1.15);
  }

  function launchOrb(tok, slot) {
    const r = clamp(Math.min(W, H) * 0.065, 30, 46);
    const x = lerp(W * 0.12, W * 0.88, clamp(slot + rand(-0.08, 0.08), 0, 1));
    const g = H * 0.78 * difficulty().gravity;
    const peak = H * rand(0.48, 0.78);
    const vy = -Math.sqrt(2 * g * peak);
    const toCenter = (W / 2 - x) / (W / 2);
    const vx = toCenter * rand(0, W * 0.08) + rand(-W * 0.04, W * 0.04);
    S.orbs.push({
      tok, x, y: H + r + 8, vx, vy, r, g,
      hue: pick([0, 1, 2]), wob: rand(0, 6.28),
      hint: S.hinted && tok === S.tokens[S.idx],
      born: performance.now(),
    });
  }

  // ---------- Slicing ----------
  let lastCorrectAt = 0;

  function sliceSegment(ax, ay, bx, by) {
    if (Math.hypot(bx - ax, by - ay) < 4) return; // resting finger doesn't slice
    const hits = [];
    for (const o of S.orbs) {
      const h = segHit(o.x, o.y, ax, ay, bx, by);
      if (h.d <= o.r) hits.push({ o, t: h.t });
    }
    if (!hits.length) return;
    hits.sort((a, b) => a.t - b.t); // judge in the order the blade met them
    const angle = Math.atan2(by - ay, bx - ax);
    for (const { o } of hits) {
      const i = S.orbs.indexOf(o);
      if (i === -1) continue;
      S.orbs.splice(i, 1);
      if (S.mode !== 'playing') { splitOrb(o, angle, false); continue; }
      if (o.tok === S.tokens[S.idx]) correctCut(o, angle);
      else wrongCut(o, angle);
    }
  }

  function comboMult() {
    return 1 + Math.min(Math.floor(S.combo / 5), 6) * 0.5;
  }

  function correctCut(o, angle) {
    const at = S.idx;
    S.idx++;
    S.hits++;
    S.combo++;
    S.maxCombo = Math.max(S.maxCombo, S.combo);
    S.sinceProgress = 0;
    S.hinted = false;
    S.orbs.forEach((x) => { x.hint = false; });

    let pts = Math.round((o.hint ? 5 : 10) * comboMult());
    const now = performance.now();
    if (now - lastCorrectAt < 220) {
      // Two right kana in one stroke: the blade read the word.
      pts += 25;
      addText(o.x, o.y - o.r - 30, I18N.t('chain').replace('{n}', 25), '#ffc65c', 17);
    }
    lastCorrectAt = now;
    S.score += pts;
    S.glow = clamp(S.combo / LANTERNS, 0, 1);

    addText(o.x, o.y - 8, o.tok, '#fff4d6', 34, true);
    addText(o.x, o.y + 26, label(o.tok, at) + '  +' + pts, '#ffc65c', 16);
    splitOrb(o, angle, true);
    burst(o.x, o.y, 16 + Math.min(S.combo, 16), HOT_COLORS);
    S.parts.push({ type: 'ring', x: o.x, y: o.y, r: o.r * 0.7, vr: 380, life: 0.35, t: 0, color: '#ffe2b0' });
    S.flash = Math.min(1, S.flash + 0.25);
    sfxSlice(S.idx - 1 + Math.min(Math.floor(S.combo / 4), 6));
    if (S.combo <= LANTERNS) lanternPop(S.combo - 1);

    const cheer = CHEERS[S.combo];
    if (cheer) { showBanner(cheer, I18N.t('comboSub').replace('{n}', S.combo)); sfxGong(); }

    if (S.idx >= S.tokens.length) completeWord();
    else renderSlots();
  }

  function wrongCut(o, angle) {
    S.mistakes++;
    S.wordMistakes++;
    const lostCombo = S.combo;
    S.combo = 0;
    S.glow = 0;
    S.redFlash = 1;
    S.shake = 0.35;
    // After a mistake, show the learner which orb was right.
    S.hinted = true;
    S.orbs.forEach((x) => { if (x.tok === S.tokens[S.idx]) x.hint = true; });

    revealMeaning();
    const need = S.tokens[S.idx];
    const early = S.tokens.indexOf(o.tok, S.idx) > S.idx;
    addText(o.x, o.y - 8, o.tok + ' ✕', '#ff6b6b', 30, true);
    addText(o.x, o.y + 24, early ? I18N.t('wrongOrder') : gist(o.tok), '#ffb0a0', 15);
    if (!early) {
      // Remember the mix-up (needed vs cut) for the end-screen review.
      const key = need + '|' + o.tok;
      S.mixups.set(key, (S.mixups.get(key) || 0) + 1);
    }
    splitOrb(o, angle, false);
    burst(o.x, o.y, 10, ['#ff6b6b', '#7a2a3a', '#3a1424']);
    sfxWrong();
    renderSlots(S.idx);
    if (lostCombo >= 8) showBanner(I18N.t('comboLost'), '×' + lostCombo);

    if (gameMode === 'survival') {
      S.hearts--;
      sfxHeartLost();
      if (S.hearts <= 0) {
        S.mode = 'dying';
        S.endT = 1.6;
        sfxDeath();
      }
    }
  }

  function completeWord() {
    S.wordsDone++;
    const perfect = S.wordMistakes === 0;
    let bonus = 30 * S.tokens.length;
    if (perfect) bonus += 50 + 10 * S.tokens.length;
    S.score += bonus;
    S.learned.push({ word: S.word, perfect });

    S.mode = 'interlude';
    S.interT = script === 'kanji' ? INTERLUDE + 0.5 : INTERLUDE; // a moment to read the meaning
    renderSlots();
    ui.meaning.textContent = wordLine(S.word, true);
    ui.meaning.classList.remove('romaji-hint');
    ui.meaning.classList.add('show');
    showBanner(S.word.text, perfect ? I18N.t('perfect').replace('{n}', bonus) : '+' + bonus);
    sfxWord(perfect);
    setTimeout(() => { if (S.mode === 'interlude') Voice.say(S.word); }, 380);

    // Everything left in the sky dissolves into petals.
    for (const o of S.orbs) {
      burst(o.x, o.y, 8, PETAL_COLORS);
      S.parts.push({ type: 'ring', x: o.x, y: o.y, r: o.r * 0.5, vr: 160, life: 0.4, t: 0, color: '#ffd1dc' });
    }
    S.orbs = [];
    S.queue = [];
    for (let i = 0; i < 40; i++) addPetal(rand(0, W), rand(-H * 0.2, H * 0.4), true);
    S.flash = 1;
  }

  // ---------- Particles / halves / texts ----------
  const HOT_COLORS = ['#fff4d6', '#ffc65c', '#ff8a5c', '#ffd1dc', '#ffe9a8'];
  const PETAL_COLORS = ['#ffd1dc', '#ffb7c9', '#fff0f4', '#ffc4d6'];
  const ORB_HUES = [
    { core: '#5fd4ff', edge: '#1b3f8a', glow: '#7fe0ff' },  // moon-blue
    { core: '#b28bff', edge: '#3d1d7a', glow: '#c9a8ff' },  // wisteria
    { core: '#5fffc8', edge: '#14604f', glow: '#8fffd8' },  // jade
  ];
  const HINT_HUE = { core: '#ffd27a', edge: '#8a4a10', glow: '#ffd27a' };

  function splitOrb(o, angle, good) {
    const nx = Math.cos(angle + Math.PI / 2), ny = Math.sin(angle + Math.PI / 2);
    for (const side of [1, -1]) {
      const sp = rand(110, 190);
      S.halves.push({
        tok: o.tok, r: o.r, hue: o.hint ? HINT_HUE : ORB_HUES[o.hue], good,
        x: o.x, y: o.y, angle, side,
        vx: o.vx * 0.4 + nx * sp * side, vy: Math.min(o.vy * 0.3, 0) + ny * sp * side - 60,
        rot: 0, vr: rand(1.5, 4) * side, life: 0.9, t: 0,
      });
    }
  }

  function burst(x, y, n, colors) {
    for (let i = 0; i < n; i++) {
      const a = rand(0, Math.PI * 2);
      const sp = rand(60, 440);
      S.parts.push({
        type: Math.random() < 0.3 ? 'star' : 'spark',
        x, y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp - 60,
        r: rand(1.5, 4.2), color: pick(colors),
        rot: rand(0, Math.PI), vr: rand(-6, 6), life: rand(0.4, 0.9), t: 0,
      });
    }
  }

  function addText(x, y, str, color, size, jp = false) {
    S.texts.push({ x, y, str, color, size, jp, life: 0.95, t: 0 });
  }

  function addPetal(x, y, fast) {
    S.petals.push({
      x, y, vx: rand(-20, 40) + (fast ? rand(-120, 120) : 0), vy: rand(20, 60) + (fast ? rand(-160, 0) : 0),
      rot: rand(0, 6.28), vr: rand(-3, 3), s: rand(4, 8), sway: rand(0, 6.28),
      color: pick(PETAL_COLORS), life: rand(4, 8), t: 0,
    });
  }

  // Lantern pops are drawn on the canvas; remember when each was lit.
  const lanternLitAt = new Array(LANTERNS).fill(0);
  function lanternPop(i) {
    lanternLitAt[i] = performance.now();
    const p = lanternPos(i);
    burst(p.x, p.y, 8, ['#ffc65c', '#ff8a5c', '#fff4d6']);
  }

  // ---------- Input ----------
  let ptrDown = false;
  let lastPt = null;

  canvas.addEventListener('pointerdown', (e) => {
    ensureAudio();
    ptrDown = true;
    lastPt = { x: e.clientX, y: e.clientY };
    S.trail.push({ ...lastPt, t: performance.now() });
    canvas.setPointerCapture(e.pointerId);
  });

  canvas.addEventListener('pointermove', (e) => {
    if (!ptrDown) return;
    const p = { x: e.clientX, y: e.clientY };
    S.trail.push({ ...p, t: performance.now() });
    if (lastPt && (S.mode === 'playing' || S.mode === 'interlude')) sliceSegment(lastPt.x, lastPt.y, p.x, p.y);
    lastPt = p;
  });

  const release = () => { ptrDown = false; lastPt = null; };
  canvas.addEventListener('pointerup', release);
  canvas.addEventListener('pointercancel', release);

  // Block iOS edge swipe-back while slashing (touch-action:none doesn't cover it).
  const EDGE = 32;
  canvas.addEventListener('touchstart', (e) => {
    const x = e.touches[0].clientX;
    if (x <= EDGE || x >= window.innerWidth - EDGE) e.preventDefault();
  }, { passive: false });
  canvas.addEventListener('touchmove', (e) => { e.preventDefault(); }, { passive: false });

  // ---------- Game flow ----------
  function startGame() {
    Object.assign(S, {
      time: SPRINT_SECONDS, hearts: SURVIVAL_HEARTS,
      score: 0, combo: 0, maxCombo: 0, hits: 0, mistakes: 0, wordsDone: 0,
      orbs: [], queue: [], halves: [], parts: [], texts: [], trail: [],
      glow: 0, flash: 0, redFlash: 0, shake: 0, learned: [], mixups: new Map(), endT: 0,
    });
    buildTiers();
    lastWordId = null;
    lanternLitAt.fill(0);
    lastHearts = -1;
    ui.menu.classList.add('hidden');
    ui.end.classList.add('hidden');
    ui.hud.classList.remove('hidden');
    ui.timer.classList.toggle('hearts', gameMode === 'survival');
    ensureAudio();
    beginWord();
  }

  function rankFor(score) {
    const t = (k) => I18N.tm(k, script);
    if (score >= 4000) return [t('rankSenseiTitle'), t('rankSenseiFlavor')];
    if (score >= 2500) return [t('rankNinjaTitle'), t('rankNinjaFlavor')];
    if (score >= 1200) return [t('rankApprenticeTitle'), t('rankApprenticeFlavor')];
    if (score >= 400) return [t('rankLighterTitle'), t('rankLighterFlavor')];
    return [t('rankStepsTitle'), t('rankStepsFlavor')];
  }

  function finishGame() {
    S.mode = 'end';
    ui.hud.classList.add('hidden');
    ui.banner.classList.add('hidden');
    const [title, flavor] = rankFor(S.score);
    ui.rankTitle.textContent = gameMode === 'survival' && S.hearts <= 0 ? I18N.t('survivalOverTitle') : title;
    ui.rankFlavor.textContent = flavor;
    ui.statScore.textContent = S.score;
    ui.statWords.textContent = S.wordsDone;
    ui.statCombo.textContent = S.maxCombo;
    const total = S.hits + S.mistakes;
    ui.statAccuracy.textContent = (total ? Math.round((S.hits / total) * 100) : 0) + '%';
    renderLearned();
    renderMixups();
    setupLeaderboard();
    ui.end.classList.remove('hidden');
  }

  function renderLearned() {
    ui.learnedList.innerHTML = '';
    if (!S.learned.length) {
      const p = document.createElement('p');
      p.className = 'learned-none';
      p.textContent = I18N.t('learnedNone');
      ui.learnedList.appendChild(p);
      return;
    }
    for (const { word, perfect } of S.learned) {
      const b = document.createElement('button');
      b.className = 'word-chip' + (perfect ? ' perfect' : '');
      const k = document.createElement('span'); k.className = 'kana'; k.textContent = word.text;
      const g = document.createElement('span'); g.className = 'gloss';
      g.textContent = wordLine(word, true);
      b.append(k, g);
      b.addEventListener('click', () => Voice.say(word));
      ui.learnedList.appendChild(b);
    }
  }
  // The look-alikes the player cut instead of the right one, most frequent first.
  function renderMixups() {
    ui.mixupsList.innerHTML = '';
    const rows = [...S.mixups.entries()].sort((a, b) => b[1] - a[1]).slice(0, 6);
    ui.mixups.classList.toggle('hidden', !rows.length);
    for (const [key, n] of rows) {
      const [need, cut] = key.split('|');
      const row = document.createElement('div');
      row.className = 'mixup';
      const add = (cls, text) => {
        const el = document.createElement('span');
        el.className = cls;
        el.textContent = text;
        row.appendChild(el);
      };
      add('ch ok', need); add('m', gist(need));
      add('neq', '≠');
      add('ch bad', cut); add('m', gist(cut));
      if (n > 1) add('n', '×' + n);
      ui.mixupsList.appendChild(row);
    }
  }
  I18N.onChange(() => { if (S.mode === 'end') { renderLearned(); renderMixups(); } });

  // ---------- Leaderboard (per script + mode high scores, stored locally) ----------
  // Kana keeps the original 'sprint'/'survival' boards so old scores survive.
  function boardKey() {
    return script === 'kanji' ? 'kanji-' + gameMode : gameMode;
  }

  function renderLeaderboard(highlightName) {
    const rows = Leaderboard.top(boardKey());
    ui.leaderboardBody.innerHTML = '';
    if (rows.length === 0) {
      const tr = document.createElement('tr');
      const td = document.createElement('td');
      td.colSpan = 3;
      td.className = 'board-empty';
      td.textContent = I18N.t('emptyBoard');
      tr.appendChild(td);
      ui.leaderboardBody.appendChild(tr);
      return;
    }
    const hl = highlightName ? highlightName.toLowerCase() : null;
    rows.forEach((entry, i) => {
      const tr = document.createElement('tr');
      if (hl && entry.name.toLowerCase() === hl) tr.classList.add('you');
      for (const v of [i + 1, entry.name, entry.score]) {
        const td = document.createElement('td');
        td.textContent = v;
        tr.appendChild(td);
      }
      ui.leaderboardBody.appendChild(tr);
    });
  }

  function setupLeaderboard() {
    ui.hsEntry.classList.add('hidden');
    if (Leaderboard.qualifies(boardKey(), S.score)) {
      ui.hsName.value = Leaderboard.lastName();
      ui.hsEntry.classList.remove('hidden');
    }
    renderLeaderboard(null);
  }

  function saveHighScore() {
    if (ui.hsEntry.classList.contains('hidden')) return;
    const raw = ui.hsName.value;
    // Match leaderboard.js's cleanName so we can highlight the saved row.
    const savedName = raw.trim().slice(0, 24) || I18N.t('anonName');
    Leaderboard.submit(boardKey(), raw, S.score);
    ui.hsEntry.classList.add('hidden');
    renderLeaderboard(savedName);
  }

  ui.startBtn.addEventListener('click', startGame);
  ui.retryBtn.addEventListener('click', startGame);
  ui.menuBtn.addEventListener('click', () => {
    S.mode = 'menu';
    ui.end.classList.add('hidden');
    ui.menu.classList.remove('hidden');
  });
  ui.hsSave.addEventListener('click', saveHighScore);
  ui.hsName.addEventListener('keydown', (e) => {
    if (e.key === 'Enter') { e.preventDefault(); saveHighScore(); }
  });

  // ---------- Update ----------
  function update(dt) {
    const now = performance.now();
    S.trail = S.trail.filter((p) => now - p.t < 240);
    S.flash = Math.max(0, S.flash - dt * 2.5);
    S.redFlash = Math.max(0, S.redFlash - dt * 2.4);
    S.shake = Math.max(0, S.shake - dt);

    if (S.mode === 'playing') {
      if (gameMode === 'sprint') {
        S.time -= dt;
        if (S.time <= 0) {
          S.time = 0;
          S.mode = 'ending';
          S.endT = 1.0;
        }
      }
      S.sinceProgress += dt;
      S.wordTime += dt;
      if (S.wordTime > MEANING_DELAY) revealMeaning();
      S.sinceVoice += dt;
      if (!S.hinted && S.sinceProgress > HINT_DELAY) {
        S.hinted = true;
        S.orbs.forEach((o) => { if (o.tok === S.tokens[S.idx]) o.hint = true; });
      }
      if (S.sinceVoice > REPLAY_DELAY && S.sinceProgress > REPLAY_DELAY) sayWord();

      S.spawnT -= dt;
      if (S.spawnT <= 0) spawnWave();
    } else if (S.mode === 'interlude') {
      S.interT -= dt;
      if (S.interT <= 0) beginWord();
    } else if (S.mode === 'ending' || S.mode === 'dying') {
      if (S.mode === 'dying') S.redFlash = Math.max(S.redFlash, 0.5);
      S.endT -= dt;
      if (S.endT <= 0) finishGame();
    }

    // Staggered launches from the current wave.
    for (let i = S.queue.length - 1; i >= 0; i--) {
      const q = S.queue[i];
      q.at -= dt;
      if (q.at <= 0) {
        S.queue.splice(i, 1);
        if (S.mode === 'playing') launchOrb(q.tok, q.slot);
      }
    }

    S.shownGlow = lerp(S.shownGlow, S.glow, Math.min(1, dt * 4));

    for (let i = S.orbs.length - 1; i >= 0; i--) {
      const o = S.orbs[i];
      o.vy += o.g * dt;
      o.x += o.vx * dt;
      o.y += o.vy * dt;
      o.wob += dt * 3;
      if (o.y > H + o.r + 20 && o.vy > 0) S.orbs.splice(i, 1); // falling away is not a mistake
    }

    const g = H * 0.9;
    for (let i = S.halves.length - 1; i >= 0; i--) {
      const h = S.halves[i];
      h.t += dt;
      if (h.t >= h.life) { S.halves.splice(i, 1); continue; }
      h.vy += g * dt;
      h.x += h.vx * dt;
      h.y += h.vy * dt;
      h.rot += h.vr * dt;
    }

    for (let i = S.parts.length - 1; i >= 0; i--) {
      const p = S.parts[i];
      p.t += dt;
      if (p.t >= p.life) { S.parts.splice(i, 1); continue; }
      if (p.type === 'ring') { p.r += p.vr * dt; continue; }
      p.vy += g * 0.25 * dt;
      p.vx *= 1 - dt * 1.4;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      if (p.vr) p.rot += p.vr * dt;
    }

    for (let i = S.texts.length - 1; i >= 0; i--) {
      const t = S.texts[i];
      t.t += dt;
      if (t.t >= t.life) { S.texts.splice(i, 1); continue; }
      t.y -= 50 * dt;
    }

    // Sakura: a few petals always; a blizzard when the lanterns are lit.
    const wantPetals = 6 + S.shownGlow * 50;
    if (S.petals.length < wantPetals && Math.random() < dt * (2 + S.shownGlow * 20)) {
      addPetal(rand(-W * 0.1, W), -10, false);
    }
    for (let i = S.petals.length - 1; i >= 0; i--) {
      const p = S.petals[i];
      p.t += dt;
      p.sway += dt * 2;
      p.vx = lerp(p.vx, 28 + Math.sin(p.sway) * 30, dt);
      p.vy = lerp(p.vy, 45, dt * 0.8);
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.rot += p.vr * dt;
      if (p.t > p.life || p.y > H + 20 || p.x > W + 20) S.petals.splice(i, 1);
    }
  }

  // ---------- Render ----------
  function lanternPos(i) {
    const x = W * (0.06 + (0.88 * i) / (LANTERNS - 1));
    const u = (x / W - 0.5) * 2;
    const ropeY = H * 0.86 + (1 - u * u) * H * 0.04; // sagging rope
    return { x, y: ropeY + 22, ropeY };
  }

  function render(nowMs) {
    const L = S.shownGlow;
    const shx = S.shake > 0 ? rand(-1, 1) * S.shake * 22 : 0;
    const shy = S.shake > 0 ? rand(-1, 1) * S.shake * 22 : 0;
    ctx.save();
    ctx.translate(shx, shy);

    // Sky: deep night that warms into a festival dusk as combos build.
    const grad = ctx.createLinearGradient(0, 0, 0, H);
    grad.addColorStop(0, mix('#0a0820', '#2a1450', L));
    grad.addColorStop(0.55, mix('#2a1440', '#a83a5a', L));
    grad.addColorStop(1, mix('#4a1e3a', '#ff9a5c', L));
    ctx.fillStyle = grad;
    ctx.fillRect(-30, -30, W + 60, H + 60);

    for (const s of stars) {
      const tw = 0.5 + 0.5 * Math.sin(nowMs / 1000 * s.sp + s.tw);
      ctx.globalAlpha = (0.2 + 0.6 * tw) * (1 - L * 0.6);
      ctx.fillStyle = '#fff6e6';
      ctx.beginPath();
      ctx.arc(s.x * W, s.y * H, s.r, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;

    // Great sun disc, low behind the mountain.
    const sx = W * 0.32, sy = H * 0.5, sr = Math.min(W, H) * 0.2;
    ctx.save();
    ctx.shadowColor = '#ff5a4a';
    ctx.shadowBlur = 40 + 80 * L;
    ctx.fillStyle = mix('#8a2236', '#ff4a3a', 0.4 + L * 0.6);
    ctx.beginPath();
    ctx.arc(sx, sy, sr, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    // Mountain with a snow cap.
    const mx = W * 0.62, mTop = H * 0.4, mBase = H * 0.8, mHalf = Math.max(W * 0.42, H * 0.5);
    ctx.fillStyle = mix('#160c26', '#3a1a40', L);
    ctx.beginPath();
    ctx.moveTo(mx - mHalf, mBase);
    ctx.lineTo(mx - mHalf * 0.14, mTop + 6);
    ctx.quadraticCurveTo(mx, mTop - 6, mx + mHalf * 0.14, mTop + 6);
    ctx.lineTo(mx + mHalf, mBase);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = mix('#8c8aa8', '#ffe6e0', L);
    ctx.beginPath();
    const capY = mTop + (mBase - mTop) * 0.18;
    const capW = mHalf * 0.14 + (mHalf * 0.86) * 0.18;
    ctx.moveTo(mx - mHalf * 0.14, mTop + 6);
    ctx.quadraticCurveTo(mx, mTop - 6, mx + mHalf * 0.14, mTop + 6);
    ctx.lineTo(mx + capW, capY);
    for (let k = 4; k >= -4; k--) {
      ctx.lineTo(mx + (capW * k) / 4.5, capY + (k % 2 === 0 ? 10 : -4));
    }
    ctx.lineTo(mx - capW, capY);
    ctx.closePath();
    ctx.fill();

    // Torii gate silhouette on a near hill.
    const hillY = H * 0.82;
    ctx.fillStyle = mix('#0c0618', '#2a0e24', L);
    ctx.beginPath();
    ctx.moveTo(-30, H + 30);
    ctx.lineTo(-30, hillY + 20);
    ctx.quadraticCurveTo(W * 0.3, hillY - H * 0.05, W * 0.6, hillY + 10);
    ctx.quadraticCurveTo(W * 0.85, hillY + 20, W + 30, hillY - 10);
    ctx.lineTo(W + 30, H + 30);
    ctx.closePath();
    ctx.fill();
    drawTorii(W * 0.84, hillY + 10, Math.min(W, H) * 0.22, L);

    // Mist band
    const mist = ctx.createLinearGradient(0, H * 0.7, 0, H * 0.86);
    mist.addColorStop(0, 'rgba(255,200,220,0)');
    mist.addColorStop(1, `rgba(255,200,220,${0.06 + 0.1 * L})`);
    ctx.fillStyle = mist;
    ctx.fillRect(0, H * 0.7, W, H * 0.16);

    drawLanterns(nowMs);

    // Petals behind the action
    for (const p of S.petals) drawPetal(p);

    // Sliced halves
    for (const h of S.halves) drawHalf(h);

    // Orbs
    for (const o of S.orbs) drawOrb(o, nowMs);

    // Sparks / rings (additive glow)
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    for (const p of S.parts) {
      const a = 1 - p.t / p.life;
      if (p.type === 'ring') {
        ctx.globalAlpha = a * 0.85;
        ctx.strokeStyle = p.color || '#ffe2b0';
        ctx.lineWidth = 3.5 * a;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
        ctx.stroke();
      } else if (p.type === 'star') {
        ctx.globalAlpha = a;
        ctx.fillStyle = p.color;
        drawStar(p.x, p.y, p.r * 2.6, p.rot || 0);
      } else {
        ctx.globalAlpha = a;
        ctx.fillStyle = p.color;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.r * (0.5 + a * 0.5), 0, Math.PI * 2);
        ctx.fill();
      }
    }
    ctx.restore();

    renderTrail(nowMs);

    // Floating texts
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    for (const t of S.texts) {
      const a = 1 - t.t / t.life;
      const pop = t.jp ? 1 + 0.35 * Math.max(0, 1 - t.t * 6) : 1;
      ctx.globalAlpha = a;
      ctx.fillStyle = t.color;
      ctx.font = t.jp ? `bold ${t.size * pop}px ${JP_FONT}` : `italic bold ${t.size}px Georgia, serif`;
      ctx.shadowColor = t.color;
      ctx.shadowBlur = 10;
      ctx.fillText(t.str, t.x, t.y);
      ctx.shadowBlur = 0;
    }
    ctx.globalAlpha = 1;
    ctx.restore();

    // Vignette + flashes (unshaken)
    const vig = ctx.createRadialGradient(W / 2, H / 2, Math.min(W, H) * 0.35, W / 2, H / 2, Math.max(W, H) * 0.75);
    vig.addColorStop(0, 'rgba(0,0,0,0)');
    vig.addColorStop(1, `rgba(6,2,14,${0.5 * (1 - L) + 0.35 * S.redFlash})`);
    ctx.fillStyle = vig;
    ctx.fillRect(0, 0, W, H);
    if (S.redFlash > 0) {
      ctx.fillStyle = `rgba(150,20,30,${S.redFlash * 0.16})`;
      ctx.fillRect(0, 0, W, H);
    }
    if (S.flash > 0) {
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      ctx.fillStyle = `rgba(255,220,170,${S.flash * 0.1})`;
      ctx.fillRect(0, 0, W, H);
      ctx.restore();
    }
  }

  function drawTorii(x, baseY, h, L) {
    const w = h * 0.9;
    ctx.save();
    ctx.fillStyle = mix('#1a0814', '#8a1a24', L * 0.8);
    if (L > 0.3) { ctx.shadowColor = '#ff6a4a'; ctx.shadowBlur = 20 * L; }
    const post = h * 0.07;
    ctx.fillRect(x - w * 0.32 - post / 2, baseY - h, post, h);
    ctx.fillRect(x + w * 0.32 - post / 2, baseY - h, post, h);
    ctx.fillRect(x - w * 0.42, baseY - h * 0.8, w * 0.84, h * 0.06);
    ctx.beginPath(); // curved top beam
    ctx.moveTo(x - w * 0.56, baseY - h * 1.02);
    ctx.quadraticCurveTo(x, baseY - h * 0.9, x + w * 0.56, baseY - h * 1.02);
    ctx.lineTo(x + w * 0.5, baseY - h * 0.92);
    ctx.quadraticCurveTo(x, baseY - h * 0.84, x - w * 0.5, baseY - h * 0.92);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }

  function drawLanterns(nowMs) {
    const lit = Math.min(S.combo, LANTERNS);
    // Rope
    ctx.strokeStyle = 'rgba(30,14,24,0.9)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    for (let i = 0; i <= 40; i++) {
      const x = (W * i) / 40;
      const u = (x / W - 0.5) * 2;
      const y = H * 0.86 + (1 - u * u) * H * 0.04;
      i === 0 ? ctx.moveTo(x, y) : ctx.lineTo(x, y);
    }
    ctx.stroke();

    const lw = clamp(W * 0.028, 16, 26), lh = lw * 1.35;
    for (let i = 0; i < LANTERNS; i++) {
      const p = lanternPos(i);
      const on = i < lit;
      const sway = Math.sin(nowMs / 900 + i) * 0.06;
      const since = (nowMs - lanternLitAt[i]) / 1000;
      const pop = on && since < 0.35 ? 1 + 0.35 * (1 - since / 0.35) : 1;
      ctx.save();
      ctx.translate(p.x, p.ropeY);
      ctx.rotate(sway);
      ctx.strokeStyle = 'rgba(30,14,24,0.9)';
      ctx.lineWidth = 1.5;
      ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(0, 10); ctx.stroke();
      ctx.translate(0, 10 + lh / 2);
      ctx.scale(pop, pop);
      if (on) {
        // halo
        ctx.save();
        ctx.globalCompositeOperation = 'lighter';
        const halo = ctx.createRadialGradient(0, 0, 0, 0, 0, lw * 2.6);
        halo.addColorStop(0, 'rgba(255,170,90,0.55)');
        halo.addColorStop(1, 'rgba(255,120,60,0)');
        ctx.fillStyle = halo;
        ctx.beginPath(); ctx.arc(0, 0, lw * 2.6, 0, Math.PI * 2); ctx.fill();
        ctx.restore();
      }
      const body = ctx.createRadialGradient(0, -lh * 0.1, lw * 0.1, 0, 0, lw * 0.75);
      body.addColorStop(0, on ? '#fff0b0' : '#4a1a24');
      body.addColorStop(0.5, on ? '#ff7a3a' : '#33121c');
      body.addColorStop(1, on ? '#c0303f' : '#1e0a12');
      ctx.fillStyle = body;
      ctx.beginPath();
      ctx.ellipse(0, 0, lw / 2, lh / 2, 0, 0, Math.PI * 2);
      ctx.fill();
      // ribs + caps
      ctx.strokeStyle = on ? 'rgba(120,20,20,0.45)' : 'rgba(0,0,0,0.4)';
      ctx.lineWidth = 1;
      for (const k of [-0.25, 0, 0.25]) {
        ctx.beginPath(); ctx.ellipse(0, lh * k, lw / 2 * Math.sqrt(1 - 4 * k * k), 2, 0, 0, Math.PI * 2); ctx.stroke();
      }
      ctx.fillStyle = '#1a0a0a';
      ctx.fillRect(-lw * 0.22, -lh / 2 - 3, lw * 0.44, 4);
      ctx.fillRect(-lw * 0.22, lh / 2 - 1, lw * 0.44, 4);
      ctx.restore();
    }
  }

  function drawPetal(p) {
    const a = Math.min(1, (p.life - p.t) / 1.2);
    ctx.save();
    ctx.globalAlpha = 0.85 * a;
    ctx.translate(p.x, p.y);
    ctx.rotate(p.rot);
    ctx.scale(1, 0.55 + 0.45 * Math.abs(Math.sin(p.sway)));
    ctx.fillStyle = p.color;
    ctx.beginPath();
    ctx.moveTo(0, -p.s);
    ctx.quadraticCurveTo(p.s, -p.s * 0.2, 0, p.s);
    ctx.quadraticCurveTo(-p.s, -p.s * 0.2, 0, -p.s);
    ctx.fill();
    ctx.restore();
  }

  function orbBody(r, hue, alpha = 1) {
    const g = ctx.createRadialGradient(-r * 0.35, -r * 0.4, r * 0.1, 0, 0, r);
    g.addColorStop(0, '#ffffff');
    g.addColorStop(0.25, hue.core);
    g.addColorStop(1, hue.edge);
    ctx.globalAlpha = alpha;
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(0, 0, r, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,0.55)';
    ctx.lineWidth = 2;
    ctx.stroke();
  }

  function orbKana(tok, r) {
    const size = tok.length > 1 ? r * 0.85 : r * 1.05;
    ctx.font = `bold ${size}px ${JP_FONT}`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.lineWidth = Math.max(2, size * 0.09);
    ctx.strokeStyle = 'rgba(10,6,30,0.5)';
    ctx.strokeText(tok, 0, r * 0.04);
    ctx.fillStyle = '#ffffff';
    ctx.fillText(tok, 0, r * 0.04);
  }

  function drawOrb(o, nowMs) {
    const hue = o.hint ? HINT_HUE : ORB_HUES[o.hue];
    const appear = Math.min(1, (nowMs - o.born) / 180);
    ctx.save();
    ctx.translate(o.x, o.y);
    ctx.scale(appear, appear);
    // outer glow
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    const pulse = o.hint ? 0.6 + 0.4 * Math.sin(nowMs / 120) : 0.5 + 0.15 * Math.sin(o.wob);
    const halo = ctx.createRadialGradient(0, 0, o.r * 0.6, 0, 0, o.r * (o.hint ? 2.1 : 1.6));
    halo.addColorStop(0, hue.glow + (o.hint ? 'aa' : '66'));
    halo.addColorStop(1, hue.glow + '00');
    ctx.globalAlpha = pulse;
    ctx.fillStyle = halo;
    ctx.beginPath(); ctx.arc(0, 0, o.r * 2.1, 0, Math.PI * 2); ctx.fill();
    ctx.restore();
    ctx.rotate(Math.sin(o.wob) * 0.06);
    orbBody(o.r, hue);
    ctx.globalAlpha = 1;
    orbKana(o.tok, o.r);
    ctx.restore();
  }

  function drawHalf(h) {
    const a = 1 - h.t / h.life;
    ctx.save();
    ctx.translate(h.x, h.y);
    ctx.rotate(h.rot);
    // Clip to one side of the cut line (through the centre, along the blade).
    ctx.rotate(h.angle);
    ctx.beginPath();
    ctx.rect(-h.r * 2, h.side > 0 ? 0 : -h.r * 2, h.r * 4, h.r * 2);
    ctx.clip();
    ctx.rotate(-h.angle);
    const hue = h.good ? h.hue : { core: '#ff8080', edge: '#4a0f1a', glow: '#ff6060' };
    orbBody(h.r, hue, a);
    orbKana(h.tok, h.r);
    // glowing cut edge
    ctx.rotate(h.angle);
    ctx.globalAlpha = a;
    ctx.strokeStyle = h.good ? '#fff4d6' : '#ff9090';
    ctx.lineWidth = 3;
    ctx.shadowColor = ctx.strokeStyle;
    ctx.shadowBlur = 12;
    ctx.beginPath(); ctx.moveTo(-h.r, 0); ctx.lineTo(h.r, 0); ctx.stroke();
    ctx.restore();
  }

  function drawStar(x, y, r, rot) {
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(rot);
    ctx.beginPath();
    for (let i = 0; i < 8; i++) {
      const rr = i % 2 === 0 ? r : r * 0.38;
      const a = (i / 8) * Math.PI * 2;
      i === 0 ? ctx.moveTo(Math.cos(a) * rr, Math.sin(a) * rr) : ctx.lineTo(Math.cos(a) * rr, Math.sin(a) * rr);
    }
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }

  function renderTrail(nowMs) {
    if (S.trail.length < 2) return;
    const hot = S.combo >= 10;
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    for (let i = 1; i < S.trail.length; i++) {
      const a = S.trail[i - 1], b = S.trail[i];
      const alpha = clamp(1 - (nowMs - b.t) / 240, 0, 1);
      if (alpha <= 0) continue;
      ctx.strokeStyle = hot ? `rgba(255,120,60,${alpha * 0.4})` : `rgba(120,200,255,${alpha * 0.35})`;
      ctx.lineWidth = 16 * alpha;
      ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.stroke();
      ctx.strokeStyle = hot ? `rgba(255,210,120,${alpha * 0.55})` : `rgba(200,235,255,${alpha * 0.5})`;
      ctx.lineWidth = 7 * alpha;
      ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.stroke();
      ctx.strokeStyle = `rgba(255,255,255,${alpha * 0.95})`;
      ctx.lineWidth = 2.5 * alpha;
      ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.stroke();
    }
    ctx.restore();
  }

  // ---------- HUD ----------
  let lastHearts = -1;
  function renderHud() {
    if (S.mode === 'menu' || S.mode === 'end') return;
    ui.score.textContent = S.score;
    ui.combo.textContent = S.combo > 0 ? '×' + S.combo : '—';
    ui.combo.classList.toggle('hot', S.combo >= 10);
    if (gameMode === 'sprint') {
      const t = Math.ceil(S.time);
      ui.timer.textContent = t;
      ui.timer.classList.toggle('urgent', t <= 10 && S.mode === 'playing');
    } else if (lastHearts !== S.hearts) {
      lastHearts = S.hearts;
      ui.timer.classList.remove('urgent');
      ui.timer.innerHTML = '';
      for (let i = 0; i < SURVIVAL_HEARTS; i++) {
        const s = document.createElement('span');
        s.textContent = '♥';
        if (i >= S.hearts) s.className = 'lost';
        ui.timer.appendChild(s);
      }
    }
    ui.glowFill.style.width = Math.round(Math.max(0.03, S.shownGlow) * 100) + '%';
  }

  // ---------- Main loop ----------
  let lastTs = 0;
  function frame(ts) {
    const dt = Math.min((ts - lastTs) / 1000 || 0, 0.033);
    lastTs = ts;
    update(dt);
    render(ts);
    renderHud();
    requestAnimationFrame(frame);
  }

  window.addEventListener('resize', resize);
  resize();
  requestAnimationFrame(frame);

  // Test hook (used by automated checks; harmless in play).
  window.__kanaSlash = { S, startGame, beginWord, sliceSegment, setScript };
})();
