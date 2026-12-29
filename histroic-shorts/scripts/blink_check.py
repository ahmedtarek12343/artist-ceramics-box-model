"""What blinks for one frame, with the camera's and people's movement taken off (flicker_check.py cannot tell a fast camera from a flicker).
The frame before and the frame after are moved onto this one by optical flow; a pixel counts when it is brighter than both, or darker than both.
  python scripts/blink_check.py <frames dir> <out dir> <shot list json, or first-last ...>
Prints the worst frames of each shot, biggest blinking patch first, and saves <out dir>/<shot>.jpg: before / this / after with the patch ringed."""
import json, os, sys
import cv2
import numpy as np

W, H, HOT = 360, 640, 26


def load(d, f):
    im = cv2.imread(os.path.join(d, f"{f:04d}.png"))
    return None if im is None else cv2.resize(im, (W, H), interpolation=cv2.INTER_AREA)


def warp(src, src_g, dst_g):
    fl = cv2.calcOpticalFlowFarneback(dst_g, src_g, None, 0.5, 5, 25, 4, 7, 1.5, 0)
    gx, gy = np.meshgrid(np.arange(W, dtype=np.float32), np.arange(H, dtype=np.float32))
    return cv2.remap(src, gx + fl[..., 0], gy + fl[..., 1], cv2.INTER_LINEAR, borderMode=cv2.BORDER_REPLICATE)


def blink(a, b, c):
    """How much b sticks out of BOTH neighbours, the least of the two, smoothed over 5 px (one pixel of noise is not a blink)."""
    ga, gb, gc = (cv2.cvtColor(x, cv2.COLOR_BGR2GRAY) for x in (a, b, c))
    f = lambda x: cv2.GaussianBlur(x, (5, 5), 0).astype(np.float32)
    p, q, m = f(warp(ga, ga, gb)), f(warp(gc, gc, gb)), f(gb)
    up, dn = np.minimum(m - p, m - q), np.minimum(p - m, q - m)
    x = np.maximum(np.maximum(up, dn), 0)
    x[:12], x[-12:], x[:, :12], x[:, -12:] = 0, 0, 0, 0  # (the edge of the picture has no neighbour to come from)
    return x


def shot(d, out, name, a, b, top=3):
    fr = {f: load(d, f) for f in range(a, b)}
    if any(v is None for v in fr.values()):
        return None
    rows = []
    for f in range(a + 1, b - 1):
        x = blink(fr[f - 1], fr[f], fr[f + 1])
        n, lab, st, _ = cv2.connectedComponentsWithStats((x > HOT).astype(np.uint8))
        if n > 1:
            i = 1 + int(np.argmax(st[1:, cv2.CC_STAT_AREA])); rows.append((int(st[i, cv2.CC_STAT_AREA]), f, st[i][:4], float(x[lab == i].max())))
    rows.sort(key=lambda r: -r[0])
    pics = []
    for area, f, (px, py, pw, ph), _ in rows[:top]:
        row = np.hstack([fr[f - 1], fr[f], fr[f + 1]]).copy()
        for k in range(3):
            cv2.rectangle(row, (k * W + px - 6, py - 6), (k * W + px + pw + 6, py + ph + 6), (0, 255, 255), 2)
        cv2.putText(row, f"{name} {f}  {area}px", (6, 18), cv2.FONT_HERSHEY_SIMPLEX, 0.55, (0, 255, 255), 2); pics.append(row)
    if pics:
        cv2.imwrite(f"{out}/{name}.jpg", np.vstack(pics), [cv2.IMWRITE_JPEG_QUALITY, 85])
    return rows


def demo():
    """A square that slides is not a blink; the same square gone for one frame is."""
    g = lambda x, on=True: cv2.rectangle(np.full((H, W, 3), 90, np.uint8), (x, 300), (x + 40, 340), (230,) * 3 if on else (90,) * 3, -1)
    assert (blink(g(100), g(104), g(108)) > HOT).sum() < 40 and (blink(g(100), g(104, False), g(108)) > HOT).sum() > 400


if __name__ == "__main__":
    demo()
    d, out = sys.argv[1], sys.argv[2]
    os.makedirs(out, exist_ok=True)
    L = [(s["n"], s["a"], s["b"]) for s in json.load(open(sys.argv[3]))] if sys.argv[3].endswith(".json") else [(v, *(int(x) for x in v.split("-"))) for v in sys.argv[3:]]
    for n, a, b in L:
        r = shot(d, out, n, int(a), int(b))
        if r is not None:
            print("%-4s %4d-%-4d %s" % (n, a, b, "clean" if not r else "  ".join(f"{f}:{area}px" for area, f, *_ in r[:6])))
