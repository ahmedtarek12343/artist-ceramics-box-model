# Re-time words of sentences whose timing was estimated, using the speech recogniser on the final narration.
import sys, json, re, difflib
sys.path.insert(0, sys.argv[1]); from engines import transcribe
import soundfile as sf
def norm(w): return re.sub(r"[^a-z0-9']", "", w.lower())
a, sr = sf.read('public/voiceover.wav', dtype='float32'); r = transcribe(a, sr); ws = []
for tok, ts in zip(r.tokens, r.timestamps):
    if tok.startswith(' ') or not ws: ws.append([tok.strip(), ts])
    else: ws[-1][0] += tok
heard = [norm(w) for w, _ in ws]
m = json.load(open('src/sentence_times.json')); exp = []
for si, s in enumerate(m['sentences']):
    for wi, w in enumerate(s['words']): exp.append((norm(w['w']), si, wi))
sm = difflib.SequenceMatcher(None, [e[0] for e in exp], heard, autojunk=False); fixed = 0
for blk in sm.get_matching_blocks():
    for k in range(blk.size):
        _, si, wi = exp[blk.a + k]; w = m['sentences'][si]['words'][wi]; t = round(ws[blk.b + k][1], 3)
        if abs(w['t'] - t) > 0.12: fixed += 1
        w['t'] = t
json.dump(m, open('src/sentence_times.json', 'w'), indent=1); print('retimed words', fixed)
for s in m['sentences']:
    if s['id'] == 'mont': print([(w['w'], w['t']) for w in s['words']])
