# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this directory.

Kanji Slash (folder still `kana-slash/`) is a standalone listening + slashing game (Fruit Ninja-style, sibling of `moon-slash/`) with two scripts picked on the menu:

- **Kanji** (default): the player hears an N5/N4 **word** (先生, 生まれる, 休み…) and slices its kanji orbs in order while look-alike kanji fly (休/体, 未/末, 土/士, 人/入, 間/問…). Words, not single kanji, are the unit, because a word has exactly one reading and so its clip is unambiguous. Kana in the word (okurigana, の) is shown pre-filled. N5/N4 checkboxes filter the words.
- **Kana**: the original katakana-loanword game.

HTML5 canvas + vanilla JS, no build step, no dependencies, no backend. Independent of the Java trivia service at the repo root.

## Running

Open `index.html`, or `python3 -m http.server 8000` from this folder (preferred — `speech.js` fetches `audio/manifest.json`). No tests or linters; verify by playing. `window.__kanaSlash` exposes `{ S, startGame, sliceSegment, setScript }` for headless (Playwright) checks.

## Structure

- **`game.js`** — the whole game in one IIFE: script/level pickers (`script`, `levels`), words normalised to `{ id, text, parts: [{ch, need, reading}], say, hint, … }` (`need` parts are orbs, the rest are fixed slots; `S.layout` holds them — note `S.parts` is the particle list), word flow (`beginWord` → `playing` → `completeWord` → `interlude`), wave spawning (always keeps the next needed kana in the sky, adds an upcoming kana to test order, plus decoys never in the word or already on screen), slicing (hits judged in blade order), scoring/combos, hints (romaji — or, in kanji mode, furigana above each slot plus reading · meaning — appear `ROMAJI_DELAY` s into a word or after a wrong cut; the next orb glows gold after `HINT_DELAY` s), wrong cuts show the decoy's meaning and are collected for the end screen's "mix-ups to review", the lantern/sakura/torii scene, split-orb halves, and HUD/end screen. Tuning constants at the top.
- **`kana.js`** — `window.Kana`: `tokenize()` (a base kana + small ャュョァィゥェォ is one orb; ッ and ー are their own), `romaji()`, and `decoys()` driven by the look-alike/voicing `GROUPS` table.
- **`kanji.js`** — `window.Kanji`: the kanji table (`char: [level, en, tr]`; level 5/4 = N5/N4, 0 = decoy-only like 未/士/刀), `parse()` for the `'先[せん]生[せい]'` notation, look-alike `GROUPS`, and `decoys()` (first decoy is always a look-alike when one is free; filler comes from the chosen levels).
- **`kanji-words.js`** — `window.KanjiWords`: `{ id, w, en, tr }` where `w` brackets each kanji's reading in this word. Level is derived (N4 if any kanji is N4). Avoid jukujikun (今日, 大人) — the reading can't be split per kanji. Tiers: 1 kanji, 2, 2+, all.
- **`words.js`** — `window.KanaWords`: the vocabulary (`id`, `kana`, `romaji`, `en`, `tr`). Tier = token count (≤2, 3, 4, 5+).
- **`speech.js`** — `window.Voice`: plays `audio/{id}.mp3` clips (kanji words use `k-{id}`); the TTS fallback reads `word.say` (the reading for kanji words); falls back to Web Speech `ja-JP` only when no clip exists (preferring natural female voices: Nanami, Google 日本語, Kyoko…), and stays silent (returns false → on-screen note) if the device lists voices but none is Japanese.
- **`i18n.js`** — EN/TR UI strings, same pattern as moon-slash (plus `data-i18n-title` and an `onChange` hook).
- **`leaderboard.js`** — top-10 per board: `sprint`/`survival` (kana, original keys kept) and `kanji-sprint`/`kanji-survival`; a copy of moon-slash's with `kanaslash-*` keys.
- **`tools/generate_audio.py`** — regenerates every clip + `audio/manifest.json` from `words.js` and `kanji-words.js` (kanji words are checked against their bracketed reading and re-rendered from it if VOICEVOX misreads) with VOICEVOX CORE (female voice 冥鳴ひまり; setup steps in the file's docstring; needs `ffmpeg`, `node`). Clips from VOICEVOX require the credit line `VOICEVOX:冥鳴ひまり` (README + menu).

## Conventions

- Kanji, katakana, furigana, romaji and the Japanese cheers (いいね！ すごい！ …) are never translated; word meanings live in `words.js` / `kanji-words.js` per language, kanji meanings in `kanji.js`.
- Adding/changing a word: edit `words.js` or `kanji-words.js` (every kanji must be in `kanji.js`'s table), then re-run `tools/generate_audio.py`.
- i18n keys ending in `_kanji` override their base key in kanji mode (`I18N.tm(key, script)`).
- `#mute-btn` silences sound effects only; the spoken word is never muted (same rule as word-nook).
- All persistence is `localStorage` under `kanaslash-*` keys.
- Keep the family consistent with `moon-slash/` (input handling incl. iOS swipe-back guard, banner, leaderboard, i18n patterns).
