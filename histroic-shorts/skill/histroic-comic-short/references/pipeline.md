# Pipeline

Run everything from the project folder (the template, or `histroic-shorts/` in the repo).

## Contents
- Setup
- script/script.json
- Voiceover to timing
- Cue frames
- Audio mix
- Checking and rendering
- Thumbnail, title, description

## Setup

```
bash scripts/setup.sh              # node + python packages, speech-timing model (~460 MB)
bash scripts/setup.sh --rhubarb    # also Rhubarb Lip Sync, for lip-syncing a spoken line
bash scripts/setup.sh --tts        # also the offline draft voice
```

The template ships without audio files (they are large, and the voiceover belongs to its video). The
worked example therefore renders only after a voiceover has been processed, or silently with
`--props='{"audio":false}'`.

## script/script.json

```json
{
  "title": "Could the Sentry defeat Doctor Doom?",
  "tempo": 1.1,
  "maxPause": 0.17,
  "characterVoiceFx": true,
  "lines": [
    {"id": "hook", "speaker": "narrator", "text": "Doctor Doom beats the Sentry... without a single punch.", "gap": 0.3},
    {"id": "spell", "speaker": "doom", "text": "One spell is all I need.", "gap": 0.2, "padAfter": 0.35},
    {"id": "no", "speaker": "sentry", "text": "No!", "gap": 0.35, "padAfter": 1.3}
  ]
}
```

- `id`: used to look words up when building cues. `speaker`: narrator or a character.
- `tempo`: playback speed of the read, pitch unchanged. `maxPause`: every pause is cut to this length.
- `padAfter`: seconds of silence inserted after a line, to make room for a visual beat.
- `characterVoiceFx`: when the user reads every line in one voice, character lines get an effect.
- `gap` is only used by the draft voice (`make_vo.py`).

## Voiceover to timing

```
python3 scripts/use_vo.py path/to/voiceover.mp3
```

It writes `public/audio/vo.wav`, the lip-sync cues for the shouted line, and `src/data/timeline.json`
(line and word times, per-frame loudness, cue frames). The recording must follow the script word for
word. It prints how much of the script it heard; under about 90% means the read differs from the text,
so ask for the final wording. If it prints "estimated", the speech model is missing.

`scripts/align.py` can be run on its own to see line times: `python3 scripts/align.py voice.wav`.

## Cue frames

Each video has an id and one file, `scripts/videos/<id>.py`, with two functions. `cues(wf, st, L,
FPS, x)` returns one named frame per story beat, taken from the frame a word is spoken
(`wf("power", "million")`) or a line starts (`st("plan") - 3`). `audio(C, FPS)` returns the sound
plan built on those same names. The scene file reads the same names from the timeline JSON, so
picture and sound cannot drift apart.

`wf` strips punctuation before matching, hyphens included: look up "spiderman", not "spider-man". A
word it cannot find silently falls back to the first word of the line, so print the cue list and
check that the frames rise in order.

The first video has the id `sentry` and uses `script/script.json`, `public/audio/` and
`src/data/timeline.json`. Any other id uses `script/<id>.json`, `public/audio/<id>/` and
`src/data/<id>.timeline.json`:

```
python3 scripts/use_vo.py script/spidey-voiceover.mp3 --video spidey
python3 scripts/make_audio.py --video spidey
```

## Audio mix

Layers: voice, music (pulse, drums and pads chosen per story section), effects (one entry per big
beat, through a shared reverb), ambience. `audio()` returns `effects` as `(sound, frame, gain, pan)`
tuples, a `section(t)` function for the music, `pads`, `growls` and `bpm`. Sounds available:
thunder, impact, boom, blast, crackle, rip, swell, riser, stamp, thwip, ping, glitch, pop, squelch.
The script prints the levels relative to the voice; music should sit around -18 dB under speech.

## Checking and rendering

```
bash scripts/stills.sh "0 30 120 300" sheetA      # contact sheet in out/chk/
npm run dev                                        # Remotion Studio
npm run render:preview                             # half size, low quality
npm run render                                     # full 1080x1920
npm run upload-copy                                # smaller file for uploading
```

On a machine without a GPU add `-- --gl=swangle`, and if Remotion cannot find a browser,
`--browser-executable=/path/to/chrome-headless-shell`. For stills, put those in `REMOTION_FLAGS`.
A 27 s preview takes about 5 minutes on 4 cores, the full render about 6.

Verify after a render: `ffprobe` for size and frame count, and loudness with
`ffmpeg -i file.mp4 -af ebur128 -f null -` (aim for about -14 LUFS).

## Thumbnail, title, description

```
npx remotion still src/index.ts Thumbnail out/thumbnail.png --frame=20 --props='{"text":"HE LOST?!"}'
```

Offer two or three texts of 2-3 words. No outer white frame. Shorts mostly show a frame from the
video, so also name one or two good frames to pick at upload. Title under about 60 characters stating
the twist; description of three short lines ending with the comment question, a fan-content line when
the characters belong to someone else, then hashtags.
