# Where the work stands (read this first in a new chat; update it before a chat ends)

Chats get deleted or run out. This page, the guides named in `CLAUDE.md` and the files are what a new session starts from.

**December 29, 2026, night**

1. **Thor vs the Sentry**: FINISHED and sent (`out/thorsentry-full-v1.mp4`, 28.8 s). Titles, description, pinned comment and three thumbnails are in `script/thorsentry-publish.md`; the owner picks and uploads.
2. **Superior Iron Man** (the next Short, in progress): their recording is in and timed (`src/data/superiorironman.timeline.json`, 997 frames), the plan is `script/superiorironman-shots.md`, the shot list with every camera and every join is
   `blender/ironman/ishots.py` (42 shots, median 0.8 s), every card is animated (`src/scenes/IronTakes.tsx`), all six sets are built (`iset.py`, `iplaces.py`), every card is drawn with motion blur (`out/superiorironman/cut`), every sound is
   written and placed (`script/superiorironman-sfx.json`, `script/superiorironman-lib.json`, `scripts/videos/superiorironman.py`). The owner likes `sim`, `ironclassic` and `pepper` as they are: do not touch them.
   - Look at an acting: `python scripts/take_sheet.py <noon|gold|field|roof|works|night> <first> <last> [step] [crop] [scale] [part]`. Shapes that vanish between two frames: `node scripts/take_check.mjs IronTakes <take> <from> <to>`.
   - After a card changed: `bash scripts/iron_check.sh "<shot-part ...>" out/superiorironman/st4 <frames by comma>` redraws it, runs the phasing check on every set (it must say `total: 0 frames` everywhere) and films those frames.
   - **Preview v1 is filmed**: `out/superiorironman-preview-v1.mp4` (33.2 s, half size, all 42 shots, captions, music, effects). Its frames are in `out/superiorironman/v1/fr`; frames that were filmed again after a look are kept in `v1/replaced*`.
     Sent to the owner on December 29, 2026 (`-small.mp4` is the light copy), and a copy lies in VideoHub (`Documents/VideoHub/films/superior-iron-man`), where they can leave notes on frames: `hub_notes` with that folder reads them.
   - Flicker: `python scripts/blink_check.py <frames> <out> out/superiorironman/shots.json`, then open the pictures it saves.
   - The whole low-quality preview: `bash scripts/iron_frames.sh out/superiorironman/v1 50 12 4 all` (about 40 minutes, one set after another, carries on where it stopped), then
     `SHOTS=ishots python scripts/spider_cut_comp.py out/superiorironman/v1 out/superiorironman-preview-v1.mp4 --sheet out/superiorironman/v1/sheet.jpg`.
   - Music is a stand-in ("Black Vortex", Kevin MacLeod, CC BY 4.0). A new track is a download: ask first.
   - Next after the preview is sent: their notes. The full render only when they say so.
3. **What the owner asked us to learn from** (December 28): their Spider-Man film (`C:/Users/ahmed/Downloads/yCkBBJrDQNKc5wpNeNGYcw.mp4`), Segment Zero, `b6GnuQfItbc`, `Qnj9fmrHQYo`. What came out of it is in
   `camera-and-transitions.md` ("The camera positions to keep") and `premium-bible.md` ("Our two films beside the references", "A bright street").
