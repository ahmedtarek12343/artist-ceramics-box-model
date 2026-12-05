# Narration for "The Skip Button": Supertonic 3 voice pitched up for a goofier read (voice A), every word checked by a speech recogniser,
# sentences laid end to end with the pauses below. Writes public/voiceover.wav and src/sentence_times.json.
import sys, json, re, subprocess, numpy as np, soundfile as sf
ENG = sys.argv[1]            # folder holding engines.py (see ../last-player-online/scripts/voice)
sys.path.insert(0, ENG)
from engines import *
SID, SPEED = 5, 1.2
PITCH, TEMPO = 1.18, 1.05     # voice A: pitched up, slightly faster
# (id, text, pause after, group)  -- sentences in one group are spoken in one breath, then split
S = [
 ('hook',   "I found a remote that skips the boring parts of life.", 0.35, 0),
 ('hw',     "Homework?", 0.30, 1),
 ('hw2',    "Skipped.", 0.35, 2),
 ('line',   "Waiting in line?", 0.25, 3),
 ('line2',  "Skipped.", 0.35, 4),
 ('broc',   "Broccoli for dinner?", 0.30, 5),
 ('broc2',  "Skipped!", 0.45, 6),
 ('mont',   "I skipped school, chores, bedtime, Mondays, the whole month of February.", 0.45, 7),
 ('mirror', "Then I looked in the mirror.", 0.55, 8),
 ('beard',  "I had a beard. A grandpa beard.", 0.30, 9),
 ('knees',  "Down to my knees.", 0.50, 10),
 ('leo',    "My best friend Leo? A grown-up. With a tie.", 0.55, 11),
 ('good',   "I skipped all the boring parts, and all the good parts with them.", 0.60, 12),
 ('rew',    "But the remote had one rewind left.", 0.50, 13),
 ('back',   "So I went back.", 0.40, 14),
 ('did',    "Did the homework. Ate the broccoli.", 0.35, 15),
 ('mostly', "Mostly.", 0.45, 16),
 ('wait',   "And I waited in line with Leo. That's where we laughed the most.", 0.55, 17),
 ('lesson', "The boring parts are where the good stuff hides.", 0.70, 18),
 ('throw',  "Anyway. I threw the remote away.", 0.50, 19),
 ('dog',    "The dog found it.", 1.30, 20),
 ('gpa',    "Now the dog is a grandpa.", 1.10, 21),
]
NUM = {'50': 'fifty', '40': 'forty', '1': 'one', 'ft': 'feet'}
def norm(w):
    w = re.sub(r"[^a-z0-9']", "", w.lower()); return NUM.get(w, w)
def words_of(t): return [x for x in (norm(w) for w in t.split()) if x]
def asr_words(a, sr):
    r = transcribe(a, sr); ws = []
    for tok, ts in zip(r.tokens, r.timestamps):
        new = tok.startswith(' ') or tok.startswith('▁') or not ws
        t = tok.strip().strip('▁')
        if new: ws.append([t, ts])
        else: ws[-1][0] += t
    ws = [[norm(w), t] for w, t in ws]
    return [w for w in ws if w[0]], r.text
def rms(a, sr, win=0.02):
    n = int(win * sr); k = len(a) // n; return np.sqrt(np.mean(a[:k * n].reshape(k, n) ** 2, axis=1)), n
def split_point(a, sr, t0, t1):
    e, n = rms(a, sr); i0 = max(0, int(t0 * sr / n)); i1 = min(len(e) - 4, max(i0 + 1, int(t1 * sr / n)))
    b = min(range(i0, i1 + 1), key=lambda i: e[i:i + 4].mean()); return (b + 2) * n
def tight(a, sr):
    idx = np.where(np.abs(a) > 0.02)[0]; s0 = max(0, idx[0] - int(0.015 * sr)); s1 = min(len(a), idx[-1] + int(0.07 * sr)); return a[s0:s1], s0
