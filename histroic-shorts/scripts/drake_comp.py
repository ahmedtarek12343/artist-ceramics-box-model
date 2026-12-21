"""Put the Drake Short together: the same composer as the Hal film (scripts/hal_comp.py), with this film's takes.

    python scripts/drake_comp.py <frames dir> <out.mp4> [--sheet sheet.jpg] [--crf n]

<frames dir> holds tomb/, cut/, land/, hall/ and mound/ (####.png, from blender/arms/v4_stills.py)."""
import os, sys
import numpy as np
from PIL import Image, ImageChops

sys.path[:0] = [os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "blender", "drake")]
import hal_comp as K
import shots

K.T, K.C = shots.T, shots.C
K.SHOTS = [(k, s, a, b) for k, (s, a, b) in shots.SHOTS.items()]
K.CH = K.chunks()
K.MIX = os.path.join(shots.ROOT, "public", "audio", "drake", "mix.wav")
plain = K.picture


def picture(d, f):
    """The film's look; the stretch that is only an old story (shots.STORY) in amber, like an old picture of itself."""
    img = plain(d, f)
    if shots.J_DE <= f <= shots.J_DE + shots.WHIP:  # up out of the black hall into the night: the brighter of the two, so the whip never goes black
        img = K.grade(ImageChops.lighter(K.load(d, "hall", f), K.load(d, "mound", f))).resize((K.W, K.H), Image.LANCZOS)
    a, b = shots.STORY
    k = min(1.0, max(0.0, (f - a + 1) / 9)) * (f < b)
    if not k:
        return img
    v = np.asarray(img, np.float32) / 255
    lum = v @ np.float32((0.35, 0.5, 0.15))
    lum = np.clip(1.12 * lum + 0.04, 0, 1)
    tone = np.stack([np.interp(lum, (0, 0.3, 0.65, 1), c) for c in ((0.09, 0.50, 0.93, 1.0), (0.045, 0.27, 0.66, 0.93), (0.02, 0.09, 0.30, 0.72))], 2)
    return Image.fromarray((np.clip(v + 0.78 * k * (tone - v), 0, 1) * 255).astype(np.uint8))


K.picture = picture
if __name__ == "__main__":
    K.main()
