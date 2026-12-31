"""A short edit without a voice out of a film's own frames: two halves with one caption each, cut on the beat, the switch on the bar where the band comes back.
(lessons.md, "A third channel on the same film ...".)

    SHOTS=vshots python scripts/edit_cut.py <folder that holds fr/####.png> <out.mp4> [--sheet sheet.jpg]

CUTS: (first frame here, first film frame, film frames per frame). A cut runs until the next one starts. Checked below: a cut never runs on into another shot."""
import os, subprocess, sys
from functools import partial
from multiprocessing import Pool
import numpy as np
from PIL import Image, ImageDraw
import spider_cut_comp as Z
K = Z.K

FPS, BAR, FIRST = 30, 240 / 95, .022          # "Basic Implosion": seconds a bar, where bar 0 starts in the file
FROM, BARS = 45, 6                            # bars 45 to 47 are thin, 48 is the whole band
DROP, END = round(3 * BAR * FPS), round(BARS * BAR * FPS)
BEAT = BAR / 4 * FPS
CUTS = [(0, 0, 1), (19, 27, 1), (38, 51, 1), (55, 68, 1), (75, 88, 1), (83, 214, 1), (121, 253, 1), (154, 517, .9), (177, 379, .72), (193, 541, 1), (205, 553, .68),
        (227, 568, 1), (235, 587, 1), (255, 607, 1), (274, 626, 1), (296, 823, 1), (316, 874, 1), (337, 895, 1), (360, 918, 1), (378, 671, .95), (401, 936, 1), (424, 960, 1), (437, 973, .66)]
WORDS = [(0, DROP, "REGULAR", (255, 255, 255)), (DROP, END, "COSMIC", (120, 205, 255))]
HITS = [("field_hit", 0, -4), ("jab_b", 20, -9), ("jab_c", 27, -9), ("palm_blast", 41, -5), ("snow_slide", 58, -9), ("ham_2", 90, -10), ("ham_4", 103, -9), ("flick", 132, -5), ("shout_wave", 162, -9), ("cosmic_on", 221, -7), ("uppercut", 246, -3),
        ("knuckle_a", 303, -9), ("glass_cracks", 321, -8), ("machine_blows", 341, -3), ("pipe_clank", 369, -8), ("fists_meet", 436, -4)]


def film_frame(i):
    a, f, v = next(c for c in reversed(CUTS) if c[0] <= i)
    return f + (i - a) * v


def pulse(i):
    """The picture jumps in a little on each beat and falls back: small in the first half, more after the switch."""
    d = i % BEAT
    return 1 + (.022 if i < DROP else .045) * np.exp(-d / 3.2) + (.10 * np.exp(-(i - DROP) / 3) if 0 <= i - DROP < 14 else 0)


def zoom(im, k):
    w, h = im.width / k, im.height / k
    x, y = (im.width - w) / 2, (im.height - h) * .42
    return im.transform(im.size, Image.AFFINE, (w / im.width, 0, x, 0, h / im.height, y), Image.BICUBIC)


