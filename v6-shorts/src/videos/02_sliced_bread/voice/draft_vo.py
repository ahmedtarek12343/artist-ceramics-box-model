"""Placeholder voice (Kokoro) + word timings for timeline.py. usage: python3 draft_vo.py <script.txt> <out voice.wav> <out words.json>
Replace with the real recording later: run Whisper/Parakeet on it and feed timeline.py the same way."""
import sys, os, re, json, subprocess, numpy as np, soundfile as sf
sys.path.insert(0, os.path.join(os.path.dirname(__file__), '../../../../../histroic-shorts/scripts'))
import align as AL
import sherpa_onnx
M = os.path.expanduser('~/models/kokoro-multi-lang-v1_0'); SR = 48000
SAY = {'1928,': 'nineteen twenty eight,', '1943,': 'nineteen forty three,', "Otto's": 'Ottos'}
scr, wav, wj = sys.argv[1:4]
text = re.sub(r'\[\w+\]', '', open(scr).read())
sents = [s.strip() for s in re.split(r'(?<=[.?!:"])\s+', text.replace('\n', ' ')) if s.strip()]
tts = sherpa_onnx.OfflineTts(sherpa_onnx.OfflineTtsConfig(model=sherpa_onnx.OfflineTtsModelConfig(kokoro=sherpa_onnx.OfflineTtsKokoroModelConfig(
    model=f'{M}/model.onnx', voices=f'{M}/voices.bin', tokens=f'{M}/tokens.txt', data_dir=f'{M}/espeak-ng-data', dict_dir=f'{M}/dict', lexicon=f'{M}/lexicon-us-en.txt'), num_threads=4)))
out, words, t = [np.zeros(int(0.05 * SR), np.float32)], [], 0.05
for s in sents:
    disp = s.split(); spoken = ' '.join(SAY.get(w, w) for w in disp).replace('"', '')
    a = tts.generate(spoken, sid=16, speed=1.12); x = np.array(a.samples, np.float32)
    nz = np.where(np.abs(x) > 0.01)[0]; x = x[max(0, nz[0] - 200): nz[-1] + 1200]; x = x / (np.abs(x).max() + 1e-9) * 0.85
    sf.write('/tmp/_s.wav', x, a.sample_rate); subprocess.run(['ffmpeg', '-v', 'error', '-y', '-i', '/tmp/_s.wav', '-ar', str(SR), '-ac', '1', '/tmp/_r.wav'], check=True)
    x, _ = sf.read('/tmp/_r.wav', dtype='float32'); d = len(x) / SR
    r = AL.align([spoken], '/tmp/_r.wav'); ws = r['lines'][0]['words']; k = 0; print(f"{t:6.2f} {r['matched']:.0%} {s}")
    for w in disp:
        n = len(SAY.get(w, w).split()); st = ws[k]['t']; k += n; en = ws[k]['t'] if k < len(ws) else d - 0.02
        words.append({'w': w, 's': round(t + st, 3), 'e': round(t + max(st + 0.06, en), 3)})
    gap = 0.3 if s.endswith(('.', '?', '!', '"')) else 0.14
    out += [x, np.zeros(int(gap * SR), np.float32)]; t += d + gap
out.append(np.zeros(int(0.3 * SR), np.float32))
sf.write('/tmp/_all.wav', np.concatenate(out), SR)
subprocess.run(['ffmpeg', '-v', 'error', '-y', '-i', '/tmp/_all.wav', '-af', 'loudnorm=I=-14:TP=-1.5:LRA=11', '-ar', str(SR), wav], check=True)
json.dump(words, open(wj, 'w')); print('words', len(words), 'dur', round(t + 0.3, 2))
