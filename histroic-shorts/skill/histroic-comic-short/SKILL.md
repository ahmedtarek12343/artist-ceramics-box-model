---
name: histroic-comic-short
description: Make a Histroic-style animated YouTube Short, a 25-35 second vertical video in a 2.5D cel-shaded comic-book look (toon-shaded 3D world with ink outlines and halftone, rigged 2D character cards, comic captions and action words) built with Remotion + three.js and timed to a recorded voiceover. Use this skill whenever the user wants a new Short "like the Sentry vs Doom video", a "who would win" or comic-style story Short for the Histroic channel, asks to script, build, re-time, preview, polish or render one, wants a thumbnail, title or description for one, or shares analytics or notes about one, even if they only say "make another video in that style".
---

# Histroic comic Short

This skill captures a production workflow that was worked out over about ten rounds of feedback on one
Short ("Could the Sentry defeat Doctor Doom?"). It ships the whole project as a template in
`assets/template/`, so a new video starts from working code instead of a blank page.

What the finished thing is: a 1080x1920, 30 fps, 25-35 s Short. A toon-shaded 3D set with ink outlines
and halftone dots, characters drawn as rigged flat cards, a camera that orbits and cranes through the
space, captions that land on the spoken words, and a synthesized music and effects mix. Every cut,
gesture and sound is driven by cue frames taken from the voiceover.

Read `references/lessons.md` before making creative choices. It is the distilled feedback from the
person this channel belongs to, and most of it is not guessable.

## How to work with this user

- Their notes are short and often cut off mid-sentence ("the pacing slow a bit", "i want"). Say in one
  line how you read the note, act on it, and make the change easy to reverse. Don't stall on a question
  when a sensible reading exists.
- They care about credits. Build one thing, show it, wait. Never spawn agents or run long renders
  they did not ask for.
- You cannot hear audio or watch playback. Check what you can (still frames, loudness numbers, speech
  recognition on the mixed voice) and tell them plainly that the feel still needs their eyes and ears.
- Always show a low-quality preview first and collect notes. Render full quality only when they say so.

## Workflow

Work in this order. Each step has a checkpoint where the user sees something.

### 1. Project

If the repo already has `histroic-shorts/` (or a folder with `src/comic3d/`), use it: read
`src/scenes/SentryVsDoom.tsx` first, it is the worked example. Otherwise copy `assets/template/` into
the working directory and run `bash scripts/setup.sh` there. Reuse the existing characters, set and
overlays before writing new ones; `references/components.md` lists them with their props.

### 2. Script

Write `script/script.json` (see `references/pipeline.md` for the fields). Rules that held up:

