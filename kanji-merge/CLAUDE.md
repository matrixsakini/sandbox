# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this directory.

Kanji Merge is a standalone merge puzzle that teaches N5/N4 kanji by building them from their parts (人 + 木 = 休), then building words from kanji (休 + 日 = 休日). HTML5 canvas + vanilla JS, no build step, no dependencies, no backend. Independent of the Java trivia service at the repo root; sibling of `moon-merge/` (board/leaderboard/i18n patterns) and `kana-slash/` (voice, kanji teaching).

## Running

Open `index.html`, or `python3 -m http.server 8000` from this folder. No tests or linters; verify by playing. `window.__kanjiMerge` exposes `{ S, phase, startGame, place, tryMerge, deliver, checkTriple, boardStuck, RECIPES, TRIPLES, INFO, key }` for headless (Playwright) checks.

## Rules in one breath

Tap an empty square to place the next dealt part. Drag a tile onto another: if the pair is a recipe they fuse, otherwise they swap (two failed drops with the same glyph show its partners). Three identical parts placed orthogonally adjacent fuse on their own when a triple recipe exists (木木木 = 森, 口口口 = 品). Three order cards ask for a kanji by meaning + reading; a matching tile flies to its card by itself (or can be dragged there). Words cash out (leave the board) shortly after they are made. Filling `ORDERS_PER_CHAPTER` orders unlocks the next chapter's parts. Classic ends when the board is full, nothing merges, nothing fits an order and the bin is empty; Zen has an unlimited bin and never ends.

## Structure

- **`data.js`** — `window.KanjiData`: `CHAPTERS`, `PARTS` (what the dealer hands out), `KANJI` (`parts` = two pieces, or one part for a triple; `tag` `'shape'` = real visible components, `'story'` = memory story only, shown as such to the player; on/kun readings; a `story` mnemonic and an example `word` per language; JLPT `level`), `WORDS` (two pieces in written order + reading). A word's chapter is derived from its pieces.
- **`game.js`** — the whole game in one IIFE: data index (`INFO`, order-free `RECIPES` keyed by `key(a,b)`, `TRIPLES`), smart dealer (`deal()` hands out a part some order still `missing()` with chance `SMART_DEAL`, else a random unlocked part, never 3 in a row), orders (new kanji show their recipe at once; known ones after `HINT_AFTER` s or a tap, which marks them weak → asked again sooner and listed in the end screen review; chapter 3+ sometimes hides the meaning), chain/combo scoring (`CHAIN_WINDOW`, multiplier capped at `MAX_MULT`), the discovery card (first time a kanji/word is ever made, pauses game time), the kanji book, Web Audio synth SFX (pentatonic chimes rising with the chain), and canvas rendering. Two clocks: `S.t` game time (stops while paused), `A` animation time. Tuning constants at the top.
- **`speech.js`** — copy of kana-slash's `window.Voice` (Web Speech `ja-JP`; no audio files). The voice says the example word's reading (a word has one reading; a bare kanji does not).
- **`i18n.js`** — EN/TR UI strings, moon-merge pattern plus `{var}` substitution and an `onChange` hook.
- **`leaderboard.js`** — copy of moon-merge's with `kanjimerge-*` keys; only Classic is ranked.

## Conventions

- Adding a kanji/word: edit `data.js` only. No recipe pair may appear twice (words included; a duplicate logs a console warning). Avoid jukujikun words (今日, 一人) — the voice must say one unambiguous reading.
- Be honest about etymology: if the pieces are not the kanji's real visible components, tag the recipe `'story'`.
- Kanji, kana and the Japanese cheers are never translated; meanings live in `data.js` per language.
- `#mute-btn` silences sound effects only; the spoken reading is never muted (same rule as kana-slash).
- All persistence is `localStorage` under `kanjimerge-*` keys (`-found` is the kanji book collection).
