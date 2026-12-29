---
name: histroic-cinematic-short
description: The full method for making a Histroic YouTube Short in the cinematic style, with flat 2D character cards acting inside a detailed, sunlit 3D world, a camera that keeps travelling, match dissolves instead of plain cuts, and a human-sounding one-story script timed to a recorded voice. Use this whenever the user wants a new Short, a script for one, better character animation or acting, better transitions or camera moves, a more detailed 3D set or lighting, a new character card, or says a video looks flat, stiff, dark, slow or "not like the reference". Also use it to re-time a video to a new voice recording or to render check stills and previews.
---

# Histroic cinematic Short

A 25 to 35 second vertical Short (1080x1920, 30 fps) built in Remotion 4 with `@remotion/three`. Characters are
flat ink-outlined cards on joints. The world is real 3D with hard sunlight. The camera rarely stops. Everything is
timed from the voice recording, so a new recording re-times the whole video by itself.

The project lives in `histroic-shorts/`. Run every command from that folder.

## Order of work

Each step ends with something the channel owner can look at. Do not skip ahead; they pay for every render.

1. **Script.** Write it to `references/script-format.md` and the owner's own `references/WRITING_GUIDE.md`. Send it
   in one block. They record the voice themselves.
2. **Voice in, timing out.** `python3 scripts/use_vo.py <recording> --video <id>` writes the timeline with a cue
   frame for every word you named. Then `python3 scripts/make_audio.py --video <id>` builds the mix.
3. **Scene.** One file in `src/scenes/`, a list of shots, each shot one continuous camera move. See
   `references/camera-and-transitions.md` and `references/acting.md`.
4. **Check stills.** Render a handful of single frames and look at them before any long render:
   `node <skill>/scripts/stills.mjs $PWD <Comp> out/chk/a 0.5 0 30 120` then
   `python3 <skill>/scripts/sheet.py out/chk/a sheet.jpg 0,30,120 6 0.5`. Look at the frame before, on and after
   every pose change, contact, impact and transition.
5. **Low-quality preview.** `bash scripts/prender.sh <Comp> out/<id>-preview-vN.mp4 audio/<id>/mix.wav 4 --scale=0.5 --jpeg-quality=80 --crf=24`.
   Send it and ask for notes by timestamp. Keep every version; never overwrite one.
6. **Final render** only when they approve: the same command without `--scale` and with `--crf=16`.
   Then thumbnail, title, description.

You cannot hear audio or judge pacing by watching. Say so plainly each time you send a preview.

## Which reference to read

| Working on | Read |
|---|---|
| A script, a hook, a title | `references/script-format.md`, then `references/WRITING_GUIDE.md` |
| Camera moves, cuts, dissolves, captions | `references/camera-and-transitions.md` |
| Poses, walks, faces, hands, reactions | `references/acting.md` |
| A new character or changing a card | `references/characters.md` |
| Sets, sunlight, night, depth of field | `references/sets-and-light.md` |
| Anything built in Blender (world, light, shading, camera, transitions) | `references/blender-production.md`, then `references/blender-pipeline.md` |
| Cue frames, sound, voice, rendering | `references/pipeline.md` |

## The look in one paragraph

Flat cartoon characters with expressive faces stand in a physically lit 3D place: saturated buildings with modelled
windows, hard sun with long shadows, a blue sky with soft clouds, glossy surfaces that reflect. The lens is wide and
close, often low. The camera is nearly always travelling. A change of place or time is a camera flight or a short
cross-dissolve matched on a shape that stays put. Something new happens every one to two seconds.

## Rules the owner set

These came from their notes on earlier versions. Each one fixed a real complaint.

- **Frame 0 is one big, simple image with the action already happening**, and the first word starts at once. A busy
  opening frame with a small subject lost viewers.
- **No T-poses, no silhouette characters, no limb clipping.** An arm passing through horizontal on its way down reads
  as a T-pose for a frame; lead the move with the elbow instead.
- **Arms never draw over a body or face by accident.** Check every pose change in a still.
- **Captions and source tags never sit over a face.** Captions go low-centre.
- **Every sound has a source on screen.** Quiet effects, no whooshes. People react out loud, six times in a film at most, each a whole recording with the right feeling: "The gasps and grunts" at the end of `lessons.md`.
- **Facts are verified; rumours are labelled.** Tell the owner which facts you could not confirm.
- **No gore. Never the word "god".** No mascot or host character.
- **The last frame meets the first** so the Short loops.
- **Nothing pops in or out of a shot.** A character in frame at the end of a shot leaves it, or the cut hides it.
  (A whip past the Human Torch made him fill the frame and vanish.)
- **A screen that must be read stays up for a second or more.** Half a second was "too fast".
- **Anything in a container stays inside it**, including when it grows or lunges.
- **Aim a push-in at something worth looking at, in focus.** A push into the corner of a window pane was sent back.
- **No stretch where nothing happens.** Something new every one to two seconds.
- **A what-if ends on our theory and asks for theirs in the same breath**, like a friend would (CLAUDE.md, "The ending").
- **Short answers.** Read a terse note, say in one line how you understood it, act, and keep it reversible.

## Things that go wrong

- Rendering needs `--gl=swangle` on machines without a GPU; `prender.sh` and `stills.mjs` already pass it.
- `out/` is not in git. Send files to the owner directly, and commit and push the code after each round.
- A shot must use absolute frame numbers. Do not wrap shots in `<Sequence>`; mixing local and absolute frames breaks
  overlays without an error.
- Never hard-code a frame number for a story beat. Take it from a cue, or the next recording breaks the video.
- Everything is deterministic: frame in, seeded `random()`, never `Math.random()` or a clock, because Remotion renders
  frames out of order.
- Check stills cost 7 to 9 seconds a frame on the detailed city. A full preview takes 12 minutes or more. Look at
  stills first.