def words(im, i):
    dr = ImageDraw.Draw(im)
    a, _, top, col = next(w for w in WORDS if w[0] <= i < w[1])
    k = Z.spring((i - a) / 30) if a else 1.0
    for text, y, size, c in ((top, .722, 140, col), ("SPIDER-MAN:", .784, 104, (255, 255, 255))):
        s = int(size * k)
        dr.text((K.W / 2, int(K.H * y) + 7), text, font=Z.font(s), fill=(0, 0, 0), stroke_width=s // 9, stroke_fill=(0, 0, 0), anchor="mm")
        dr.text((K.W / 2, int(K.H * y)), text, font=Z.font(s), fill=c, stroke_width=s // 11, stroke_fill=(0, 0, 0), anchor="mm")
    return im


def frame(d, i):
    f = int(film_frame(i))
    im = zoom(Z.picture(d, f), pulse(i))
    if Z.SL.CUT["hk3"] <= f < Z.SL.CUT["fn1"]:  # (the Hulk hangs head down there, right where the words are: the picture goes up a little)
        w, h = round(K.W / 1.08), round(K.H / 1.08)
        im = im.crop(((K.W - w) // 2, K.H - h, (K.W - w) // 2 + w, K.H)).resize((K.W, K.H), Image.LANCZOS)
    return words(im, i)  # (a slowed cut repeats frames: two blended ones are a ghost)


def sound(out):
    au = os.path.join(K.ROOT, "public", "audio")
    L, drop = END / FPS, DROP / FPS
    ins, fc = ["-ss", f"{FIRST + FROM * BAR:.4f}", "-t", f"{L:.4f}", "-i", os.path.join(au, "spidermandoom", "basic-implosion.mp3")], []
    # the thin half a little further away, a fifth of a second of nothing, and the band is there
    fc.append(f"[0:a]aresample=48000,asplit[a][b];[a]atrim=0:{drop - .2:.4f},lowpass=f=3200,volume=-5dB,afade=t=out:st={drop - .24:.4f}:d=0.04[p];"
              f"[b]atrim=start={drop:.4f},asetpts=PTS-STARTPTS,volume=-3dB,adelay={drop * 1000:.0f}:all=1[q]")
    for n, (name, f, db) in enumerate(HITS):
        ins += ["-i", os.path.join(au, "spidervsdoom", name + ".wav")]
        fc.append(f"[{n + 1}:a]aresample=48000,aformat=channel_layouts=stereo,volume={db}dB,adelay={f / FPS * 1000:.0f}:all=1[h{n}]")
    fc.append("[p][q]" + "".join(f"[h{n}]" for n in range(len(HITS))) + f"amix=inputs={len(HITS) + 2}:normalize=0:duration=longest,atrim=0:{L:.4f},alimiter=limit=0.84:level=0[o]")
    subprocess.run(["ffmpeg", "-y", "-v", "error", *ins, "-filter_complex", ";".join(fc), "-map", "[o]", "-ac", "2", "-ar", "48000", out], check=True)


if __name__ == "__main__":
    d, out = sys.argv[1:3]
    assert CUTS[0][0] == 0 and all(a[0] < b[0] for a, b in zip(CUTS, CUTS[1:]))
    for (a, f, v), (z, *_ ) in zip(CUTS, CUTS[1:] + [(END,)]):
        last = int(f + (z - a - 1) * v)
        s = next(s for s in Z.SL.SHOTS if s["a"] <= f < s["b"])
        assert last < s["b"], f"cut at {a}: film frame {last} is past the end of {s['n']} ({s['b']})"
    wav = os.path.splitext(out)[0] + ".wav"
    sound(wav)
    p = subprocess.Popen(["ffmpeg", "-y", "-v", "error", "-f", "rawvideo", "-pix_fmt", "rgb24", "-s", f"{K.W}x{K.H}", "-r", "30", "-i", "-", "-i", wav, "-c:v", "libx264", "-crf", "18", "-preset", "medium", "-pix_fmt", "yuv420p",
                          "-c:a", "aac", "-b:a", "256k", "-movflags", "+faststart", out], stdin=subprocess.PIPE)
    small = []
    for i, im in enumerate(Pool(6).imap(partial(frame, d), range(END))):
        p.stdin.write(im.tobytes())
        if i % 9 == 0:
            small.append(im.resize((180, 320)))
    p.stdin.close(); assert p.wait() == 0
    if "--sheet" in sys.argv:
        sh = Image.new("RGB", (13 * 180, -(-len(small) // 13) * 320))
        for i, im in enumerate(small):
            sh.paste(im, (i % 13 * 180, i // 13 * 320))
        sh.save(sys.argv[sys.argv.index("--sheet") + 1], quality=88)
    print("EDIT", END, "frames", round(END / FPS, 2), "s, the switch at", round(DROP / FPS, 2))
