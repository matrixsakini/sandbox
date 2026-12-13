/*
 * Kana Slash i18n — string tables and language switching (EN/TR).
 * The katakana, romaji and the Japanese cheers (すごい！…) are deliberately
 * untranslated; word meanings live in words.js, keyed by language code.
 */
window.I18N = (() => {
  'use strict';

  const STORAGE_KEY = 'kanaslash-lang';

  const dicts = {
    en: {
      tagline: 'Listen. Then slice the sound.',
      instructions: 'You will hear a katakana word.<br>Slice its kana orbs <b>in order</b> — dodge the look-alikes.<br>Unbroken combos light the lanterns.',
      startBtn: 'Begin ✦',
      hint: 'mouse or touch · space / 🔊 replays the word',
      scoreLabel: 'score',
      comboLabel: 'combo',
      modeSprintName: 'Sprint',
      modeSprintDesc: '60 seconds, as many words as you can',
      modeSurvivalName: 'Survival',
      modeSurvivalDesc: '3 hearts · a wrong cut costs one',
      replayTitle: 'hear the word again',
      tokSokuon: 'double',
      tokLong: 'long',
      wrongOrder: 'not yet!',
      comboLost: 'combo lost',
      perfect: 'perfect +{n}',
      chain: 'chain +{n}',
      comboSub: 'combo ×{n}',
      noVoice: 'no Japanese voice on this device — read the romaji',
      rankSenseiTitle: 'Kana Sensei',
      rankSenseiFlavor: 'Every lantern burns. The katakana bow to your blade.',
      rankNinjaTitle: 'Katakana Ninja',
      rankNinjaFlavor: 'Swift and sure — the look-alikes cannot fool you.',
      rankApprenticeTitle: 'Brush Apprentice',
      rankApprenticeFlavor: 'The sounds are taking shape. Keep listening.',
      rankLighterTitle: 'Lantern Lighter',
      rankLighterFlavor: 'A few lanterns glow. ソ and ン are tricky — you will get them.',
      rankStepsTitle: 'First Steps',
      rankStepsFlavor: 'Every master was once a beginner. Again!',
      survivalOverTitle: 'The Lanterns Dim…',
      statScore: 'score',
      statWords: 'words',
      statCombo: 'best combo',
      statAccuracy: 'accuracy',
      learnedTitle: 'Words you sliced · tap to hear',
      learnedNone: 'No words finished this time.',
      retryBtn: 'Slice again ⚔',
      menuBtn: 'menu',
      leaderboardTitle: 'Lantern Hall',
      hsPrompt: 'A score worth remembering — enter your name.',
      hsPlaceholder: 'your name',
      hsSave: 'Save ✦',
      colRank: '#',
      colPlayer: 'Ninja',
      colScore: 'Score',
      emptyBoard: 'No scores yet — be the first.',
      anonName: 'Nameless Ninja',
    },
    tr: {
      tagline: 'Dinle. Sonra sesi kes.',
      instructions: 'Katakana bir kelime duyacaksın.<br>Hece kürelerini <b>sırayla</b> kes — benzerlerinden kaçın.<br>Kesintisiz kombolar fenerleri yakar.',
      startBtn: 'Başla ✦',
      hint: 'fare veya dokunmatik · boşluk / 🔊 kelimeyi tekrarlar',
      scoreLabel: 'skor',
      comboLabel: 'kombo',
      modeSprintName: 'Sürat',
      modeSprintDesc: '60 saniye, olabildiğince çok kelime',
      modeSurvivalName: 'Hayatta Kal',
      modeSurvivalDesc: '3 can · yanlış kesiş bir can götürür',
      replayTitle: 'kelimeyi tekrar dinle',
      tokSokuon: 'çift',
      tokLong: 'uzun',
      wrongOrder: 'henüz değil!',
      comboLost: 'kombo bozuldu',
      perfect: 'kusursuz +{n}',
      chain: 'zincir +{n}',
      comboSub: 'kombo ×{n}',
      noVoice: 'bu cihazda Japonca ses yok — romajiyi oku',
      rankSenseiTitle: 'Kana Sensei',
      rankSenseiFlavor: 'Bütün fenerler yanıyor. Katakana kılıcının önünde eğiliyor.',
      rankNinjaTitle: 'Katakana Ninjası',
      rankNinjaFlavor: 'Hızlı ve emin — benzerler seni kandıramaz.',
      rankApprenticeTitle: 'Fırça Çırağı',
      rankApprenticeFlavor: 'Sesler şekilleniyor. Dinlemeye devam et.',
      rankLighterTitle: 'Fener Yakıcı',
      rankLighterFlavor: 'Birkaç fener parlıyor. ソ ile ン zordur — öğreneceksin.',
      rankStepsTitle: 'İlk Adımlar',
      rankStepsFlavor: 'Her usta bir zamanlar acemiydi. Tekrar!',
      survivalOverTitle: 'Fenerler Sönüyor…',
      statScore: 'skor',
      statWords: 'kelime',
      statCombo: 'en iyi kombo',
      statAccuracy: 'isabet',
      learnedTitle: 'Kestiğin kelimeler · dinlemek için dokun',
      learnedNone: 'Bu sefer kelime tamamlanmadı.',
      retryBtn: 'Yeniden kes ⚔',
      menuBtn: 'menü',
      leaderboardTitle: 'Fener Salonu',
      hsPrompt: 'Hatırlanmaya değer bir skor — adını gir.',
      hsPlaceholder: 'adın',
      hsSave: 'Kaydet ✦',
      colRank: '#',
      colPlayer: 'Ninja',
      colScore: 'Skor',
      emptyBoard: 'Henüz skor yok — ilk sen ol.',
      anonName: 'İsimsiz Ninja',
    },
  };

  // Keys whose values contain markup and are applied via innerHTML.
  const HTML_KEYS = new Set(['instructions']);

  let lang = null;
  try { lang = localStorage.getItem(STORAGE_KEY); } catch (e) { /* storage unavailable */ }
  if (!dicts[lang]) {
    lang = (navigator.language || 'en').toLowerCase().startsWith('tr') ? 'tr' : 'en';
  }

  const listeners = [];

  function t(key) {
    return dicts[lang][key] || dicts.en[key] || key;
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
    document.querySelectorAll('[data-i18n-title]').forEach((el) => {
      el.setAttribute('title', t(el.getAttribute('data-i18n-title')));
    });
    document.querySelectorAll('[data-lang]').forEach((btn) => {
      btn.classList.toggle('active', btn.getAttribute('data-lang') === lang);
    });
    listeners.forEach((fn) => fn(lang));
  }

  function set(next) {
    if (!dicts[next]) return;
    lang = next;
    try { localStorage.setItem(STORAGE_KEY, next); } catch (e) { /* storage unavailable */ }
    apply();
  }

  document.addEventListener('DOMContentLoaded', () => {
    document.querySelectorAll('[data-lang]').forEach((btn) => {
      btn.addEventListener('click', () => set(btn.getAttribute('data-lang')));
    });
    apply();
  });

  return { t, set, onChange: (fn) => listeners.push(fn), get lang() { return lang; } };
})();
