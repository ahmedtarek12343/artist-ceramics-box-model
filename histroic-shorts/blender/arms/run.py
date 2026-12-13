# The six-arms Short, start to finish, at the quality the round needs (the owner's notes rounds use "low").
#   python blender/arms/run.py <out dir> <low|preview|final> [passes] [capture] [blender] [composite] [--shots s01,s05]
# Shot frame ranges come from src/data/arms.layout.json (cue + offset) and the cue file: nothing is typed in here.
# Everything runs one at a time (one render at once).
import glob, json, os, re, subprocess, sys, time
import numpy as np
from PIL import Image

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), "..", ".."))
os.chdir(ROOT)
OUT = sys.argv[1]
Q = sys.argv[2]
STEPS = [a for a in sys.argv[3:] if not a.startswith("--")] or ["passes", "capture", "blender", "composite"]
ONLY = next((a.split("=", 1)[1].split(",") for a in sys.argv if a.startswith("--shots=")), None)
SCALE = 0.5 if Q == "low" else 1.0
BLENDER = "C:/Program Files/Blender Foundation/Blender 5.3/blender.exe"
NPX = "npx.cmd" if os.name == "nt" else "npx"

LAY = json.load(open("src/data/arms.layout.json"))
CUES = {"zero": 0, **json.load(open("src/data/arms.timeline.json"))["cues"]}
FADE = 8
SHOTS = LAY["shots"]
FROM = [CUES[s["from"][0]] + s["from"][1] for s in SHOTS]
END = CUES["end"]
TO = [(FROM[i + 1] + (FADE if SHOTS[i + 1].get("via") else 0)) if i + 1 < len(SHOTS) else END for i in range(len(SHOTS))]
P = f"{OUT}/passes"


def remotion(name, f0, f1, props):
    os.makedirs(P, exist_ok=True)
    cmd = [NPX, "remotion", "render", "src/index.ts", "SpideyArms", f"{P}/{name}", "--sequence", "--image-format=png", f"--frames={f0}-{f1}", f"--scale={SCALE}", f"--props={json.dumps(props)}", "--log=verbose"]
    for attempt in range(3):  # Windows sometimes runs out of sockets (ERR_NO_BUFFER_SPACE) after many renders: retry
        with open(f"{P}/{name}.log", "w", encoding="utf-8") as log:
            if subprocess.run(cmd, stdout=log, stderr=subprocess.STDOUT).returncode == 0:
                break
        time.sleep(20)
    else:
        raise SystemExit(f"remotion failed 3 times: {name}")
    print("done", name, flush=True)


def frames_of(d):
    """{frame: path} for a Remotion sequence folder (its names are padded to the range's digits)."""
    return {int(re.search(r"(\d+)\.png$", p).group(1)): p for p in glob.glob(f"{d}/*.png")}


def cast_of(i):
    who = set()
    for line in open(f"{P}/{SHOTS[i]['id']}-cards.log", encoding="utf-8", errors="ignore"):
        m = re.search(r"CAPCARD (\{.*\})", re.sub(r"\x1b\[[0-9;]*m", "", line))
        if m:
            who.add(json.loads(m.group(1))["who"])
    return sorted(who)


def passes():
    for i, s in enumerate(SHOTS):
        if ONLY and s["id"] not in ONLY:
            continue
        remotion(f"{s['id']}-cards", FROM[i], TO[i] - 1, {"layer": "cards", "only": i, "capture": True})
        for who in cast_of(i):
            remotion(f"{s['id']}-{who}", FROM[i], TO[i] - 1, {"layer": f"matte-{who}", "only": i})
    if not ONLY:
        remotion("caps", 0, END - 1, {"layer": "caps"})


