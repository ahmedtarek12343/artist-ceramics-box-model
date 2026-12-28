# Where the work stands (read this first in a new chat; update it before a chat ends)

Chats get deleted or run out. This page, the guides named in `CLAUDE.md` and the files are what a new session starts from.

**December 29, 2026, night**

1. **Thor vs the Sentry**: preview v4 approved, the full-quality frames are in `out/thorsentry/full/fr` (864; `SHOTS=bshots bash scripts/full_render.sh blender/spider/cut.py out/thorsentry/full 864 bridge` goes on at the
   first missing one). After the frames: grade, captions and sound, send it, then thumbnail, title, description.
2. **Superior Iron Man** (the next Short, in progress): their recording is in and timed (`src/data/superiorironman.timeline.json`, 997 frames), the plan is `script/superiorironman-shots.md`, the shot list with every
   camera is `blender/ironman/ishots.py` (42 shots, median 0.8 s), **every card is animated** (`src/scenes/IronTakes.tsx`; look at one with `python scripts/take_sheet.py <noon|gold|field|roof|works|night> <first> <last>
   [step] [crop] [scale] [part]`), every character has a faces and a moves sheet (`out/sheets`). The owner likes `sim`, `ironclassic` and `pepper` as they are: do not touch them.
   Sets: the street is `blender/ironman/iset.py`; the hotel roof, the field and the workshop go in `blender/ironman/iplaces.py`. Then:
   `SHOTS=ishots python scripts/spider_cut_takes.py`, `SHOTS=ishots blender -b --factory-startup -P blender/spider/cut.py -- <set> out/superiorironman/v1 50 12 4`, `scripts/spider_cut_comp.py`, sound. Preview first, low quality.
3. **What the owner asked us to learn from** (December 28): their Spider-Man film (`C:/Users/ahmed/Downloads/yCkBBJrDQNKc5wpNeNGYcw.mp4`), Segment Zero, `b6GnuQfItbc`, `Qnj9fmrHQYo`. What came out of it is in
   `camera-and-transitions.md` ("The camera positions to keep") and `premium-bible.md` ("Our two films beside the references", "A bright street").
