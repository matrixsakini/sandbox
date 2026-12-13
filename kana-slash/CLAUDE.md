# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this directory.

Kana Slash is a standalone katakana-practice slashing game (Fruit Ninja-style, sibling of `moon-slash/`): the player hears a katakana loanword and must slice its kana orbs in order while look-alike decoys fly. HTML5 canvas + vanilla JS, no build step, no dependencies, no backend. Independent of the Java trivia service at the repo root.

## Running

Open `index.html`, or `python3 -m http.server 8000` from this folder (preferred — `speech.js` fetches `audio/manifest.json`). No tests or linters; verify by playing. `window.__kanaSlash` exposes `{ S, startGame, sliceSegment }` for headless (Playwright) checks.

## Structure

- **`game.js`** — the whole game in one IIFE: word flow (`beginWord` → `playing` → `completeWord` → `interlude`), wave spawning (always keeps the next needed kana in the sky, adds an upcoming kana to test order, plus decoys never in the word or already on screen), slicing (hits judged in blade order), scoring/combos, hints (romaji appear on screen `ROMAJI_DELAY` s into a word or after a wrong cut; the next orb glows gold after `HINT_DELAY` s), the lantern/sakura/torii scene, split-orb halves, and HUD/end screen. Tuning constants at the top.
- **`kana.js`** — `window.Kana`: `tokenize()` (a base kana + small ャュョァィゥェォ is one orb; ッ and ー are their own), `romaji()`, and `decoys()` driven by the look-alike/voicing `GROUPS` table.
- **`words.js`** — `window.KanaWords`: the vocabulary (`id`, `kana`, `romaji`, `en`, `tr`). Tier = token count (≤2, 3, 4, 5+).
- **`speech.js`** — `window.Voice`: plays `audio/{id}.mp3` clips; falls back to Web Speech `ja-JP` only when no clip exists (preferring natural female voices: Nanami, Google 日本語, Kyoko…), and stays silent (returns false → on-screen note) if the device lists voices but none is Japanese.
- **`i18n.js`** — EN/TR UI strings, same pattern as moon-slash (plus `data-i18n-title` and an `onChange` hook).
- **`leaderboard.js`** — per-mode (`sprint`/`survival`) top-10, a copy of moon-slash's with `kanaslash-*` keys.
- **`tools/generate_audio.py`** — regenerates every clip + `audio/manifest.json` from `words.js` with VOICEVOX CORE (female voice 冥鳴ひまり; setup steps in the file's docstring; needs `ffmpeg`, `node`). Clips from VOICEVOX require the credit line `VOICEVOX:冥鳴ひまり` (README + menu).

## Conventions

- Katakana, romaji and the Japanese cheers (いいね！ すごい！ …) are never translated; word meanings live in `words.js` per language.
- Adding/changing a word: edit `words.js`, then re-run `tools/generate_audio.py`.
- `#mute-btn` silences sound effects only; the spoken word is never muted (same rule as word-nook).
- All persistence is `localStorage` under `kanaslash-*` keys.
- Keep the family consistent with `moon-slash/` (input handling incl. iOS swipe-back guard, banner, leaderboard, i18n patterns).
