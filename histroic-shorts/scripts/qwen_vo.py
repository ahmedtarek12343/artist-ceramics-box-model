"""The owner's own voice, made by Qwen3-TTS from a clip they recorded (they asked for it, December 19, 2026; only for them).
usage: C:/Users/ahmed/models/qwen-tts/env/Scripts/python.exe scripts/qwen_vo.py <video id> [takes] [line ids a,b] [ref] [out folder] [first take]
The clone copies HOW the clip is read, not only whose voice it is: the first clip they sent moves 6 semitones and the
whole film came out flat ("my voice is so emotionless"). Their own recordings for the Shorts move 12 to 15: use those.
-> public/audio/<id>/qwen/<line>-<take>.wav ; then scripts/qwen_pick.py <id> picks the take of each line and joins them.
Runs on the processor (the graphics card is usually rendering)."""
import json, os, subprocess, sys, time
import soundfile as sf, torch
from qwen_tts import Qwen3TTSModel

vid, takes = sys.argv[1], int(sys.argv[2]) if len(sys.argv) > 2 else 2
only = sys.argv[3].split(",") if len(sys.argv) > 3 else None
MODEL = "C:/Users/ahmed/models/qwen-tts/Qwen3-TTS-12Hz-0.6B-Base"
REFS = {  # file, from, to (s), what is said there. NOT the owner's voice except "clip": arms, race, batman and hal are ElevenLabs' library voice "Brady J" (found December 29, 2026). Don't copy them.
    "clip": ("out/voice/ref.wav", 0, 99, "Do that and you get your own country, a castle and an army of robots that all have your face. It's one short word, and it takes you more than fifty years of "
             "comics to say it. By morning you're still alive and he isn't. The hard part was one word, and the one time you said it, you got your face back."),
    "arms": ("script/arms-vo.mp3", 0, 14.1, "The cure for Spider-Man's six arms tried to kill him first. Peter drank a formula to lose his powers for Gwen, but grew four more arms. So he hid at Dr. Connors' beach house, even though Connors turns into a lizard under stress."),
    "race": ("script/race-vo.mp3", 0, 18.95, "Superman thought he could keep up with the Flash, until the Flash shut him down in five words. Their first race was a charity run back in nineteen sixty-seven, but it ended in a tie. So they raced again, but tied again. Then one day, the Flash ran at something that could kill him, so Superman chased him down."),
    "batman": ("script/batman-vo.mp3", 0, 15.8, "A lot of people want to be Batman because he doesn't have any powers. He's got money, gadgets, and years of training, so it feels like something you could actually do. Your body would pay for it, though. In The Dark Knight Rises, a doctor tells Bruce there's no cartilage left in his knee."),
    "hal": ("public/audio/hal/owner-vo-1.mp3", 0, 10.8, "Hal Jordan, the greatest Green Lantern, once took the ring off every lantern who tried to stop him. It started when his hometown was wiped off the map. All seven million people."),
}
ref = sys.argv[4] if len(sys.argv) > 4 else "race"
K0 = int(sys.argv[6]) if len(sys.argv) > 6 else 0
src, t0, t1, REF_TEXT = REFS[ref]
REF = f"out/voice/ref-{ref}.wav"
subprocess.run(["ffmpeg", "-v", "error", "-y", "-ss", str(t0), "-to", str(t1), "-i", src, "-ac", "1", "-ar", "24000", REF], check=True)
torch.set_num_threads(5)
m = Qwen3TTSModel.from_pretrained(MODEL, device_map="cpu", dtype=torch.float32)
prompt = m.create_voice_clone_prompt(ref_audio=REF, ref_text=REF_TEXT, x_vector_only_mode=False)
out = sys.argv[5] if len(sys.argv) > 5 else f"public/audio/{vid}/qwen"
os.makedirs(out, exist_ok=True)
for ln in json.load(open(f"script/{vid}.json", encoding="utf-8"))["lines"]:
    if only and only != [""] and ln["id"] not in only:
        continue
    for k in range(K0, K0 + takes):
        p = f"{out}/{ln['id']}-{k}.wav"
        if os.path.exists(p):
            continue
        torch.manual_seed(100 + k)
        t = time.time()
        wavs, sr = m.generate_voice_clone(text=ln["text"], language="English", voice_clone_prompt=prompt, max_new_tokens=400)
        sf.write(p, wavs[0], sr)
        print(ln["id"], k, f"{len(wavs[0]) / sr:.2f} s of voice in {time.time() - t:.0f} s", flush=True)
