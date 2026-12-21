"""Where does a preview stand still? ("many stills, people would swipe early", the owner, December 21, 2026)

    python scripts/still_check.py <video.mp4> [limit]

Every half second: how much the picture changes once the camera's own travel is taken out (each frame is lined up with the
one six frames later in a grid of blocks, and only what the best shift of the whole picture cannot explain is counted).
A camera move over people who stand still scores low, which is the point. Prints the stretches under the limit (5.0; version 1 of the Drake Short, sent back for its stills, sat at 2.4 to 5 for up to 1.2 s at a time)."""
import subprocess, sys
import numpy as np

W, H, N = 72, 128, 6
v = sys.argv[1]
lim = float(sys.argv[2]) if len(sys.argv) > 2 else 5.0
raw = subprocess.run(["ffmpeg", "-v", "error", "-i", v, "-vf", f"scale={W}:{H},format=gray", "-f", "rawvideo", "-"], capture_output=True, check=True).stdout
F = np.frombuffer(raw, np.uint8).reshape(-1, H, W).astype(np.float32)
F = F[:, : int(H * 0.72)]  # (without the captions)


def residual(a, b, r=6):
    """The smallest mean change over whole-picture shifts of up to r pixels."""
    h, w = a.shape
    c = a[r:h - r, r:w - r]
    return min(np.abs(c - b[r + dy:h - r + dy, r + dx:w - r + dx]).mean() for dy in range(-r, r + 1, 2) for dx in range(-r, r + 1, 2))


s = [residual(F[i], F[i + N]) for i in range(0, len(F) - N, N)]
half = [float(np.mean(s[k:k + 3])) for k in range(0, len(s), 15 // N)]
step = (15 // N) * N / 30
print(" ".join(f"{k * step:.1f}:{x:.1f}" for k, x in enumerate(half)))
low = [k for k, x in enumerate(half) if x < lim]
runs, cur = [], []
for k in low:
    if cur and k == cur[-1] + 1:
        cur.append(k)
    else:
        cur = [k]
        runs.append(cur)
print("STILL:", ", ".join(f"{r[0] * step:.1f}-{(r[-1] + 1) * step:.1f} s ({min(half[k] for k in r):.1f})" for r in runs) or "nowhere")
