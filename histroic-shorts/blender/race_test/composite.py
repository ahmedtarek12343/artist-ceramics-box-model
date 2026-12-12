# Lay the Remotion cards over the Blender world, dissolve the two shots like the video does, add the captions,
# and put the current version beside it.   python blender/race_test/composite.py
import json, os, re, subprocess
import numpy as np
from PIL import Image, ImageDraw, ImageFont

O = "out/blender/race_test"
P = f"{O}/passes"
SHOTS = {"storm": (152, 177), "city": (170, 215)}
DISSOLVE, FADE = 170, 8  # C.first, the video's 8-frame dissolve
F0, F1 = 152, 215


def capture():
    """The camera and the cards each frame, from the card passes' logs."""
    cap = {"cams": {}, "cards": {}}
    for shot in SHOTS:
        cams, cards = {}, {}
        for line in open(f"{P}/{shot}-cards.log", encoding="utf-8", errors="ignore"):
            m = re.search(r"CAP(CAM|CARD) (\{.*\})", line)
            if not m:
                continue
            d = json.loads(re.sub(r"\x1b\[[0-9;]*m", "", m.group(2)).split("\x1b")[0])
            if m.group(1) == "CAM":
                cams[d["F"]] = d
            else:
                lst = cards.setdefault(d["F"], [])
                if not any(c["who"] == d["who"] for c in lst):
                    lst.append(d)
        cap["cams"][shot], cap["cards"][shot] = cams, cards
    json.dump(cap, open(f"{O}/capture.json", "w"))
    return cap


def load(path, mode="RGB"):
    return np.asarray(Image.open(path).convert(mode), np.float32) / 255


def frame(shot, F):
    bg = load(f"{O}/{shot}/{F:04d}.png")
    fg = load(f"{P}/{shot}-cards/element-{F}.png")
    a = np.maximum(load(f"{P}/{shot}-superman/element-{F}.png", "L"), load(f"{P}/{shot}-flash/element-{F}.png", "L"))[..., None]
    lift = np.median(fg[:40, :40].reshape(-1, 3), axis=0)  # the grade lifts the empty black; take it back off
    glow = np.clip(fg - lift, 0, 1) * (1 - a)  # bolts and streaks drawn beside the cards add on top
    return np.clip(bg * (1 - a) + fg * a + glow, 0, 1)


def main():
    if not os.path.exists(f"{O}/capture.json"):
        capture()
    os.makedirs(f"{O}/blender_frames", exist_ok=True)
    os.makedirs(f"{O}/side", exist_ok=True)
    try:
        font = ImageFont.truetype("C:/Windows/Fonts/arialbd.ttf", 54)
    except OSError:
        font = ImageFont.load_default()
    for F in range(F0, F1 + 1):
        live = [s for s, (a, b) in SHOTS.items() if a <= F <= b and (s != "storm" or F < DISSOLVE + FADE)]
        img = frame(live[0], F)
        if len(live) > 1:
            op = 0.5 - 0.5 * np.cos(np.pi * min(1, max(0, (F - DISSOLVE) / FADE)))
            img = img * (1 - op) + frame(live[1], F) * op
        out = Image.fromarray((img * 255 + 0.5).astype(np.uint8))
        caps = Image.open(f"{P}/caps/element-{F}.png").convert("RGBA")
        out.paste(caps, (0, 0), caps)
        out.save(f"{O}/blender_frames/{F:04d}.png")
        cur = Image.open(f"{P}/current/element-{F}.png").convert("RGB")
        side = Image.new("RGB", (2160, 1920))
        side.paste(cur, (0, 0))
        side.paste(out, (1080, 0))
        d = ImageDraw.Draw(side)
        for x, t in ((40, "NOW (three.js)"), (1120, "BLENDER TEST")):
            d.text((x, 40), t, font=font, fill="white", stroke_width=5, stroke_fill="black")
        side.save(f"{O}/side/{F:04d}.png")
    t0 = F0 / 30
    for name, src, scale in (("blender-test", "blender_frames", None), ("side-by-side", "side", "1620:1440")):
        cmd = ["ffmpeg", "-y", "-loglevel", "error", "-framerate", "30", "-start_number", str(F0), "-i", f"{O}/{src}/%04d.png", "-ss", f"{t0:.4f}", "-t", f"{(F1 - F0 + 1) / 30:.4f}", "-i", "public/audio/race/mix.wav"]
        cmd += ["-map", "0:v", "-map", "1:a", "-c:v", "libx264", "-crf", "18", "-pix_fmt", "yuv420p", "-c:a", "aac", "-shortest"]
        if scale:
            cmd += ["-vf", f"scale={scale}"]
        subprocess.run(cmd + [f"{O}/{name}.mp4"], check=True)
    print("ok")


if __name__ == "__main__":
    import sys
    capture() if "capture" in sys.argv else main()
