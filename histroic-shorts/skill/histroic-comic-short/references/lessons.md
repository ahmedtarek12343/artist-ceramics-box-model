# Lessons from the first Short

What the channel owner said about each version of "Could the Sentry defeat Doctor Doom?", and what
changed in response. Their words are quoted as written. Use this to avoid repeating the same rounds.

## Contents
- The feedback, version by version
- What they liked
- Rules this produced
- Analytics from the published Short

## The feedback, version by version

| Version | What they said | What fixed it |
|---|---|---|
| Hook test | "I like it a lot honestly" | Keep the look: toon set, outlines, halftone, cards, captions. |
| v1 (draft voice) | "we need more action each 2 seconds something happening", "the tts isnt good", "remove the word God" | They record the voice themselves. More beats. Line changed to "ripped an Avenger in half". |
| v2 (their voice, lots of action) | "Make the hook better"; then "whooshes are so extra", "a lot of sfx going on", a line was cut off | Hook rebuilt so the twist happens on screen. All whooshes removed, effects cut from about 75 to 21. A pitch effect had lengthened a line and its end was trimmed: fixed and verified with speech recognition. |
| v3 | "after the hook too much going on and the transitions aren't the best they could be smoother" | One continuous camera move and one event per beat after the hook. Scene changes became eased panel pushes. |
| v4 | "The switch up to the Void is rushed like I didn't even get he switched up and that doom hit him", "doom sfx for hit is bad", "the pacing slow a bit" | The turn became five visible steps (fire, bolt crosses, hit, colours drain, eruption) with added silence. Buzzy zap replaced by a thump-crack-ring blast. Some beats restored. |
| v5 | "still feels overly 2D" | 3D Void, floor grid, braziers, pillars, fog, orbit and crane cameras, 3D lightning, over-the-shoulder shots. |
| v6 | "make it better... better paced better sfx" | Real music bed in sections, layered effects with shared reverb, ambience, more character detail, sky lightning, embers, vignette, impact frames. |
| v7 | "The pacing is slow bro" | Voice at 1.1x tempo, pauses capped at 0.17 s, pushes 10 frames, music at 112 bpm. 33.3 s became 27.1 s. |
| v8 | "Add effects when void was consuming him make it more engaging" | Tendrils coiling around him in 3D, his light shattering into shards, rumble and colour split, black iris wipe into the next shot. |
| v9 | "Render full quality" | Approved. |
| Thumbnail | "i dont want white frame also the text could be something" | No outer frame; three text options offered. |

## What they liked

- The art style from the first test. They said it is "different and good" and might make people stay.
- The busy opening: "a lot of things are happening at the start... that's what attracts".
- Seeing a low-quality preview and marking notes before any full render.

## Rules this produced

**Pacing.** They swing between "too much" and "slow", so aim for the middle from the start: a packed
hook, then one clear event every 1.5-2 s on an emphasised word, total length 26-30 s. Speed the read up
(tempo 1.1, pauses capped at 0.17 s) rather than adding more events. When they say slow, shorten time;
when they say too much, remove simultaneous layers (shake + flash + speed lines + word at once).

**The turning point needs steps.** Any moment where the story flips has to be shown as a chain the
viewer can follow: who did it, the thing travelling, the hit, the change, the result. Buy the time
with `padAfter` in the script, then fill it with effects so it is not dead air.

**Sound.** No whooshes on cuts. Few, good effects. Buzzy or bleepy synth sounds read as "bad sfx";
build each effect from a low thump, a body and a click, and put them all in one reverb. Music should
change with the story. Never let processing change the length of a spoken line.

**Depth.** Flat cards in front of a flat backdrop feel 2D no matter how the set is shaded. Depth comes
from things sliding past each other, so it needs camera moves, a visible floor, objects at several
distances, and at least the non-hero elements in true 3D.

**Transitions.** Springy slides and whip-pans felt rough in the body of the video. An eased push with
a thin white gutter felt smooth. Keep whips for the hook only.

**Words.** Ask before using religious or otherwise loaded words.

## Analytics from the published Short

Two hours after publishing: about 1,500 views, 53.6% stayed to watch, 46.4% swiped away, 4.9 hours of
watch time, 20 likes. Views were above the channel's typical line.

Reading: about 800 viewers stayed and they watched roughly 22 of 27 seconds, so the body of the video
holds. The loss is in the first second. Likely causes, in order (not confirmed, the retention graph
was not available yet):

1. Frame 0 had too many elements at once (lightning, a creature, speed lines, an action word, a
   two-line caption, a zoom) and the main character was small in the frame.
2. The twist landed about a second in; the opening image showed the hero looking strong, which did
   not match the caption.
3. The hero is a niche character. The better-known face should be first on screen.
4. A new channel is tested on a cold, broad audience first.

For the next hook: one big simple image at frame 0, the best-known character first, the hit already
happening, one short caption and no action word, first word spoken immediately. Ask for the retention
graph a day after publishing and read where the drop is before changing anything else.
