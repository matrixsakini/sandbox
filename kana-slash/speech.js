/*
 * Kanji Slash voice — say a word in Japanese with the browser's Web Speech
 * API (no audio files ship with the game).
 *
 * Prefers natural female Japanese voices when the device has them. If the
 * device lists voices but none is Japanese we stay silent rather than let an
 * English voice mangle the word, and report false so the game can show a note
 * (the romaji are always on screen, so the word can still be played).
 */
window.Voice = (() => {
  'use strict';

  const ttsSupported = 'speechSynthesis' in window && typeof window.SpeechSynthesisUtterance === 'function';
  let voices = [];
  let jaVoice;
  const PREFERRED = [/Nanami.*Natural/i, /Natural.*Nanami/i, /Mayu|Aoi|Shiori/i, /Google 日本語/, /Kyoko/i, /O-?Ren/i, /Nanami/i, /Haruka/i, /Ayumi/i, /female/i];

  function refresh() {
    if (!ttsSupported) return;
    try { voices = window.speechSynthesis.getVoices() || []; } catch (e) { voices = []; }
    const ja = voices.filter((v) => /^ja[-_]?/i.test(v.lang || ''));
    const rank = (v) => {
      const i = PREFERRED.findIndex((re) => re.test(v.name || ''));
      return i === -1 ? PREFERRED.length : i;
    };
    jaVoice = ja.sort((a, b) => rank(a) - rank(b))[0] || null;
  }
  if (ttsSupported) {
    refresh();
    try { window.speechSynthesis.addEventListener('voiceschanged', refresh); }
    catch (e) { window.speechSynthesis.onvoiceschanged = refresh; }
  }

  // Say word {say}: the kana to read (the reading, for kanji words).
  // Returns false when we know nothing will play.
  function say(word) {
    const text = word && (word.say || word.kana);
    if (!ttsSupported || !text) return false;
    if (jaVoice === undefined) refresh();
    if (!jaVoice && voices.length) return false;
    try {
      window.speechSynthesis.cancel();
      const u = new SpeechSynthesisUtterance(text);
      u.lang = 'ja-JP';
      if (jaVoice) u.voice = jaVoice;
      u.rate = 0.85;
      window.speechSynthesis.speak(u);
      return true;
    } catch (e) {
      return false;
    }
  }

  return { say };
})();