- 25-35 s. About 75-85 words. The finished example is 27 s.
- The first line is the twist itself, not a setup ("Doctor Doom beats the Sentry... without a single
  punch."). The first on-screen caption is the same twist.
- One clear idea per line; each line becomes one scene.
- End on a question people want to answer in the comments, then cut hard so the Short loops.
- A character can have a short line (shown as a speech bubble). Keep these to one or two.
- Check facts with a web search and tell the user which ones you could not confirm.
- Ask before using words they may not want; they asked to remove "god" once.

Send the script in one copyable block with recording notes (read it exactly, one file, voice only,
punchy, short pauses). They record it themselves, usually with ElevenLabs. They did not like the
offline draft voice, so only use `scripts/make_vo.py` when they ask for a placeholder.

### 3. Voiceover in, timing out

`python3 scripts/use_vo.py path/to/voice.mp3 --video <id>` does everything: trims long pauses, applies the tempo,
aligns the words to the script, adds the character voice effect, and writes `src/data/timeline.json`
with the cue frames. Then `python3 scripts/make_audio.py --video <id>` builds the mix. The cue names
and the sound plan for a video live in `scripts/videos/<id>.py`; `SpideyDoomsday.tsx` is the second
worked example and the one to copy for a list-style video ("three clues").

Pacing settings that the user approved after calling earlier cuts slow: `"tempo": 1.1` and
`"maxPause": 0.17` in `script.json`. Use `"padAfter"` on a line to buy silence for a visual beat
(the big transformation needed 1.3 s). After any voice processing, run speech recognition on the
result and confirm every line is still there; a pitch effect once cut the end off a line.

### 4. Scenes

One scene file per video in `src/scenes/`, shaped like the example:

- A `C` object of cue frames from the timeline. Never hard-code a frame number for a story beat; a new
  voiceover must re-time the whole video by itself.
- A list of shots `{ from, push?, render }`. Each `render` returns a `ComicStage` with a camera, the
  world for that story, and the overlays for that shot.
- A world component for the story (see `BattleWorld.tsx`) that places set and characters from props.
- No `<Sequence>` wrappers around shots. Use plain `frame >= a && frame < b` checks so every start
  frame stays absolute; mixing local and absolute frames silently breaks overlays.

Build the hook first and show it. Then the rest, one scene at a time.

### 5. Check frames, then preview, then notes

`bash scripts/stills.sh "0 30 120 ..." sheetA` renders one small still per frame number into a
contact sheet. Look at one frame per shot plus the frames around every cue and transition before any
long render. This catches most problems for almost no cost: a camera inside a wall, a label over a
face, a shape that covers the frame.

Then `npm run render:preview` (half size, about 5 minutes here), send it, and ask for notes by
timestamp. Fix everything in one pass and preview again. Expect several rounds.

### 6. Full render and delivery

On approval: `npm run render`, then make an upload copy (`npm run upload-copy`), because the paper
grain makes the original around 230 MB. Verify resolution, frame count and loudness (about -14 LUFS).
Then offer the thumbnail (`npm run still:thumb`, text is a prop), a title and a description. Commit
and push to the session's branch after each round; the `out/` folder is not in git, so send the files.

## The look

- Sets are real 3D with `MeshToonMaterial`, a hard 3-step gradient map, one strong key light and low
  ambient. Flat saturated colours from a per-story palette, plus one red accent that never changes.
- Thick ink outlines by inverted hull, width in world units so near things get thicker lines.
- Halftone dots only in shadow and mid-tone, on a 45 degree grid; highlights stay clean. The materials
  write their light level into the alpha channel and the post pass reads it, which is why a dark
  colour is not automatically dotted.
- Paper grain re-seeded every 2 frames, line boil every 3 frames, a soft vignette.
- Heroes are 2D cards: parts on real joints, blob shadow under the feet, animated on twos while the
  camera moves every frame. Idle life is always on (breathing, blinks, small head tilts; masked
  characters pulse their eye glow and follow the voice loudness instead of lip-sync).
- No mascot, host or narrator character. Ever.
- Everything is deterministic: frame and fps in, seeded `random()`, never `Math.random()` or a clock.

## Making it feel 3D

The first version read as "overly 2D" even though the set was 3D. What fixed it:

- Creatures and effects that are not heroes should be real 3D shapes (`VoidShadow` is a lathe body
  with tube tendrils), so they turn as the camera moves.
- The floor needs a visible grid, and the camera needs to see it sometimes. A low hero angle hides the
  ground; mix in higher three-quarter views, crane moves and over-the-shoulder shots.
- Orbit 20-30 degrees around a subject during a shot so foreground, card and background slide apart.
- Things that travel (a bolt, a tendril) should travel in depth, with `Bolt3D` or `InkTube`.
- Fog on the toon set, embers drifting at different depths, shadows on the floor.
- In 9:16 the horizontal field of view is only about 27 degrees. Set dressing must sit near the centre
  line or far away or it is never on screen. Keep the zone where cameras sit clear of geometry, and
  keep forward-reaching 3D parts behind any card that stands in front of them.

## Hook and pacing

- Frame 0 must be the most striking image, with the twist caption already up, and the first spoken
  word must start immediately.
- Show the twist happening inside the first 1.5 s. In the example the bolt hits on the word "beats".
- One clear subject at frame 0. The published Short had 53.6% "stayed to watch"; the likely cause was
  an opening frame with too many elements and a small subject. See `references/lessons.md`.
- Faces big, bodies solid, bright palette, no near-blank or near-black screens, and labels next to
  their subject in the middle band. These six refinements are spelled out in `references/lessons.md`
  and apply to every video.
- Give a reason to stay: promise a count in the first line ("three clues"), stamp each one as it
  arrives, keep a small "CLUE 2 OF 3" tag up, and save the best for last.
- After the hook: one clear event per beat, roughly every 1.5-2 s, each on an emphasised word. Every
  second was "too much going on"; nothing between beats was "slow".
- Scene changes use the eased panel push (10 frames, no bounce). Straight cuts only for a change of
  angle inside the same moment. Whip-pans only inside the hook.
- The climax gets room. When the story turns, show each step: cause, travel, hit, change, result.

## Sound

- No whooshes. One sound per big story beat, not one per cut.
- Effects are layered (low thump, body, click) and share one reverb. Quiet wind and fire underneath.
- Music follows the story in sections: it builds, drops out before a big hit, and returns.
- Keep character voice effects the same length as the original line, and as loud.

## Things that go wrong

- Rendering several stills in parallel can hang on bundling. `stills.sh` runs them one at a time.
- Headless machines without a GPU need `--gl=swangle` and often `--browser-executable`.
- A character card seen from behind shows its layers in the wrong order. Rotate the card to face the
  camera, or use the silhouette mode for back views.
- The Sentry and Doctor Doom are Marvel characters. Say once, plainly, that fan content can be claimed
  or demonetised, then carry on.

## Reference files

- `references/lessons.md`: what the user said about each version and what fixed it. Read first.
- `references/components.md`: every reusable component with its props, and how to add a character.
- `references/pipeline.md`: `script.json` fields, the cue list, commands, audio layers, render flags.
- `assets/template/`: the full project, with the Sentry vs Doom Short as the worked example.
