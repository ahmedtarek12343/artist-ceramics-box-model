# Script format

The owner's full guide is `WRITING_GUIDE.md` in this folder. Read it before writing. This page is the short version
plus the file format.

## Shape of a script

- 25 to 35 seconds, about 75 to 95 words, five to seven lines. One line becomes one scene.
- **One story, not a list.** A viewer can leave a list after any item.
- **Open one gap in the first two seconds:** a strange result with its cause missing. The first line is the twist
  itself, never a setup.
- Follow one character who wants something.
- Join the beats with "but" or "so", never "and" or "also". Each line changes the problem or makes it worse.
- Open a second, smaller question around the middle.
- Answer the first question only in the last three seconds.
- The last line should make the first line worth hearing again, so the loop pays off.
- The gap must be real and the answer true to the source.
- **No bait question on the end** (the owner, December 18, 2026; guide section 14 is withdrawn). End on the last
  fact or the narrator's own opinion, said the way a friend would say it. It still lets the Short loop.
- Length: up to a minute when every scene needs its time to be understood (the owner, the same day).

## Voice

Write the way a person tells a friend something interesting.

- Contractions, everyday words, a mix of short and medium sentences.
- No stock suspense lines ("but here's the thing", "and it gets worse").
- No chains of tiny sentences for drama, no "it's not X, it's Y" contrasts, no ellipses for suspense.
- Do not say the same consequence twice in different words.
- Years and numbers the way people say them aloud.
- Read every sentence aloud in your head. If you would not say it in conversation, rewrite it.
- The owner sent back the first Mogo draft (December 17, 2026): "Its not humane bro follow script guidelines". It was
  the but/so skeleton and nothing else: clipped summary lines, a sentence fragment for the reveal, a pun for the
  ending. The formula is the order of the beats, never the voice. Write it the way the Bag-Man script is written
  (the channel's best): full sentences a friend would say, with one or two dry observations of the narrator's own
  ("a 'kick me' sign he didn't know about"). Bag-Man is 114 words; a human line is worth going past 95 for.

## File: `script/<id>.json`

```json
{
  "title": "Working title",
  "tempo": 1.025,
  "maxPause": 0,
  "characterVoiceFx": false,
  "lines": [
    { "speaker": "narrator", "id": "hook", "text": "The first line: the strange result, cause missing." },
    { "speaker": "narrator", "id": "want", "text": "Who wanted what, so they did this." },
    { "speaker": "narrator", "id": "turn", "text": "But this happened, so the problem got worse." },
    { "speaker": "narrator", "id": "answer", "text": "The answer to the first line.", "padAfter": 0.3 }
  ]
}
```

- `id` names the line. Cue frames are looked up by line id and word.
- `tempo` plays the recording back faster without changing pitch. `maxPause` (seconds) shortens long silences; 0
  leaves them alone.
- `padAfter` (seconds) buys silence after a line for a visual beat.
- The recording must follow the text word for word, in one file, voice only.

## What to send the owner

1. The script in one copyable block.
2. Recording notes: read it exactly, one file, voice only, natural pace.
3. The facts you checked and the ones you could not confirm.
4. Anything in the wording they may not want.

Wait for the recording before building scenes. A placeholder voice (`scripts/make_vo.py`) is only for when they ask.
