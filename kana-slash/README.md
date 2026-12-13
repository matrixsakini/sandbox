# Kanji Slash 🏮

A listening + slashing game, in the spirit of `moon-slash/`, with two scripts:

- **Kanji** — you **hear** an N5/N4 word (先生, 生まれる, 休み, 問題…). Orbs carrying
  kanji launch into the sky: the word's own kanji mixed with **look-alike
  decoys** — the pairs learners really mix up: 休/体, 未/末, 土/士, 人/入, 間/問,
  待/持, 右/石… Slice the word's kanji **in order**; kana in the word (the る of
  生まれる, the の of 男の人) is already filled in. Tick **N5**, **N4** or both.
- **Kana** — the original: hear a katakana loanword (コーヒー, タクシー…) and slice
  its kana, dodging シ/ツ, ソ/ン, ハ/バ/パ, キャ/キュ…

Why words and not single kanji? 生 alone has many readings, so there is no one
sound to play for it. 先生 or 生まれる has exactly one, so the audio is
unambiguous — and you learn the kanji the way it is actually used.

- Finish a word and you see its reading and meaning while it is said again.
- **Hints:** ~3 s into a word (or right after a wrong cut) the furigana appear
  over each kanji slot, with the reading and meaning below (romaji in kana mode).
- A wrong cut breaks the combo, shakes the screen, shows **what you cut**
  (体 = body) and **reveals the right orb in gold**. The end screen lists your
  **mix-ups to review** (休 rest ≠ 体 body ×2).
- **Combos** light a string of paper lanterns, warm the sky into festival dusk
  and thicken the sakura; Japanese cheers (いいね！ すごい！ かんぺき！…) at combo 10/20/30/45/60.
- Stalling for 5 s also reveals the right orb (half points), and the word is
  repeated after ~6.5 s. Replay any time with 🔊 or **Space**.
- Two right orbs in one stroke = chain bonus; a word with no mistakes = perfect bonus.

## Modes & leaderboards

- **Sprint** — 60 seconds (paused between words), as many words as you can.
- **Survival** — 3 hearts; a wrong cut costs one; launches speed up as you go.

Each script × mode has its own top-10 **Lantern Hall** (best score per name, stored in
`localStorage`). The end screen also lists every word you completed — tap one to
hear it again.

## Running

No build step. Open `index.html`, or serve the folder:

```bash
python3 -m http.server 8000   # then http://localhost:8000
```

(Serving is better than `file://`: the audio manifest is fetched.)

## Audio

Words ship as pre-recorded clips in `audio/{id}.mp3` (kanji words: `audio/k-{id}.mp3`), rendered offline by
`tools/generate_audio.py` with **VOICEVOX** (free neural Japanese TTS) using a
natural female voice, so they sound the same on every device. Web Speech
(`ja-JP`, preferring natural female voices) is only a fallback for words
without a clip. The ♪ button mutes sound effects; the spoken word is the game,
so it stays on.

Voice: VOICEVOX:冥鳴ひまり

## Adding words

Kana: add a line to `words.js` (`id`, `kana`, `romaji`, `en`, `tr`).
Kanji: add a line to `kanji-words.js` (`id`, `w: '先[せん]生[せい]'`, `en`, `tr`);
every kanji must be in the table in `kanji.js` (level, meanings), and look-alikes
go in its `GROUPS`. Then run
`python3 tools/generate_audio.py --core <voicevox folder>` (setup in the script's docstring). Difficulty tier comes from the number of
orbs (kana: ≤2, 3, 4, 5+; kanji: 1, 2, 2+, all).
