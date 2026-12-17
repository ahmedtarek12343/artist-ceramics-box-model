# Six arms: title, description, thumbnail (for the full render of v11, December 17, 2026)

Offered to the owner; the picks go at the bottom when they choose.

## Title options (3)
- Why Spider-Man Once Had Six Arms
- The Cure for Spider-Man's Six Arms Tried to Kill Him First
- How Spider-Man Got Rid of His Six Arms

The first follows "Why Spider-Man Once Wore a Paper Bag on His Head" (the channel's best: 85.7% stayed). None of them
says where the cure came from: that is the last line's job.

## Description (3 lines, a fan line, 3 hashtags)
```
In The Amazing Spider-Man #100 to #102, back in 1971, Peter drank a formula to get rid of his powers and ended up with four extra arms.
The cure came from the last place he'd have looked.
Which would you take, vampire blood or six arms?

Fan-made animation. Spider-Man, Morbius and the Lizard belong to Marvel.
#spiderman #marvel #morbius
```

## Pinned comment
```
I'd keep the arms. Four extra hands sounds better than a vampire anywhere near my neck. What about you?
```

## Thumbnail
Sharp stills (no motion blur, full size, 48 samples) from the film's own scenes and camera:
`blender -b <set>.blend -P blender/arms/v4_stills.py -- out/arms/v11/thumb/<set> <frame> shot=<b|c|d> cam=src/data/arms.camera.json blur=0 q=final spp=48`.
No outer frame. The last thumbnail the owner picked had no text (Flash race), so each picture is offered clean, and
the first also with words. Files in `out/arms/v11/thumb/` (not in git):
- A, `arms-thumb-A-sixarms.png`: Peter, mask off, startled, the six arms fanned out (room, frame 222, 7.4 s).
  With words: `arms-thumb-A-sixarms-text.png`, "SIX / ARMS?" in the empty ceiling, top middle.
- B, `arms-thumb-B-masked.png`: masked Spider-Man on the porch with six fists (porch, frame 244, 8.1 s).
- C, `arms-thumb-C-fangs.png`: Morbius with both fangs bared over the Lizard's shoulder (shore, frame 581, 19.4 s).
At phone size C reads strongest (one big face); in A the face is small because the arms need the width.

## Facts
- Checked for the script (see `arms.json`): the formula and the four extra arms (#100), Connors' house, Morbius and
  the Lizard (#101), the cure from Morbius's blood (#102). 1971.
- "The last place he'd have looked" is ours, not the comic's.

## Final picks
- Thumbnail (the owner, December 17, 2026: "A without text"): `out/arms/v11/thumb/arms-thumb-A-sixarms.png`.
- Title: not picked yet.
