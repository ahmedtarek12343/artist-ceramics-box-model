# Where the work stands (read this first in a new chat; update it before a chat ends)

Chats get deleted or run out. This page, the guides named in `CLAUDE.md` and the files are what a new session starts from.

**December 28, 2026, 9 PM**

1. **Thor vs the Sentry**: preview v4 approved, the full-quality render is running: 864 frames into `out/thorsentry/full/fr`. If it stopped, run it again, it goes
   on at the first missing frame: `SHOTS=bshots bash scripts/full_render.sh blender/spider/cut.py out/thorsentry/full 864 bridge`. After it: grade, captions and sound, then
   thumbnail, title, description. Never stop it for another job.
2. **Superior Iron Man** (the next Short, the owner's pick): the cast is drawn (`sim`, `daredevil`, `pepper`, `ironclassic`; sheets in `out/sheets`, look in `out/ironman/look`).
   Script v2, human and funny, in `script/superiorironman.json` (v1 kept). Shot list `script/superiorironman-shots.md`. Sets: `blender/ironman/iset.py`.
   Waiting for: the owner's yes to the script and to the look on the set, then their voice recording.
