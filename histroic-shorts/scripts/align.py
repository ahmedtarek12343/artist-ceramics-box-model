"""Word timing for a voiceover: speech recognition matched against the script text.

    from align import align
    result = align(["First line of the script.", "Second line."], "voice.wav")
    # result["lines"][i] = {"start": s, "end": s, "words": [{"w": "First", "t": 0.12}, ...]}

Uses the offline sherpa-onnx Parakeet model (scripts/setup.sh downloads it to ~/models).
Without the model it falls back to spreading words evenly over the detected speech, and says so
(result["method"] == "estimated"): fine for a rough cut, not for final timing."""
import difflib, os, re, subprocess
import numpy as np

MODEL = os.environ.get("HISTROIC_ASR", os.path.expanduser("~/models/sherpa-onnx-nemo-parakeet-tdt-0.6b-v2-int8"))
SR = 16000; HOP = 0.01


def norm(w):
    return re.sub(r"[^a-z0-9']", "", w.lower().replace("’", "'")).strip("'")


def load16k(path):
    raw = subprocess.run(["ffmpeg", "-v", "error", "-i", path, "-ac", "1", "-ar", str(SR), "-f", "f32le", "-"], capture_output=True, check=True).stdout
    return np.frombuffer(raw, dtype=np.float32).copy()


def quiet_frames(x, db=-36.0):
    """True for each 10 ms frame that is silence (relative to the loudest part of the read)."""
    n = int(SR * HOP); m = len(x) // n
    env = np.sqrt(np.mean(x[:m * n].reshape(m, n) ** 2, axis=1) + 1e-12)
    return env < max(env.max() * 10 ** (db / 20), 1e-4)


def recognize(x, quiet):
    """[(normalized word, start seconds)] for the whole file, decoded in chunks cut at pauses."""
    import sherpa_onnx
    rec = sherpa_onnx.OfflineRecognizer.from_transducer(
        encoder=f"{MODEL}/encoder.int8.onnx", decoder=f"{MODEL}/decoder.int8.onnx", joiner=f"{MODEL}/joiner.int8.onnx",
        tokens=f"{MODEL}/tokens.txt", num_threads=max(1, min(8, os.cpu_count() or 2)), model_type="nemo_transducer")
    total = len(x) / SR; cuts = [0.0]
    while total - cuts[-1] > 22:                      # next cut: the quietest moment 12-20 s further on
        lo, hi = int((cuts[-1] + 12) / HOP), int((cuts[-1] + 20) / HOP)
        idx = np.where(quiet[lo:hi])[0]
        cuts.append((lo + int(idx[len(idx) // 2])) * HOP if len(idx) else cuts[-1] + 16)
    cuts.append(total)
    words = []
    for a, b in zip(cuts, cuts[1:]):
        stream = rec.create_stream(); stream.accept_waveform(SR, x[int(a * SR):int(b * SR)]); rec.decode_stream(stream)
        res = stream.result; current = None
        for token, ts in zip(res.tokens, res.timestamps):
            starts_word = token[:1] in (" ", "▁") or current is None
            piece = token.replace("▁", " ").strip()
            if not piece: continue
            if starts_word:
                current = [piece, a + float(ts)]; words.append(current)
            else:
                current[0] += piece
    return [(norm(w), t) for w, t in words if norm(w)]


def align(lines, path):
    x = load16k(path); total = len(x) / SR; quiet = quiet_frames(x)
    script = [(i, w) for i, line in enumerate(lines) for w in line.split() if norm(w)]
    times = [None] * len(script); method = "asr"; matched = 0.0
    if os.path.exists(f"{MODEL}/encoder.int8.onnx"):
        heard = recognize(x, quiet)
        sm = difflib.SequenceMatcher(a=[norm(w) for _, w in script], b=[w for w, _ in heard], autojunk=False)
        for blk in sm.get_matching_blocks():
            for k in range(blk.size): times[blk.a + k] = heard[blk.b + k][1]
        matched = sum(t is not None for t in times) / max(1, len(times))
    else:
        method = "estimated"
    # fill the words the recognizer missed: spread them between their timed neighbours (or over all the speech)
    speech = np.where(~quiet)[0]
    first, last = (speech[0] * HOP, speech[-1] * HOP) if len(speech) else (0.0, total)
    known = [(k, t) for k, t in enumerate(times) if t is not None]
    anchors = [(-1, first)] + known + [(len(times), last)]
    for (ka, ta), (kb, tb) in zip(anchors, anchors[1:]):
        gap = kb - ka
        for k in range(ka + 1, kb): times[k] = ta + (tb - ta) * (k - ka) / gap
    for k in range(1, len(times)): times[k] = max(times[k], times[k - 1] + 0.01)   # always moving forward

    out = []
    for i, line in enumerate(lines):
        ws = [(w, times[k]) for k, (li, w) in enumerate(script) if li == i]
        if not ws:
            out.append(dict(start=0.0, end=0.0, words=[])); continue
        # the line ends at the first real pause after its last word begins
        f = int((ws[-1][1] + 0.1) / HOP); run = 0; end = total
        while f < len(quiet):
            run = run + 1 if quiet[f] else 0
            if run >= 12:
                end = (f - run + 1) * HOP; break
            f += 1
        out.append(dict(start=round(ws[0][1], 3), end=round(end, 3), words=[dict(w=w, t=round(t, 3)) for w, t in ws]))
    for a, b in zip(out, out[1:]):
        if b["words"] and a["end"] > b["start"]: a["end"] = b["start"]
    return dict(method=method, matched=matched, duration=round(total, 3), lines=out)


if __name__ == "__main__":
    import json, sys
    script = json.load(open(sys.argv[2] if len(sys.argv) > 2 else "script/script.json"))
    r = align([l["text"] for l in script["lines"]], sys.argv[1])
    print(f"{r['method']}, {r['matched']:.0%} of the script heard")
    for l, a in zip(script["lines"], r["lines"]): print(f"{a['start']:6.2f}-{a['end']:6.2f}  {l['text']}")
