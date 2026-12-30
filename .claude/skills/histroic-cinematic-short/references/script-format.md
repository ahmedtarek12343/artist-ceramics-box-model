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
- **The end invites comments, said like a friend** (the owner, December 21, 2026: "bait for people to comment ... in a humane
  way"): our own theory, then "but if you think one of those traps gets him first, tell me which one". Never a cringy question
  tacked on ("So who do you blame?", sent back December 18). It still lets the Short loop.
- Length: 24 to 34 seconds, 85 to 115 words in their ElevenLabs voice (the owner, December 28, 2026; it replaces "up to a minute").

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
  "maxPause": 0.08,
  "characterVoiceFx": false,
  "lines": [
    { "speaker": "narrator", "id": "hook", "text": "The first line: the strange result, cause missing." },
    { "speaker": "narrator", "id": "want", "text": "Who wanted what, so they did this." },
    { "speaker": "narrator", "id": "turn", "text": "But this happened, so the problem got worse." },
    { "speaker": "narrator", "id": "answer", "text": "The answer to the first line." }
  ]
}
```

- `id` names the line. Cue frames are looked up by line id and word.
- `tempo` plays the recording back faster without changing pitch. `maxPause` (seconds) is the longest silence left between
  two words, 0.08 unless the file says otherwise (`quietDb`, -33, is what counts as silence). `use_vo.py` prints every pause it leaves.
- **Never a pause in the voice** (the owner, December 28, 2026: "we can't have pauses in the voice ... it needs to be smooth with me always talking a pause
  can cause a swipe"). `padAfter` (silence after a line for a visual beat) is an old tool: don't use it. A picture that needs more time starts before its words
  and runs on under the next line.
- The recording must follow the text word for word, in one file, voice only.

## Twist first, a scene every 2 to 3 seconds (the owner, December 24, 2026)

"always remeber yea we need the twist at the start the craziest thing then the script follows nad to make it enagging and
humane we split the script into 2 or 3 seconds scene each for engagement and priortize camera moves and animations".

- **Line one says the craziest thing in the video**, plainly ("One Spider-Man is thousands of spiders wearing his suit"),
  not a tease of it ("there's a Spider-Man with no man inside the suit"). The rest follows from it. What the end still
  holds: how it happened, and our own view of it.
- **It is told as a story, opened at its peak** (the owner, later the same day: "i dont like the one third second and stuff
  lets just make it a story and drop the viewer at the peak first so he stays then start the tale", and when the script came
  back with one character instead of three: "bro u forgot the idea we wanted 3 craziest spiderman variants and their tale
  in a quick way"). The subject stays what they asked for; only the telling changes. No countdown words. Scene one is the
  peak moment of the craziest one, already happening; one line says what joins the three; then each tale, quick; the last
  tale is the one from scene one, and the last line is our view of it and leads back into scene one.
- **One line of the file is one scene of 2 to 3 seconds**: six to nine words at their pace, twelve at most. A long sentence
  is cut at its commas into scenes; it must still read as one sentence a person says, never as chopped drama.
  `script/spidervariants.json` is the pattern.
- **Every scene is planned as a camera move and an action first**: who does what, and how the camera travels while he does
  it. If a scene has only new words to offer, merge it into its neighbour or give it something to do.
- The check before the script is shown: no line over twelve words, none under five unless the next one is long.

## One scene, and they talk (the owner, December 29, 2026)

"The script sounds AI", "they look like they were made by a person", "how they drift between the stories". What 53 Shorts of others say, and what we do about it ("It feels AI" at the end of `lessons.md`):

- **One scene, blow by blow**, in one place or on one chase: who does what to whom, what he expected, what comes back. Every line is caused by the line before ("so", "but", "then"). Not a life in thirty seconds, not eight places.
- **At least two lines are said by the people in it**, in the narrator's mouth ("Superman goes, that wasn't me"), three to six words, in character, each with a face and a gesture to draw. What they say is ours and stands for what really happens there; a line that is in the comic is told in our words. The owner is told which is which.
- **One comparison with a thing from the street** (it hits like a garbage truck), and it can be drawn.
- **A picture can carry a joke alone.** If the picture shows it, the words leave it out (the sore hand after the handshake).
- **The first line is shouted**, and the notes for the voice say so.
- About 100 words. `script/spidermansuperman.json` is the pattern, with `spidermansuperman-elevenlabs.txt`.
- When the recording comes: measure how far it goes up and down before anything is timed to it, and tell the owner the number (12 is what the big channels have, under 10 is flat).

## Plain sentences, never a punchline on every line (the owner, December 30, 2026)

"It's sounds slop the script" (the first script of "Which Spider-Man Could Beat Doctor Doom?"). Each of its lines ended on a clever comparison ("like a stolen bike", "only has one volume", "for a living"). That is what slop is in a script: not wrong facts, but every line trying to be quotable.

- **Most lines are plain**: who does what, and what happens then. Read `script/spidervsdoom.json` beside `script/spidervsdoom.v1.json`.
- **One comparison in a whole script at most.** Count the lines that end on a joke or a "like a ..." before it is shown: more than two, rewrite.
- **The joke is in what they do**, said straight (Doom gets the suit off him by yelling his own name), and it is a picture.
- **In a versus film a feat comes up because of the fight** ("so Spidey goes cosmic. Last time, one punch put the Hulk in orbit"), joined by "but" and "so"; never a row of facts.
- **The second line says what the film is about** in the plainest words ("it depends which Spider-Man").
- **Whole sentences**, no half sentences for effect.
- What the big versus Shorts sound like (read December 30): one person arguing out loud, or two voices trading feats. None of them is witty line by line.

## What to send the owner

1. The script in one copyable block.
2. Recording notes: read it exactly, one file, voice only, natural pace.
3. The facts you checked and the ones you could not confirm.
4. Anything in the wording they may not want.

Wait for the recording before building scenes. A placeholder voice (`scripts/make_vo.py`) is only for when they ask.
