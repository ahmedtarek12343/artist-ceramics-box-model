"""The owner's own voice, made by Qwen3-TTS from a clip they recorded (they asked for it, December 19, 2026; only for them).
usage: C:/Users/ahmed/models/qwen-tts/env/Scripts/python.exe scripts/qwen_vo.py <video id> [takes] [line ids a,b]
-> public/audio/<id>/qwen/<line>-<take>.wav ; then scripts/qwen_pick.py <id> picks the take of each line and joins them.
Runs on the processor (the graphics card is usually rendering)."""
import json, os, sys, time
import soundfile as sf, torch
from qwen_tts import Qwen3TTSModel

vid, takes = sys.argv[1], int(sys.argv[2]) if len(sys.argv) > 2 else 2
only = sys.argv[3].split(",") if len(sys.argv) > 3 else None
MODEL = "C:/Users/ahmed/models/qwen-tts/Qwen3-TTS-12Hz-0.6B-Base"
REF = "out/voice/ref.wav"  # the owner's clip
REF_TEXT = ("Do that and you get your own country, a castle and an army of robots that all have your face. It's one short word, and it takes you more than fifty years of "
            "comics to say it. By morning you're still alive and he isn't. The hard part was one word, and the one time you said it, you got your face back.")
torch.set_num_threads(6)
m = Qwen3TTSModel.from_pretrained(MODEL, device_map="cpu", dtype=torch.float32)
prompt = m.create_voice_clone_prompt(ref_audio=REF, ref_text=REF_TEXT, x_vector_only_mode=False)
out = f"public/audio/{vid}/qwen"
os.makedirs(out, exist_ok=True)
for ln in json.load(open(f"script/{vid}.json", encoding="utf-8"))["lines"]:
    if only and ln["id"] not in only:
        continue
    for k in range(takes):
        p = f"{out}/{ln['id']}-{k}.wav"
        if os.path.exists(p):
            continue
        torch.manual_seed(100 + k)
        t = time.time()
        wavs, sr = m.generate_voice_clone(text=ln["text"], language="English", voice_clone_prompt=prompt, max_new_tokens=400)
        sf.write(p, wavs[0], sr)
        print(ln["id"], k, f"{len(wavs[0]) / sr:.2f} s of voice in {time.time() - t:.0f} s", flush=True)
