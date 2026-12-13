# Kana Slash 🏮

A katakana listening + slashing game, in the spirit of `moon-slash/`.

You **hear** a short katakana loanword (コーヒー, タクシー, パソコン…). Glowing
orbs carrying kana launch into the sky — the word's own kana mixed with
**look-alike decoys** (シ/ツ, ソ/ン, ハ/バ/パ, キャ/キュ…). Slice the word's kana
**in order**. Finish a word and you see its romaji and meaning while it is said
again; the next one is harder.

- **Combos** light a string of paper lanterns, warm the sky into festival dusk
  and thicken the sakura; Japanese cheers (いいね！ すごい！ かんぺき！…) at combo 10/20/30/45/60.
- Every correct cut plays a climbing koto-style note and floats the kana's romaji.
- **Romaji help:** if you haven't finished the word ~3 s in (or right after a
  wrong cut), its romaji appear under the word and in each empty slot.
- A wrong cut breaks the combo, shakes the screen and **reveals the right orb in
  gold** so you learn from it. Stalling for 5 s also reveals it (half points),
  and the word is repeated after ~6.5 s. Replay any time with 🔊 or **Space**.
- Two right kana in one stroke = chain bonus; a word with no mistakes = perfect bonus.

## Modes & leaderboards

- **Sprint** — 60 seconds (paused between words), as many words as you can.
- **Survival** — 3 hearts; a wrong cut costs one; launches speed up as you go.

Each mode has its own top-10 **Lantern Hall** (best score per name, stored in
`localStorage`). The end screen also lists every word you completed — tap one to
hear it again.

## Running

No build step. Open `index.html`, or serve the folder:

```bash
python3 -m http.server 8000   # then http://localhost:8000
```

(Serving is better than `file://`: the audio manifest is fetched.)

## Audio

Words ship as pre-recorded clips in `audio/{id}.mp3`, rendered offline by
`tools/generate_audio.py` with **VOICEVOX** (free neural Japanese TTS) using a
natural female voice, so they sound the same on every device. Web Speech
(`ja-JP`, preferring natural female voices) is only a fallback for words
without a clip. The ♪ button mutes sound effects; the spoken word is the game,
so it stays on.

Voice: VOICEVOX:冥鳴ひまり

## Adding words

Add a line to `words.js` (`id`, `kana`, `romaji`, `en`, `tr`) and run
`python3 tools/generate_audio.py --core <voicevox folder>` (setup in the script's docstring). Difficulty tier comes from the number of
cuttable tokens: ≤2, 3, 4, 5+.
