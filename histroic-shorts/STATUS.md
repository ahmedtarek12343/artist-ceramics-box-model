# Where the work stands (read this first in a new chat; update it before a chat ends)

Chats get deleted or run out. This page, the guides named in `CLAUDE.md` and the files are what a new session starts from.

**December 29, 2026, morning**

1. **Thor vs the Sentry**: FINISHED and uploaded by the owner on December 28, 5:29 PM as "Thor Beats the Sentry easily" (`LG27ZTzxHIw`). "Don't do anything for Sentry it's uploaded just learn from it": nothing more to do on it.
   Files: `out/thorsentry-full-v1.mp4`, `script/thorsentry-publish.md`.
2. **Superior Iron Man** (in progress): the owner on preview v1: "the video is good", and only "For 0:18 to 0:22 needs to be slower a bit that's it". The voice stays as it is; the hook and everything outside 0:18 to 0:23 stay as they are.
   - **Preview v2** (sent December 29, 8:45 in the morning) is that change and nothing else, checked picture by picture against v1: Daredevil's part is four pictures instead of seven (`d1` to `d4` in `blender/ironman/ishots.py`, `duel` in `src/scenes/IronTakes.tsx`, his "$" eyes in `Hero.tsx`), grandpa's belly gag is out (it can come back).
     `out/superiorironman-preview-v2.mp4`, frames in `out/superiorironman/v2/fr`. v1 is kept (`out/superiorironman-preview-v1.mp4`, frames in `out/superiorironman/v1/fr`).
   - Next: their word on v2. The full render ONLY when they ask for it. Title, description and pinned comment are ready in `script/superiorironman-publish.md`; the thumbnail is the first frame, taken from the full render.
   - Where things are: recording and timing `src/data/superiorironman.timeline.json` (997 frames), plan `script/superiorironman-shots.md`, every camera and join `blender/ironman/ishots.py`, cards `src/scenes/IronTakes.tsx`, sets `iset.py` and `iplaces.py`, sounds
     `script/superiorironman-sfx.json`, `script/superiorironman-lib.json`, `scripts/videos/superiorironman.py`. The owner likes `sim`, `ironclassic` and `pepper` as they are: do not touch them.
   - Look at an acting: `python scripts/take_sheet.py <noon|gold|field|roof|works|night> <first> <last> [step] [crop] [scale] [part]`. Shapes that vanish between two frames: `node scripts/take_check.mjs IronTakes <take> <from> <to>`.
   - After a card or a framing changed: `bash scripts/iron_check.sh "<shot-part ...>" out/superiorironman/st7 <frames by comma>` redraws it, runs the phasing check on every set (it must say `total: 0 frames` everywhere) and films those frames.
   - Only some frames again: copy the kept frames into a new root's `fr`, then `bash scripts/iron_frames.sh <root> 50 12 4 "<frames by comma>" <set>`; then
     `SHOTS=ishots python scripts/spider_cut_comp.py <root> <out.mp4> --sheet <root>/sheet.jpg`. Flicker: `python scripts/blink_check.py <frames> <out> out/superiorironman/shots.json`, then open the pictures it saves.
   - Music is a stand-in ("Black Vortex", Kevin MacLeod, CC BY 4.0). A new track is a download: ask first.
   - A copy of every preview lies in VideoHub (`Documents/VideoHub/films/superior-iron-man`); `hub_notes` with that folder reads their notes.
3. **Next film: Batman vs Iron Man** (the owner: "next one can be batman v iron-man or do ur research find what could get views and make a very strong flawless hook"). The research is in `lessons.md` ("How a fight opens") and `script/next-short-ideas.md`; the script is
   `script/batmanironman.json` (what each line shows is in it), the words to record `script/batmanironman-elevenlabs.txt`. Waiting for their yes and their recording. After that: a Batman card in the rich style (`batman2`; the old `batman` card is a plain one),
   Tony in odd socks, sheets for both, then the cave set. `ironclassic` and `cap2` exist.
4. **What the owner asked us to learn from**: their Spider-Man film (`C:/Users/ahmed/Downloads/yCkBBJrDQNKc5wpNeNGYcw.mp4`), Segment Zero, `b6GnuQfItbc`, `Qnj9fmrHQYo` ("The camera positions to keep" in `camera-and-transitions.md`, "Our two films beside the references"
   and "A bright street" in `premium-bible.md`); and on December 29 the opening of our own Sentry vs Superman (`OOpvjxjAWfc`) and "weird things just happen" (`BC0CErbZ9AU`): "How a fight opens" at the end of `lessons.md`.
