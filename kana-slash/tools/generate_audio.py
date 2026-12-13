#!/usr/bin/env python3
"""
Generate the pronunciation clips Kana Slash ships in `audio/`.

Same approach as word-nook/tools/generate_audio.py: the browser's Web Speech API
only sounds right when the OS has a Japanese voice, so every word is rendered
once, offline, with eSpeak NG's Japanese voice (fed the katakana directly) and
shipped as a small MP3. The game falls back to Web Speech only for words that
have no clip. Swap synth() for a better TTS later — keep the output paths and
the game picks the new clips up unchanged.

Prereqs (Debian/Ubuntu):
    apt-get install -y espeak-ng ffmpeg
Run (paths are resolved from this file, so any cwd works):
    python3 tools/generate_audio.py
"""

import json
import os
import subprocess

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(HERE)                 # kana-slash/
AUDIO = os.path.join(ROOT, "audio")
WORDS = os.path.join(ROOT, "words.js")

VOICE = "ja"
RATE = 130  # words per minute — a touch slow, for listening practice


def load_words():
    """Read the vocabulary from words.js (single source of truth) via node."""
    js = (
        "global.window={};require(%r);"
        "console.log(JSON.stringify(global.window.KanaWords.map(w=>({id:w.id,kana:w.kana}))));"
        % WORDS
    )
    return json.loads(subprocess.check_output(["node", "-e", js], text=True))


def synth(text, wav_path):
    subprocess.run(["espeak-ng", "-v", VOICE, "-s", str(RATE), "-w", wav_path, text],
                   check=True, capture_output=True)


def encode(wav_path, mp3_path):
    """Trim leading/trailing silence, normalize loudness, encode small mono MP3."""
    af = (
        "silenceremove=start_periods=1:start_silence=0.03:start_threshold=-45dB,"
        "areverse,"
        "silenceremove=start_periods=1:start_silence=0.03:start_threshold=-45dB,"
        "areverse,"
        "loudnorm=I=-16:TP=-1.5:LRA=11"
    )
    subprocess.run(
        ["ffmpeg", "-y", "-hide_banner", "-loglevel", "error", "-i", wav_path, "-af", af,
         "-ac", "1", "-ar", "22050", "-codec:a", "libmp3lame", "-b:a", "48k", mp3_path],
        check=True,
    )


def main():
    os.makedirs(AUDIO, exist_ok=True)
    tmp = os.path.join(AUDIO, "_tmp.wav")
    ids = []
    for w in load_words():
        synth(w["kana"], tmp)
        encode(tmp, os.path.join(AUDIO, w["id"] + ".mp3"))
        ids.append(w["id"])
        print("  %s.mp3  <-  %s" % (w["id"], w["kana"]))
    if os.path.exists(tmp):
        os.remove(tmp)
    with open(os.path.join(AUDIO, "manifest.json"), "w") as f:
        json.dump(ids, f, indent=0)
        f.write("\n")
    print("\nGenerated %d clips -> %s" % (len(ids), AUDIO))


if __name__ == "__main__":
    main()