def capture():
    cap = {"cams": {}, "cards": {}, "props": {}}
    for s in SHOTS:
        out = {"CAM": {}, "CARD": {}, "PROP": {}}
        if not os.path.exists(f"{P}/{s['id']}-cards.log"):
            continue
        for line in open(f"{P}/{s['id']}-cards.log", encoding="utf-8", errors="ignore"):
            m = re.search(r"CAP(CAM|CARD|PROP) (\{.*\})", re.sub(r"\x1b\[[0-9;]*m", "", line))
            if not m:
                continue
            d = json.loads(m.group(2))
            if m.group(1) == "CARD":
                lst = out["CARD"].setdefault(d["F"], [])
                if not any(c["who"] == d["who"] for c in lst):
                    lst.append(d)
            else:
                out[m.group(1)].setdefault(d["F"], {}).update(d)
        cap["cams"][s["id"]], cap["cards"][s["id"]], cap["props"][s["id"]] = out["CAM"], out["CARD"], out["PROP"]
    json.dump(cap, open(f"{OUT}/capture.json", "w"))
    print("capture", {k: len(v) for k, v in cap["cams"].items()}, flush=True)


def blender():
    # each mask folder must be named <shot>-<who> with plain frame-numbered files for the shadow casters
    for i, s in enumerate(SHOTS):
        if ONLY and s["id"] not in ONLY:
            continue
        for who in cast_of(i):
            src = frames_of(f"{P}/{s['id']}-{who}")
            dst = f"{OUT}/mattes/{s['id']}-{who}"
            os.makedirs(dst, exist_ok=True)
            for F, p in src.items():
                q = f"{dst}/{F:04d}.png"
                if not os.path.exists(q):
                    Image.open(p).convert("L").save(q)
        cmd = [BLENDER, "-b", "-P", f"blender/arms/{s['set']}.py", "--", s["id"], f"{OUT}/capture.json", f"{OUT}/mattes", f"{OUT}/blender", Q, str(FROM[i]), str(TO[i] - 1)]
        with open(f"{OUT}/blender-{s['id']}.log", "w", encoding="utf-8") as log:
            subprocess.run(cmd, stdout=log, stderr=subprocess.STDOUT, check=True)
        print("blender", s["id"], flush=True)


def load(path, mode="RGB"):
    return np.asarray(Image.open(path).convert(mode), np.float32) / 255


def shot_frame(i, F):
    sid = SHOTS[i]["id"]
    bg = load(f"{OUT}/blender/{sid}/{F:04d}.png")
    fg = load(frames_of(f"{P}/{sid}-cards")[F])
    a = None
    for who in cast_of(i):
        m = load(frames_of(f"{P}/{sid}-{who}")[F], "L")[..., None]
        a = m if a is None else np.maximum(a, m)
    if a is None:
        return bg
    if bg.shape != fg.shape:
        bg = np.asarray(Image.fromarray((bg * 255).astype(np.uint8)).resize((fg.shape[1], fg.shape[0])), np.float32) / 255
    return np.clip(bg * (1 - a) + fg * a, 0, 1)


def composite():
    os.makedirs(f"{OUT}/frames", exist_ok=True)
    caps = frames_of(f"{P}/caps")
    for F in range(0, END):
        img = None
        for i in range(len(SHOTS)):
            if not (FROM[i] <= F < TO[i]):
                continue
            x = shot_frame(i, F)
            op = 0.5 - 0.5 * np.cos(np.pi * min(1, (F - FROM[i]) / FADE)) if SHOTS[i].get("via") and img is not None else 1.0
            img = x if img is None else img * (1 - op) + x * op
        out = Image.fromarray((img * 255 + 0.5).astype(np.uint8))
        c = Image.open(caps[F]).convert("RGBA")
        out.paste(c, (0, 0), c)
        out.save(f"{OUT}/frames/{F:04d}.png")
    subprocess.run(["ffmpeg", "-y", "-loglevel", "error", "-framerate", "30", "-i", f"{OUT}/frames/%04d.png", "-c:v", "libx264", "-crf", "20", "-pix_fmt", "yuv420p", f"{OUT}/six-arms-{Q}.mp4"], check=True)
    print("video", f"{OUT}/six-arms-{Q}.mp4", flush=True)


if __name__ == "__main__":
    print("shots", list(zip([s["id"] for s in SHOTS], FROM, TO)), flush=True)
    for step in STEPS:
        globals()[step]()
