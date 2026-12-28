"""The cards of preview v3, shot by shot (blender/spider/shotlist.py): only the piece of a take the shot's camera sees, only its frames,
at the size the shot shows it, so a close-up is as sharp as a wide.
   python scripts/spider_cut_takes.py [--w 540] [--still] [shot or shot-part ...]        (run from histroic-shorts/)
Written to out/spider/cut/<shot>-<part>/ (--still: out/spider/cutst/, three frames of each shot: near its start, its middle, its end).
What is there already is skipped unless it is named."""
import importlib, json, os, shutil, subprocess, sys
from concurrent.futures import ThreadPoolExecutor
sys.path[:0] = ["blender/spider", "blender/mountain", "blender/bridge"]
SL = importlib.import_module(os.environ.get("SHOTS", "shotlist"))  # (another film: its own list of shots)

A = sys.argv[1:]
STILL = "--still" in A
W = int(A[A.index("--w") + 1]) if "--w" in A else 540
names = [a for i, a in enumerate(A) if not a.startswith("--") and (i == 0 or A[i - 1] != "--w")]
ROOT = f"out/{getattr(SL, 'FILM', 'spider')}/cut" + ("st" if STILL else "")
MAXPX = 2400

def job(s, c):
    w = SL.window(s, c, 0.3 if STILL else 0.07)  # (stills: room to move the camera without drawing again)
    if not w:
        return None
    (x0, y0, x1, y1), wide = w
    ppu = min(W * 1.12 * SL.U / wide, MAXPX / max(x1 - x0, y1 - y0))
    pw, ph = 2 * round((x1 - x0) * ppu / 2), 2 * round((y1 - y0) * ppu / 2)
    win = [(x0 + x1) / 2, (y0 + y1) / 2, y1 - y0]
    a, b = s["a"], s["b"] - 1
    k = max(1, (b - a) // 2) if STILL else 1  # (--still: the first frame, the middle and the last)
    n = 2 if STILL else b - a
    hold = None if STILL or "hold" not in c else (c["hold"][0] - a, c["hold"][1])  # (frame, how many more frames that drawing stays)
    return dict(id=c["id"], hold=hold, win=win, w=pw, h=ph, first=a, step=k, last=n, props=dict(take=c["take"], part=c["part"], f0=a + c.get("off", 0), step=k, win=win, w=pw, h=ph))

if __name__ == "__main__":
    J = []
    for s in SL.SHOTS:
        for c in s["cards"]:
            named = s["n"] in names or c["id"] in names
            if (names and not named) or (not names and os.path.exists(f"{ROOT}/{c['id']}/range.json")):
                continue
            j = job(s, c)
            if j:
                J.append(j)
    jobs = []
    for j in J:
        shutil.rmtree(f"{ROOT}/{j['id']}", ignore_errors=True)
        jobs += [dict(props=dict(j["props"], **{"pass": p}), frames=[0, j["last"]], out=os.path.abspath(f"{ROOT}/{j['id']}/{p}")) for p in ("color", "matte")]
    print(len(J), "cards,", sum(j["last"] + 1 for j in J), "frames of cards,", round(sum((j["last"] + 1) * j["w"] * j["h"] for j in J) / 1e9, 1), "gigapixels", flush=True)
    os.makedirs(ROOT, exist_ok=True)
    json.dump(jobs, open(ROOT + "/jobs.json", "w"))
    pool, todo = ThreadPoolExecutor(3), []
    def cut(j):
        d = f"{ROOT}/{j['id']}"
        subprocess.run([sys.executable, "scripts/card_cut.py", d, "win:" + ",".join(f"{v:.6f}" for v in j["win"])], check=True, capture_output=True)
        if os.path.exists(d + "/meta.json"):
            if j["hold"]:
                k, more = j["hold"]
                for i in range(j["last"], k, -1):  # (from the end: what is read is never yet written over)
                    for p in ("card", "norm"):
                        shutil.copyfile(f"{d}/{p}-{max(k, i - more) + 1:04d}.png", f"{d}/{p}-{i + 1:04d}.png")
            json.dump(dict(first=j["first"], step=j["step"]), open(d + "/range.json", "w"))
        for p in ("color", "matte"):
            shutil.rmtree(f"{d}/{p}")
    if jobs:
        r = subprocess.Popen(["node", "scripts/spider_cards.mjs", ROOT + "/jobs.json", "5"], stdout=subprocess.PIPE, stderr=subprocess.STDOUT, text=True)
        n = 0
        for line in r.stdout:
            print(line.rstrip(), flush=True)
            if line.startswith("DRAWN"):
                n += 1
                if n % 2 == 0:
                    todo.append(pool.submit(cut, J[n // 2 - 1]))
        assert r.wait() == 0, "the drawing stopped"
    for t in todo:
        t.result()
    print("CARDS DONE", len(J), flush=True)
