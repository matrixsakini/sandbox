/*
 * Kanji Merge i18n — UI strings and language switching (same pattern as
 * moon-merge). Kanji, kana and the Japanese cheers are never translated;
 * kanji/word meanings live in data.js per language.
 */
window.I18N = (() => {
  'use strict';

  const STORAGE_KEY = 'kanjimerge-lang';

  const dicts = {
    en: {
      tagline: 'Build kanji from their parts.',
      instructions: 'Tap an empty square to place the next part.<br>Drag one tile onto another: 人 + 木 = 休.<br>Fill the orders, chain merges for combos, and turn kanji into words to clear space.',
      classicBtn: 'Classic',
      zenBtn: 'Zen (no game over)',
      bookBtn: '字典 Kanji book',
      hint: 'tap a tile to hear it · tap an order for a hint',
      scoreLabel: 'score',
      chainLabel: 'chain',
      chapterLabel: 'chapter',
      next: 'next',
      bin: 'bin',
      newKanji: 'NEW KANJI!',
      newWord: 'NEW WORD!',
      onLabel: 'on',
      kunLabel: 'kun',
      exampleLabel: 'say it',
      storyTag: 'memory story, not the real origin',
      shapeTag: 'real parts',
      okBtn: 'Got it ✦',
      makes: 'makes',
      orderDone: 'done!',
      chapterUnlocked: 'Chapter {n} unlocked',
      newParts: 'new parts: {list}',
      chainSub: 'chain ×{n}',
      wordCash: 'word +{n}',
      binEmpty: 'bin is empty',
      noVoice: 'no Japanese voice on this device: readings are on screen',
      tryHint: 'Try: {list}',
      notYet: 'not found yet',
      bookTitle: '字典 Kanji book',
      bookFound: '{n} / {total} found',
      wordsTitle: 'Words',
      closeBtn: 'Close',
      rankMaster: 'Kanji Master',
      rankMasterFlavor: 'Every gate opened, every forest grown.',
      rankScholar: 'Scholar',
      rankScholarFlavor: 'The parts are starting to talk to you.',
      rankApprentice: 'Apprentice',
      rankApprenticeFlavor: 'A good start. Each tile is a story.',
      rankSeedling: 'Seedling',
      rankSeedlingFlavor: 'Every forest starts with one 木.',
      statScore: 'score',
      statFound: 'new this game',
      statChain: 'best chain',
      statOrders: 'orders',
      reviewTitle: 'worth another look',
      retryBtn: 'Play again',
      menuBtn: 'Menu',
      leaderboardTitle: 'Top scribes',
      hsPrompt: 'A place on the board! Your name:',
      hsPlaceholder: 'your name',
      hsSave: 'Save',
      colRank: '#',
      colPlayer: 'Scribe',
      colScore: 'Score',
      emptyBoard: 'No scores yet. Be the first.',
      anonName: 'Nameless Scribe',
      boardFull: 'board full',
    },
    tr: {
      tagline: 'Kanjileri parçalarından kur.',
      instructions: 'Sıradaki parçayı koymak için boş bir kareye dokun.<br>Bir taşı diğerinin üstüne sürükle: 人 + 木 = 休.<br>Siparişleri tamamla, kombolar için zincirle ve yer açmak için kanjilerden kelime yap.',
      classicBtn: 'Klasik',
      zenBtn: 'Zen (oyun bitmez)',
      bookBtn: '字典 Kanji defteri',
      hint: 'dinlemek için taşa dokun · ipucu için siparişe dokun',
      scoreLabel: 'skor',
      chainLabel: 'zincir',
      chapterLabel: 'bölüm',
      next: 'sıradaki',
      bin: 'çöp',
      newKanji: 'YENİ KANJİ!',
      newWord: 'YENİ KELİME!',
      onLabel: 'on',
      kunLabel: 'kun',
      exampleLabel: 'söyle',
      storyTag: 'akılda tutma hikâyesi, gerçek köken değil',
      shapeTag: 'gerçek parçalar',
      okBtn: 'Anladım ✦',
      makes: 'yapar',
      orderDone: 'tamam!',
      chapterUnlocked: '{n}. bölüm açıldı',
      newParts: 'yeni parçalar: {list}',
      chainSub: 'zincir ×{n}',
      wordCash: 'kelime +{n}',
      binEmpty: 'çöp hakkın bitti',
      noVoice: 'bu cihazda Japonca ses yok: okunuşlar ekranda',
      tryHint: 'Dene: {list}',
      notYet: 'henüz bulunmadı',
      bookTitle: '字典 Kanji defteri',
      bookFound: '{n} / {total} bulundu',
      wordsTitle: 'Kelimeler',
      closeBtn: 'Kapat',
      rankMaster: 'Kanji Ustası',
      rankMasterFlavor: 'Bütün kapılar açıldı, bütün ormanlar büyüdü.',
      rankScholar: 'Bilgin',
      rankScholarFlavor: 'Parçalar seninle konuşmaya başladı.',
      rankApprentice: 'Çırak',
      rankApprenticeFlavor: 'İyi bir başlangıç. Her taş bir hikâye.',
      rankSeedling: 'Fidan',
      rankSeedlingFlavor: 'Her orman tek bir 木 ile başlar.',
      statScore: 'skor',
      statFound: 'bu oyunda yeni',
      statChain: 'en iyi zincir',
      statOrders: 'sipariş',
      reviewTitle: 'bir daha bakmaya değer',
      retryBtn: 'Tekrar oyna',
      menuBtn: 'Menü',
      leaderboardTitle: 'En iyi kâtipler',
      hsPrompt: 'Tabloya girdin! Adın:',
      hsPlaceholder: 'adın',
      hsSave: 'Kaydet',
      colRank: '#',
      colPlayer: 'Kâtip',
      colScore: 'Skor',
      emptyBoard: 'Henüz skor yok. İlk sen ol.',
      anonName: 'İsimsiz Kâtip',
      boardFull: 'tahta dolu',
    },
  };

  const HTML_KEYS = new Set(['instructions']);
  const listeners = [];

  let lang = null;
  try { lang = localStorage.getItem(STORAGE_KEY); } catch (e) { /* storage unavailable */ }
  if (!dicts[lang]) {
    lang = (navigator.language || 'en').toLowerCase().startsWith('tr') ? 'tr' : 'en';
  }

  function t(key, vars) {
    let s = dicts[lang][key] || dicts.en[key] || key;
    if (vars) for (const k in vars) s = s.replace('{' + k + '}', vars[k]);
    return s;
  }

  function apply() {
    document.documentElement.lang = lang;
    document.querySelectorAll('[data-i18n]').forEach((el) => {
      const key = el.getAttribute('data-i18n');
      if (HTML_KEYS.has(key)) el.innerHTML = t(key);
      else el.textContent = t(key);
    });
    document.querySelectorAll('[data-i18n-placeholder]').forEach((el) => {
      el.setAttribute('placeholder', t(el.getAttribute('data-i18n-placeholder')));
    });
    document.querySelectorAll('[data-lang]').forEach((btn) => {
      btn.classList.toggle('active', btn.getAttribute('data-lang') === lang);
    });
  }

  function set(next) {
    if (!dicts[next]) return;
    lang = next;
    try { localStorage.setItem(STORAGE_KEY, next); } catch (e) { /* storage unavailable */ }
    apply();
    listeners.forEach((fn) => fn(lang));
  }

  document.addEventListener('DOMContentLoaded', () => {
    document.querySelectorAll('[data-lang]').forEach((btn) => {
      btn.addEventListener('click', () => set(btn.getAttribute('data-lang')));
    });
    apply();
  });

  return { t, set, onChange: (fn) => listeners.push(fn), get lang() { return lang; } };
})();
