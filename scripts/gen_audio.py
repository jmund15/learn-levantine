"""Generate MP3s for every Arabic string in content/ using edge-tts.

Walks every JSON file under content/, collects each string stored under an
"ar" key (any depth), and writes normal + slow MP3s to public/audio/.
Writes src/audio_manifest.json: {arabic_text: {"normal": file, "slow": file}}.
Existing files are reused, so reruns only fetch new or changed text.

Usage: python scripts/gen_audio.py [--prune]
  --prune  delete MP3s no content string uses anymore
Voice and rates come from content/config.json.
"""

import asyncio
import hashlib
import json
import sys
from pathlib import Path

import edge_tts

ROOT = Path(__file__).resolve().parent.parent
CONTENT = ROOT / "content"
AUDIO = ROOT / "public" / "audio"
MANIFEST = ROOT / "src" / "audio_manifest.json"
CONCURRENCY = 4
RETRIES = 3


def load_config():
    cfg = json.loads((CONTENT / "config.json").read_text(encoding="utf-8"))
    return cfg["voice"], cfg.get("normalRate", "-10%"), cfg.get("slowRate", "-40%")


def collect(node, out):
    if isinstance(node, dict):
        for k, v in node.items():
            if k == "ar" and isinstance(v, str) and v.strip():
                out.add(v.strip())
            else:
                collect(v, out)
    elif isinstance(node, list):
        for v in node:
            collect(v, out)


def file_name(text, voice, rate):
    h = hashlib.sha1(f"{voice}|{rate}|{text}".encode("utf-8")).hexdigest()[:16]
    return f"{h}.mp3"


async def synth(sem, text, voice, rate, path):
    async with sem:
        for attempt in range(1, RETRIES + 1):
            try:
                tmp = path.with_suffix(".part")
                await edge_tts.Communicate(text, voice, rate=rate).save(str(tmp))
                if tmp.stat().st_size == 0:
                    raise RuntimeError("empty audio")
                tmp.replace(path)
                return None
            except Exception as e:
                if attempt == RETRIES:
                    return f"{text!r}: {e}"
                await asyncio.sleep(2 * attempt)


async def main():
    prune = "--prune" in sys.argv
    voice, normal, slow = load_config()
    texts = set()
    for f in sorted(CONTENT.rglob("*.json")):
        if f.name == "config.json":
            continue
        collect(json.loads(f.read_text(encoding="utf-8")), texts)

    AUDIO.mkdir(parents=True, exist_ok=True)
    manifest, jobs = {}, []
    sem = asyncio.Semaphore(CONCURRENCY)
    for text in sorted(texts):
        entry = {}
        for key, rate in (("normal", normal), ("slow", slow)):
            name = file_name(text, voice, rate)
            entry[key] = name
            path = AUDIO / name
            if not path.exists():
                jobs.append(synth(sem, text, voice, rate, path))
        manifest[text] = entry

    errors = [e for e in await asyncio.gather(*jobs) if e]
    for text in list(manifest):
        if not all((AUDIO / n).exists() for n in manifest[text].values()):
            del manifest[text]

    MANIFEST.write_text(json.dumps(manifest, ensure_ascii=False, indent=1, sort_keys=True) + "\n",
                        encoding="utf-8", newline="\n")

    pruned = 0
    if prune:
        used = {n for e in manifest.values() for n in e.values()}
        for p in AUDIO.glob("*.mp3"):
            if p.name not in used:
                p.unlink()
                pruned += 1

    print(f"voice={voice} strings={len(texts)} generated={len(jobs) - len(errors)} "
          f"failed={len(errors)} pruned={pruned}")
    for e in errors:
        print("FAILED", e)
    sys.exit(1 if errors else 0)


if __name__ == "__main__":
    asyncio.run(main())
