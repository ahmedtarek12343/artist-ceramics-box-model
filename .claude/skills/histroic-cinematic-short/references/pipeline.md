# Pipeline: cues, sound, voice, rendering

## Files for one video (`<id>`)

| File | What |
|---|---|
| `script/<id>.json` | the script |
| `scripts/videos/<id>.py` | the cue list and the sound plan |
| `src/data/<id>.timeline.json` | written by `use_vo.py`: cue frames, line and word times, loudness |
| `public/audio/<id>/mix.wav` | written by `make_audio.py` |
| `src/scenes/<Scene>.tsx` | the scene, registered in `src/Root.tsx` |

## Cues

`scripts/videos/<id>.py` names the frames the scene needs. `wf(line, word)` is the frame a word is spoken; `st(line)`
is the frame a line starts.

```python
def cues(wf, st, L, FPS, x):
    return dict(
        home=wf("hook", "home"), better=wf("hook", "better"),
        turn=st("turn") - 3, alive=wf("turn", "alive"),
        end=round(x["total"] * FPS) + 9,   # a short tail after the last word for the loop
    )
```

In the scene: `const C = timeline.cues;` then time everything from `C.something`, with small offsets. A visual
reaction should land zero to three frames before its word.

## Sound plan

In the same file, `audio(C, FPS)` returns the effects list. Each entry is
`(sound, frame, volume, pan, options)`.

```python
effects = [
    ("sfx_thud", t_land, .4, 0.0),                                   # the landing
    *[("sfx_knock", round(t_walk + 9 + 15.8 * k), .07, 0.1, step) for k in range(1, 5)],   # footsteps
    ("ping", C["alive"] - 3, .24, 0.25),                             # the monitor
]
```

- One sound for each thing that visibly happens. Comment each line with its on-screen source.
- Quiet. No whooshes. Laughs, grunts and gasps are real recordings of people, on the frame the face does it (since December 28, 2026).
- The mix targets about -14 LUFS. Lock the picture's timing before the sound; a timing change means re-running it.

## Commands

```bash
python3 scripts/use_vo.py path/to/recording.mp3 --video <id>     # trims pauses, aligns words, writes the timeline
python3 scripts/make_audio.py --video <id>                        # builds public/audio/<id>/mix.wav
npx tsc --noEmit                                                  # type-check after every edit
node <skill>/scripts/stills.mjs $PWD <Comp> out/chk/a 0.5 0 30 120   # stills, files s<frame>.png
python3 <skill>/scripts/sheet.py out/chk/a sheet.jpg 0,30,120 6 0.5  # contact sheet: frames, columns, scale
bash scripts/prender.sh <Comp> out/<id>-preview-v1.mp4 audio/<id>/mix.wav 4 --scale=0.5 --jpeg-quality=80 --crf=24
bash scripts/prender.sh <Comp> out/<id>-full.mp4 audio/<id>/mix.wav 4 --crf=16
```

- `stills.mjs` bundles once and renders many frames. It has the path of the headless Chrome hard-coded; change
  `browserExecutable` if yours differs.
- `prender.sh` renders the video in four parts at once and joins them, because software rendering uses one core per
  browser.
- After any voice processing, check that every line is still in the result.

## Checking a preview

Make a contact sheet of the finished video, one frame every half second, and look at all of it before sending. Then
send it and say that sound and pacing need the owner's ears.

## A world-only pass

A composition can render the sets and camera with no characters or lettering (a `sets` flag that makes the character
helper return nothing). It is a quick way to judge the look, light, camera moves and dissolves on their own.
