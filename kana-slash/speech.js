/*
 * Kanji Slash voice — say a word in Japanese.
 *
 * Primary path: pre-recorded clips in `audio/{id}.mp3` (generated offline by
 * tools/generate_audio.py, listed in audio/manifest.json), so the word sounds
 * the same on every device with no OS voice needed.
 *
 * Fallback: the browser's Web Speech API with a Japanese voice. If the device
 * lists voices but none is Japanese we stay silent rather than let an English
 * voice mangle the word, and report false so the game can show the romaji.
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
    // Prefer natural/neural female voices when the device has them.
    const rank = (v) => {
      const n = v.name || '';
      const i = PREFERRED.findIndex((re) => re.test(n));
      return i === -1 ? PREFERRED.length : i;
    };
    jaVoice = ja.sort((a, b) => rank(a) - rank(b))[0] || null;
  }
  if (ttsSupported) {
    refresh();
    try { window.speechSynthesis.addEventListener('voiceschanged', refresh); }
    catch (e) { window.speechSynthesis.onvoiceschanged = refresh; }
  }

  function speak(text) {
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

  // ---- Clips -------------------------------------------------------------
  let manifest = null; // Set of ids once loaded
  const clips = new Map();
  let playing = null;

  fetch('audio/manifest.json')
    .then((r) => (r.ok ? r.json() : []))
    .then((ids) => { manifest = new Set(Array.isArray(ids) ? ids : []); })
    .catch(() => { manifest = new Set(); });

  function clip(id) {
    let a = clips.get(id);
    if (!a) {
      a = new Audio(`audio/${id}.mp3`);
      a.preload = 'auto';
      clips.set(id, a);
    }
    return a;
  }

  // Warm the cache so the first play of a word has no network delay.
  function preload(id) {
    if (manifest && !manifest.has(id)) return;
    clip(id);
  }

  // Say word {id, say}: `say` is the kana the TTS fallback reads (the reading,
  // for kanji words). Returns false only when we know nothing will play.
  function say(word) {
    if (!word) return false;
    const text = word.say || word.kana;
    const hasClip = manifest === null || manifest.has(word.id);
    if (hasClip && typeof Audio === 'function') {
      const a = clip(word.id);
      try {
        if (playing && playing !== a) { playing.pause(); playing.currentTime = 0; }
        a.currentTime = 0;
        const p = a.play();
        if (p && p.catch) p.catch(() => speak(text));
        playing = a;
        return true;
      } catch (e) { /* fall through to TTS */ }
    }
    return speak(text);
  }

  return { say, preload };
})();
