# Lay the cards over Peter's room, dissolve morning into night on the flask, add the captions, make the mp4.
#   python blender/arms/composite.py capture      (the camera, cards and flask each frame, from the card passes' logs)
#   python blender/arms/composite.py [F ...]      (all frames, or just the frames given, into out/arms/frames)
import json, os, re, subprocess, sys
import numpy as np
from PIL import Image

O = "out/arms"
P = f"{O}/passes"
C = json.load(open("src/data/arms.timeline.json"))["cues"]
D, FADE = C["want"] + 30, 8
SHOTS = {"morning": (0, D + FADE), "night": (D, C["turn"] - 1)}


def capture():
    cap = {"cams": {}, "cards": {}, "props": {}}
    for shot in SHOTS:
        out = {"CAM": {}, "CARD": {}, "PROP": {}}
        for line in open(f"{P}/{shot}-cards.log", encoding="utf-8", errors="ignore"):
            m = re.search(r"CAP(CAM|CARD|PROP) (\{.*\})", re.sub(r"\x1b\[[0-9;]*m", "", line))
            if not m:
                continue
            d = json.loads(m.group(2))
            if m.group(1) == "CARD":
                lst = out["CARD"].setdefault(d["F"], [])
                if not any(c["who"] == d["who"] for c in lst):
                    lst.append(d)
            else:
                out[m.group(1)][d["F"]] = d
        cap["cams"][shot], cap["cards"][shot], cap["props"][shot] = out["CAM"], out["CARD"], out["PROP"]
        print(shot, len(out["CAM"]), "cams", len(out["CARD"]), "cards", len(out["PROP"]), "props")
    json.dump(cap, open(f"{O}/capture.json", "w"))


def load(path, mode="RGB"):
    return np.asarray(Image.open(path).convert(mode), np.float32) / 255


def frame(shot, F):
    bg = load(f"{O}/blender/{shot}/{F:04d}.png")
    fg = load(f"{P}/{shot}-cards/element-{F:03d}.png")
    a = load(f"{P}/{shot}-spidey/element-{F:03d}.png", "L")[..., None]
    return np.clip(bg * (1 - a) + fg * a, 0, 1)


def one(F):
    live = [s for s, (a, b) in SHOTS.items() if a <= F <= b and (s != "morning" or F < D + FADE)]
    img = frame(live[0], F)
    if len(live) > 1:
        op = 0.5 - 0.5 * np.cos(np.pi * min(1, max(0, (F - D) / FADE)))
        img = img * (1 - op) + frame(live[1], F) * op
    out = Image.fromarray((img * 255 + 0.5).astype(np.uint8))
    caps = Image.open(f"{P}/caps/element-{F:03d}.png").convert("RGBA")
    out.paste(caps, (0, 0), caps)
    out.save(f"{O}/frames/{F:04d}.png")
    return out


def main(fs):
    os.makedirs(f"{O}/frames", exist_ok=True)
    for F in fs or range(0, C["turn"]):
        one(F)
    if not fs:
        subprocess.run(["ffmpeg", "-y", "-loglevel", "error", "-framerate", "30", "-i", f"{O}/frames/%04d.png", "-c:v", "libx264", "-crf", "18", "-pix_fmt", "yuv420p", f"{O}/six-arms-test.mp4"], check=True)
    print("ok")


if __name__ == "__main__":
    capture() if "capture" in sys.argv else main([int(x) for x in sys.argv[1:]])
