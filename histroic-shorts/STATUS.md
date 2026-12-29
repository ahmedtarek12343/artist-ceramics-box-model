# Where the work stands (read this first in a new chat; update it before a chat ends)

Chats get deleted or run out. This page, the guides named in `CLAUDE.md` and the files are what a new session starts from.

**December 29, 2026, afternoon**

0. **"Why am i not hitting at all, do I need more videos or more patience?"** (the owner, December 29, with @storyarcadetv). Answered: neither, another question ("They did not draw better, they asked something else" at the end of `lessons.md`; the morning's answer is the section before it).
   It changed the order of the next films: item 3. The Hal film renders first and Iron Man after it (asked once, no answer: don't ask again). Two days after December 29, 0:29: write down Thor's numbers and ask for its Studio page.

1. **Thor vs the Sentry**: FINISHED and uploaded by the owner on December 29 at 0:29 at night (Egypt, the owner's clock; Git Bash calls it "EST") as "Thor Beats the Sentry easily" (`LG27ZTzxHIw`). "Don't do anything for Sentry it's uploaded just learn from it": nothing more to do on it.
   Files: `out/thorsentry-full-v1.mp4`, `script/thorsentry-publish.md`.
2. **Superior Iron Man** (in progress): preview v2 is approved with no notes, and the owner said "Full render" (December 29, about 9 in the morning). The cut is v2 exactly as it is: change nothing in it.
   - Post it as soon as it is done: people are looking for him right now, and the biggest ones went up five to ten days ago. New title pick: `script/superiorironman-publish.md`. At 13:11 the Hal film had 12,622 of its 18,468 pictures, about 1,200 an hour, so ours starts around 18:00 and is ready late in the evening.
   - **The full render is queued, not running yet.** Their Hal Jordan film (another chat, `VideoHub/films/hal-jordan-pov`) has the graphics card, with about 11,200 frames to go at 9:15 (9 to 14 hours). One render at a time, so ours waits for it by itself:
     `bash scripts/iron_full.sh wait cards test` (a background job of the chat; if that chat is gone, run the same line again: every step goes on where it was). It waits until no Blender has worked for five minutes, draws the 61 cards (about half an hour)
     and films 29 frames into `out/superiorironman/full/fr`. LOOK at those (faces sharp? the stick at 599? his "$" eyes at 675?), then `bash scripts/iron_full.sh film` for the rest of the 997 (about four hours).
     If the owner wants Iron Man first: the Hal film is paused in ITS chat (nothing it has drawn is lost), never from here without their word.
   - After the frames: `SHOTS=ishots python scripts/spider_cut_comp.py out/superiorironman/full out/superiorironman-full-v1.mp4 --sheet out/superiorironman/full/sheet.jpg` (grade, captions, sound), flicker check, compare with v2, look at frames of the finished
     file, thumbnail = its first frame, copy into VideoHub, send film, thumbnail, title and description (`script/superiorironman-publish.md` has the words). Say that nobody has heard or watched it.
   - Full-size cards are drawn with `--tight` (only the piece the person is in): the old way 40 of the 61 would have been soft. `out/superiorironman/cut540` are the preview's cards and are needed for it; for another preview, move `cut` aside and put `cut540` back.
   - Previews: `out/superiorironman-preview-v2.mp4` (frames `out/superiorironman/v2/fr`), `out/superiorironman-preview-v1.mp4` (`v1/fr`). In v2 Daredevil's part is four pictures instead of seven (`d1` to `d4`); grandpa's belly gag is out.
   - Where things are: recording and timing `src/data/superiorironman.timeline.json` (997 frames), plan `script/superiorironman-shots.md`, every camera and join `blender/ironman/ishots.py`, cards `src/scenes/IronTakes.tsx`, sets `iset.py` and `iplaces.py`, sounds
     `script/superiorironman-sfx.json`, `script/superiorironman-lib.json`, `scripts/videos/superiorironman.py`. The owner likes `sim`, `ironclassic` and `pepper` as they are: do not touch them.
   - Look at an acting: `python scripts/take_sheet.py <noon|gold|field|roof|works|night> <first> <last> [step] [crop] [scale] [part]`. Shapes that vanish between two frames: `node scripts/take_check.mjs IronTakes <take> <from> <to>`.
   - After a card or a framing changed: `bash scripts/iron_check.sh "<shot-part ...>" out/superiorironman/st7 <frames by comma>` redraws it, runs the phasing check on every set (it must say `total: 0 frames` everywhere) and films those frames.
   - Only some frames again: copy the kept frames into a new root's `fr`, then `bash scripts/iron_frames.sh <root> 50 12 4 "<frames by comma>" <set>`; then
     `SHOTS=ishots python scripts/spider_cut_comp.py <root> <out.mp4> --sheet <root>/sheet.jpg`. Flicker: `python scripts/blink_check.py <frames> <out> out/superiorironman/shots.json`, then open the pictures it saves.
   - Music is a stand-in ("Black Vortex", Kevin MacLeod, CC BY 4.0). A new track is a download: ask first.
   - A copy of every preview lies in VideoHub (`Documents/VideoHub/films/superior-iron-man`); `hub_notes` with that folder reads their notes.
3. **Next film: Why Doctor Doom Has Tony Stark's Face** (part two of item 2). Script `script/doomface.json` (103 words; what each line shows is in it), the words to record `script/doomface-elevenlabs.txt`, why and what was checked: top of `script/next-short-ideas.md`. **Waiting for the owner's yes and their recording.**
   Then: two sheets for Doctor Doom in white (the only new person; mask on, and Tony's face under it), then the hall, the bed, the balcony with the moon, the pod. Everybody is making this subject right now, so it goes up soon after item 2.
   After it: **What If Spider-Man Snapped Instead of Tony?** Script `script/spidermansnap.json` (99 words; what each line shows is in it), the words to record `script/spidermansnap-elevenlabs.txt`; the owner has not said yes or no to it yet. Its second half shows the same picture as item 3 (mask off, Tony's face, Tony hits it): change that first. Then: sheets for Thanos, Doctor Doom, Mysterio and May first, then the sets.
   Last: **Batman vs Iron Man** (`script/batmanironman2.json`, a year of prep time, words in `script/batmanironman2-elevenlabs.txt`; the first script, `batmanironman.json`, was turned down as "calm and boring ... nothing unique"). Cut it from 111 to about 95 words before it is recorded. Needs rich
   cards for Batman (`batman2`; the old `batman` is a plain one) and Alfred, the Hulkbuster, the robot dinosaur and the shark as models, then the Batcave.
4. **What the owner asked us to learn from**: their Spider-Man film (`C:/Users/ahmed/Downloads/yCkBBJrDQNKc5wpNeNGYcw.mp4`), Segment Zero, `b6GnuQfItbc`, `Qnj9fmrHQYo` ("The camera positions to keep" in `camera-and-transitions.md`, "Our two films beside the references"
   and "A bright street" in `premium-bible.md`); and on December 29 the opening of our own Sentry vs Superman (`OOpvjxjAWfc`) and "weird things just happen" (`BC0CErbZ9AU`): "How a fight opens" at the end of `lessons.md`.
