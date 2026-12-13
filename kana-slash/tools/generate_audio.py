#!/usr/bin/env python3
"""
Generate the pronunciation clips Kanji Slash ships in `audio/`: one per kana
word (words.js, `audio/{id}.mp3`) and one per kanji word (kanji-words.js,
`audio/k-{id}.mp3`).

Kanji words are rendered from their kanji (for natural accent) and the result
is checked against the reading in kanji-words.js; if VOICEVOX read the word
differently, it is rendered from the reading instead, so a clip always says
exactly the one reading the game expects.

Engine: VOICEVOX CORE (free neural Japanese TTS, runs offline on CPU), with a
natural female voice — 冥鳴ひまり (Meimei Himari), "ノーマル" style. Each word is
rendered once and shipped as an MP3, so every player hears the same natural
voice with no OS voice or network needed. The game falls back to the device's
Web Speech voice only for words without a clip.

VOICEVOX voices are free to use with a credit line: keep "VOICEVOX:冥鳴ひまり"
in the game's credits (index.html footer + README) if you change the speaker.

Setup (Linux x64), once, in an empty folder outside the repo:
    curl -LO https://github.com/VOICEVOX/voicevox_core/releases/download/0.16.0/download-linux-x64
    chmod +x download-linux-x64 && ./download-linux-x64      # onnxruntime, dict, models
    pip install https://github.com/VOICEVOX/voicevox_core/releases/download/0.16.0/voicevox_core-0.16.0-cp310-abi3-manylinux_2_34_x86_64.whl
    apt-get install -y ffmpeg
Then:
    python3 tools/generate_audio.py --core /path/to/voicevox_core
"""

import argparse
import glob
import json
import os
import subprocess
import tempfile

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(HERE)                 # kana-slash/
AUDIO = os.path.join(ROOT, "audio")
WORDS = os.path.join(ROOT, "words.js")
KANJI_WORDS = os.path.join(ROOT, "kanji-words.js")

SPEAKER = "冥鳴ひまり"
STYLE = "ノーマル"
SPEED = 0.9  # a touch slow, for listening practice


def load_words():
    """Read both vocabularies (single sources of truth) via node.

    Returns [{id, text, reading}]: `text` is what VOICEVOX is given first and
    `reading` the kana the clip must say (same as text for katakana words).
    """
    js = (
        "global.window={};require(%r);require(%r);"
        "const kana=window.KanaWords.map(w=>({id:w.id,text:w.kana,reading:w.kana}));"
        "const kanji=window.KanjiWords.map(w=>({id:'k-'+w.id,"
        "text:w.w.replace(/\\[[^\\]]*\\]/g,''),"
        "reading:w.w.replace(/(.)\\[([^\\]]+)\\]/gu,'$2')}));"
        "console.log(JSON.stringify(kana.concat(kanji)));"
        % (WORDS, KANJI_WORDS)
    )
    return json.loads(subprocess.check_output(["node", "-e", js], text=True))


# Vowel of each katakana mora, for comparing readings (long vowels: ー, エイ, オウ).
_ROWS = {
    "a": "アカサタナハマヤラワガザダバパァャ", "i": "イキシチニヒミリギジヂビピィ",
    "u": "ウクスツヌフムユルグズヅブプゥュ", "e": "エケセテネヘメレゲゼデベペェ",
    "o": "オコソトノホモヨロヲゴゾドボポォョ",
}
_VOWEL = {c: v for v, cs in _ROWS.items() for c in cs}
_PLAIN = {"a": "ア", "i": "イ", "u": "ウ", "e": "エ", "o": "オ"}


def _norm(kana):
    """Katakana, no accent marks, long vowels spelled out the same way."""
    s = "".join(chr(ord(c) + 0x60) if "ぁ" <= c <= "ゖ" else c for c in kana)
    s = "".join(c for c in s if "ァ" <= c <= "ヺ" or c == "ー")
    out = []
    for c in s:
        prev = _VOWEL.get(out[-1]) if out else None
        if c == "ー" and prev:
            c = _PLAIN[prev]
        if (prev == "e" and c == "イ") or (prev == "o" and c == "ウ"):
            c = _PLAIN[prev]  # せい ≈ せえ, こう ≈ こお
        out.append(c)
    return "".join(out)


def make_query(synth, w, style_id):
    """AudioQuery for the word, guaranteed to carry its expected reading."""
    q = synth.create_audio_query(w["text"], style_id)
    if w["text"] != w["reading"]:
        heard = "".join(m.text for ph in q.accent_phrases for m in ph.moras)
        if _norm(heard) != _norm(w["reading"]):
            print("  ! %s: VOICEVOX read %s, want %s — using the reading" % (w["id"], heard, w["reading"]))
            q = synth.create_audio_query(w["reading"], style_id)
    return q


def open_synth(core):
    from voicevox_core.blocking import Onnxruntime, OpenJtalk, Synthesizer, VoiceModelFile

    ort_lib = glob.glob(os.path.join(core, "onnxruntime", "**", "libvoicevox_onnxruntime.so.*"), recursive=True)
    ort = Onnxruntime.load_once(filename=sorted(ort_lib)[-1]) if ort_lib else Onnxruntime.load_once()
    dic = glob.glob(os.path.join(core, "dict", "open_jtalk_dic_utf_8-*"))[0]
    synth = Synthesizer(ort, OpenJtalk(dic))

    # Load only the model file that contains the chosen speaker/style.
    for vvm in sorted(glob.glob(os.path.join(core, "models", "vvms", "*.vvm"))):
        with VoiceModelFile.open(vvm) as model:
            for meta in model.metas:
                if meta.name != SPEAKER:
                    continue
                for style in meta.styles:
                    if style.name == STYLE:
                        synth.load_voice_model(model)
                        return synth, style.id
    raise SystemExit("speaker %s/%s not found under %s" % (SPEAKER, STYLE, core))


def encode(wav_path, mp3_path):
    """Trim leading/trailing silence, normalize loudness, encode mono MP3."""
    af = (
        "silenceremove=start_periods=1:start_silence=0.05:start_threshold=-50dB,"
        "areverse,"
        "silenceremove=start_periods=1:start_silence=0.08:start_threshold=-50dB,"
        "areverse,"
        "loudnorm=I=-16:TP=-1.5:LRA=11"
    )
    subprocess.run(
        ["ffmpeg", "-y", "-hide_banner", "-loglevel", "error", "-i", wav_path, "-af", af,
         "-ac", "1", "-ar", "24000", "-codec:a", "libmp3lame", "-b:a", "64k", mp3_path],
        check=True,
    )


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--core", required=True, help="folder the VOICEVOX downloader filled")
    args = ap.parse_args()

    synth, style_id = open_synth(os.path.abspath(args.core))
    os.makedirs(AUDIO, exist_ok=True)
    ids = []
    with tempfile.TemporaryDirectory() as tmp:
        wav = os.path.join(tmp, "w.wav")
        for w in load_words():
            q = make_query(synth, w, style_id)
            q.speed_scale = SPEED
            with open(wav, "wb") as f:
                f.write(synth.synthesis(q, style_id))
            encode(wav, os.path.join(AUDIO, w["id"] + ".mp3"))
            ids.append(w["id"])
            print("  %s.mp3  <-  %s" % (w["id"], w["text"]))
    with open(os.path.join(AUDIO, "manifest.json"), "w") as f:
        json.dump(ids, f, indent=0)
        f.write("\n")
    print("\nGenerated %d clips (VOICEVOX:%s) -> %s" % (len(ids), SPEAKER, AUDIO))


if __name__ == "__main__":
    main()
