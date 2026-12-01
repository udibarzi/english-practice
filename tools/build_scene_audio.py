"""
Recordings for the scenes -> audio/scenes/<voice>-<slug>.mp3
The other speaker uses the scene's voice. The player's lines are recorded twice:
f-<slug>.mp3 (a girl's voice) and m-<slug>.mp3 (a boy's voice).

    ~/.cache/explain-skill/venv/bin/python -I tools/build_scene_audio.py
"""
import json, os, re, subprocess, sys, tempfile

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
OUT = os.path.join(ROOT, "audio", "scenes")
MODEL_DIR = os.environ.get("KOKORO_DIR", os.path.expanduser("~/.cache/explain-skill/models/kokoro"))


def slug(en):
    """MUST match WM.slug() in js/engine.js."""
    s = re.sub(r"[’']", "", en.lower())
    return re.sub(r"[^a-z0-9]+", "-", s).strip("-")[:60]


def main():
    data = json.load(open(os.path.join(ROOT, "data", "scenes.json"), encoding="utf-8"))
    todo = {}
    for sc in data["scenes"]:
        for l in sc["lines"]:
            if l["w"] == "A":
                todo[sc["cast"]["A"]["voice"] + "-" + slug(l["en"])] = (sc["cast"]["A"]["voice"], l["en"])
            else:
                for k, v in data["voices"].items():
                    todo[k + "-" + slug(l["en"])] = (v, l["en"])
    os.makedirs(OUT, exist_ok=True)
    if "--force" not in sys.argv:
        todo = {n: t for n, t in todo.items() if not os.path.exists(os.path.join(OUT, n + ".mp3"))}
    print(len(todo), "to generate")
    if not todo:
        return
    import soundfile as sf
    from kokoro_onnx import Kokoro
    kokoro = Kokoro(os.path.join(MODEL_DIR, "kokoro-v1.0.int8.onnx"), os.path.join(MODEL_DIR, "voices-v1.0.bin"))
    with tempfile.TemporaryDirectory() as tmp:
        for i, (name, (voice, text)) in enumerate(sorted(todo.items()), 1):
            samples, sr = kokoro.create(text, voice=voice, speed=0.95, lang="en-us")
            wav = os.path.join(tmp, name + ".wav")
            sf.write(wav, samples, sr)
            subprocess.run(["ffmpeg", "-loglevel", "error", "-y", "-i", wav, "-ac", "1", "-b:a", "48k", os.path.join(OUT, name + ".mp3")], check=True)
            if i % 40 == 0:
                print(" ", i)


if __name__ == "__main__":
    main()