def say(text, sid=SID, speed=SPEED):
    a, sr = st_say(text, sid, speed, 14)
    sf.write('out/_p_in.wav', a, sr)
    subprocess.run(['ffmpeg', '-y', '-loglevel', 'error', '-i', 'out/_p_in.wav', '-af', f'asetrate={int(sr * PITCH)},aresample={sr},atempo={TEMPO / PITCH:.4f}', 'out/_p_out.wav'], check=True)
    a, sr = sf.read('out/_p_out.wav', dtype='float32')
    return a / (np.max(np.abs(a)) + 1e-9) * 0.8, sr
groups = {}
for i, s in enumerate(S): groups.setdefault(s[3], []).append(i)
segs = {}; log = []
for g, idxs in groups.items():
    text = ' '.join(S[i][1] for i in idxs)
    for attempt in range(4):
        if S[idxs[0]][0] == 'quack':
            a, sr = say(text, 7, 1.0)
            n = int(len(a) / 1.42); a = np.interp(np.linspace(0, len(a) - 1, n), np.arange(len(a)), a).astype(np.float32)   # squeaky duck
            ws, heard = [], 'duck'; ok = False; break
        a, sr = say(text, SID, SPEED + 0.03 * attempt)
        ws, heard = asr_words(a, sr)
        exp = []; first = []
        for i in idxs: first.append(len(exp)); exp += words_of(S[i][1])
        ok = [w for w, _ in ws] == exp
        if ok: break
        log.append(f'  retry g{g}: heard "{heard}"')
    cuts = [0]
    if ok:
        for j in range(1, len(idxs)): cuts.append(split_point(a, sr, ws[first[j] - 1][1] + 0.12, ws[first[j]][1] + 0.02))
    else: assert len(idxs) == 1, f'could not align group {g}: {heard}'
    cuts.append(len(a))
    for j, i in enumerate(idxs):
        seg, s0 = tight(a[cuts[j]:cuts[j + 1]], sr); off = (cuts[j] + s0) / sr; wl = S[i][1].split(); d = len(seg) / sr
        if ok: wt = [max(0.0, ws[first[j] + k][1] - off) for k in range(len(wl))]
        else: wt = [d * k / len(wl) * 0.92 for k in range(len(wl))]
        segs[i] = (seg, wt, ok)
t = 0.0; out = []; meta = []
for i, (sid_, text, pause, g) in enumerate(S):
    seg, wt, ok = segs[i]; d = len(seg) / 44100
    fade = int(0.006 * 44100); seg = seg.copy(); seg[:fade] *= np.linspace(0, 1, fade); seg[-fade:] *= np.linspace(1, 0, fade)
    meta.append({'id': sid_, 'text': text, 'start': round(t, 3), 'end': round(t + d, 3), 'words': [{'w': w, 't': round(t + x, 3)} for w, x in zip(text.split(), wt)]})
    out += [seg, np.zeros(int(pause * 44100), np.float32)]; t += d + pause
    log.append(f"{sid_:7s} {meta[-1]['start']:6.2f}-{meta[-1]['end']:6.2f} {'ok ' if ok else 'EST'} {text}")
full = np.concatenate(out); DUR = round(len(full) / 44100, 2)
sf.write('out/vo_raw.wav', full, 44100)
subprocess.run(['ffmpeg', '-y', '-loglevel', 'error', '-i', 'out/vo_raw.wav', '-af', 'highpass=f=75,acompressor=threshold=-21dB:ratio=3:attack=4:release=90:makeup=1.5,equalizer=f=3200:t=q:w=1.2:g=1.5', 'out/vo_fx.wav'], check=True)
a, sr = sf.read('out/vo_fx.wav', dtype='float32'); a = a / np.max(np.abs(a)) * 0.89; sf.write('public/voiceover.wav', a, sr)
json.dump({'duration': DUR, 'sentences': meta}, open('src/sentence_times.json', 'w'), indent=1)
print('\n'.join(log)); print('duration', DUR)
ws, heard = asr_words(a, sr); print('heard:', heard)
