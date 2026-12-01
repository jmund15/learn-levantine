"""Check the TTS audio with speech recognition (Whisper large-v3).

For every Arabic string in content/, transcribe its normal-speed clip and compare the transcript with
the written text (character error rate after normalizing spelling: no tashkeel, hamza forms unified,
ة/ه and ى/ي merged). High error means the voice probably skipped, swallowed or misread something.

  python scripts/audit_audio.py                      # audit the configured voice's clips in public/audio
  python scripts/audit_audio.py --voice ar-SY-LaithNeural   # synthesize + audit another voice
                                                     #   (clips cached in .tools/audit/<voice>/)
  python scripts/audit_audio.py --engine ctc          # character-level wav2vec2 instead of Whisper

Engines: "whisper" (large-v3) is a strong listener but biased toward real words and invents text on very short
clips. "ctc" (wav2vec2 XLSR Arabic, no language model) writes the letters it hears, so a dropped or swallowed
syllable shows up as missing letters. Use both; listen to the worst.

Writes .tools/audit/<voice>[.ctc].json. Needs a venv with faster-whisper, torch, transformers (NOTES.md).
"""

import asyncio
import json
import os
import re
import subprocess
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(ROOT / "scripts"))
from gen_audio import AUDIO, CONTENT, collect, file_name, load_config, synth  # noqa: E402

OUT = ROOT / ".tools" / "audit"

TASHKEEL = re.compile(r"[ً-ْٰـ]")
PUNCT = re.compile(r"[^ء-ي ]")


def norm(s):
    s = TASHKEEL.sub("", s)
    s = re.sub("[أإآٱ]", "ا", s).replace("ة", "ه").replace("ى", "ي").replace("ؤ", "و").replace("ئ", "ي")
    s = PUNCT.sub(" ", s)
    return re.sub(r"\s+", " ", s).strip()


def lev(a, b):
    prev = list(range(len(b) + 1))
    for i, ca in enumerate(a, 1):
        cur = [i]
        for j, cb in enumerate(b, 1):
            cur.append(min(prev[j] + 1, cur[j - 1] + 1, prev[j - 1] + (ca != cb)))
        prev = cur
    return prev[-1]


def texts():
    out = set()
    for f in sorted(CONTENT.rglob("*.json")):
        if f.name != "config.json":
            collect(json.loads(f.read_text(encoding="utf-8")), out)
    return sorted(out)


def load(path):
    import numpy as np

    raw = subprocess.run(["ffmpeg", "-v", "error", "-i", str(path), "-f", "s16le", "-ac", "1", "-ar", "16000", "-"],
                         capture_output=True, check=True).stdout
    return np.frombuffer(raw, np.int16).astype(np.float32) / 32768


def cuda_dlls():
    site = Path(sys.prefix) / "Lib" / "site-packages" / "nvidia"
    for d in ("cublas", "cudnn", "cuda_nvrtc"):
        p = site / d / "bin"
        if p.exists():
            os.add_dll_directory(str(p))
            os.environ["PATH"] = str(p) + os.pathsep + os.environ["PATH"]


async def ensure_clips(items, voice, rate, folder):
    folder.mkdir(parents=True, exist_ok=True)
    sem = asyncio.Semaphore(4)
    jobs = [synth(sem, t, voice, rate, folder / file_name(t, voice, rate))
            for t in items if not (folder / file_name(t, voice, rate)).exists()]
    errs = [e for e in await asyncio.gather(*jobs) if e]
    if errs:
        print("synthesis failed:", *errs, sep="\n  ")


def whisper_listener():
    cuda_dlls()
    from faster_whisper import WhisperModel

    model = WhisperModel("large-v3", device="cuda", compute_type="float16")

    def hear(audio):
        segs, _ = model.transcribe(audio, language="ar", beam_size=5, vad_filter=False,
                                   condition_on_previous_text=False)
        return "".join(s.text for s in segs).strip()

    return hear


def ctc_listener():
    import torch
    from transformers import Wav2Vec2ForCTC, Wav2Vec2Processor

    name = "jonatasgrosman/wav2vec2-large-xlsr-53-arabic"
    proc = Wav2Vec2Processor.from_pretrained(name)
    model = Wav2Vec2ForCTC.from_pretrained(name).to("cuda").eval()

    def hear(audio):
        inputs = proc(audio, sampling_rate=16000, return_tensors="pt")
        with torch.no_grad():
            logits = model(inputs.input_values.to("cuda")).logits
        return proc.batch_decode(logits.argmax(-1))[0].strip()

    return hear


def main():
    cfg_voice, normal, _ = load_config()
    voice = sys.argv[sys.argv.index("--voice") + 1] if "--voice" in sys.argv else cfg_voice
    items = texts()
    folder = AUDIO if voice == cfg_voice else OUT / voice
    if voice != cfg_voice:
        asyncio.run(ensure_clips(items, voice, normal, folder))

    engine = sys.argv[sys.argv.index("--engine") + 1] if "--engine" in sys.argv else "whisper"
    hear = ctc_listener() if engine == "ctc" else whisper_listener()
    rows = []
    for i, t in enumerate(items):
        path = folder / file_name(t, voice, normal)
        if not path.exists():
            continue
        heard = hear(load(path))
        a, b = norm(t), norm(heard)
        cer = lev(a, b) / max(len(a), 1)
        rows.append({"ar": t, "heard": heard, "cer": round(cer, 3)})
        if i % 100 == 0:
            print(f"{i}/{len(items)}", flush=True)

    rows.sort(key=lambda r: -r["cer"])
    OUT.mkdir(parents=True, exist_ok=True)
    suffix = ".ctc" if engine == "ctc" else ""
    (OUT / f"{voice}{suffix}.json").write_text(json.dumps(rows, ensure_ascii=False, indent=1), encoding="utf-8")
    n = len(rows)
    mean = sum(r["cer"] for r in rows) / max(n, 1)
    exact = sum(r["cer"] == 0 for r in rows)
    bad = sum(r["cer"] >= 0.34 for r in rows)
    print(f"engine={engine} voice={voice} clips={n} mean_cer={mean:.3f} exact={exact} bad(>=0.34)={bad}")


if __name__ == "__main__":
    main()
