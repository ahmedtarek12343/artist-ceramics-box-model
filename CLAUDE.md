# Histroic Shorts: standing rules

The channel owner has sent guides and notes over many sessions. They live in this repo. This page is loaded at the
start of every session: it says which guide to read before which kind of work, and repeats the rules that get
forgotten. The guides are not optional, and "I didn't open it this session" is not an excuse.

The project is in `histroic-shorts/`. Run commands from that folder.

**Start with `histroic-shorts/STATUS.md`**: which film is in progress, what is running, what waits for the owner. Carry on with that film. On December 28, 2026 two sessions refused it halfway and
stopped its render, and the owner lost hours ("We keep losing work and we keep losing everything we did"). Update the page before a session ends: chats get deleted, files stay.

## The standard: the last two films (the owner, December 28, 2026)

"look at last thor and sentry and spider and peter and miguel these are the neew ones and u would always create a sheet for character animations as i told u they need to be so
expressive new things every scene they need to be expressive and animate well and good pacing like the thor v sentry and the spiderman ones good camera always moving please bro bring
the rules back". So every new Short is measured against `out/spidervariants-full-v1.mp4` and `out/thorsentry-preview-v4.mp4`, and nothing is shown before this list is true:

1. **The people** look like `thor2`, `sentry2`, `scarlet`, `peter`, `miguel` beside them on one sheet: the same head size and neck, a drawn face, hard shade. Never the old plain cards
   (`kid`, `bob`, `banner`, `connors`...). A look the owner likes is locked: `sim`, `ironclassic` and `pepper` ("i like the tony and superior models and pepper") are not touched again.
2. **Two sheets for every character before any scene**: faces and moves, `python scripts/act_sheet.py <who> ...`. Looked at, then sent.
3. **The face changes inside every shot**, and whoever is not acting reacts a few frames later. Three cells in a row with the same drawing: something is added.
4. **A new picture about every 0.8 to 0.9 s** (the median of both films; none over 2.5 s, and those are fights or one long take), each with its own size, angle and lens.
5. **The camera moves in every shot**, closer, round and levelling at once: the table "The camera positions to keep" in `camera-and-transitions.md`.
6. **Motion blur in every shot** (`shutter` 0.4; 0.7 in a fight or a throw, drawn six times a frame).
7. Hands keyed as places, walks with planted feet, contact on the spot, `--clash` on every frame ("How a card moves" in the hero-cards skill).
8. **The hero everybody knows is in the very first picture, and still there at 0.8 s.** Both are looked at as small as a stamp, beside the first frame of the paper bag, before a preview goes out and again before a full render. If he is not, the owner hears it in one line
   first, even after "full render". (Superior Iron Man opens on a phone and a stranger; Iron Man drops in at 1.3 s. Of its first 150 people 31.5% stayed: the last section of `lessons.md`.)

## Which guide to read first

| Before you... | Read in full |
|---|---|
| pitch an idea or start a new video | "Before every video: count first" in `histroic-shorts/skill/histroic-comic-short/references/lessons.md`: count, then pitch (the owner, December 26, 2026: "always analyse before making videos about what works what gets views and what we should do we need engagement subs likes and actually to [make] enjoyable content as well") |
| write, pitch or edit ANY script, hook, title or description | `histroic-shorts/script/SCRIPT_GUIDE_SHORTS.md` and `histroic-shorts/script/WRITING_GUIDE.md` (both the owner's), then `.claude/skills/histroic-cinematic-short/references/script-format.md` |
| start a new Short, or re-time one to a new recording | `.claude/skills/histroic-cinematic-short/SKILL.md` and its `references/pipeline.md` |
| animate or pose anyone, stage a fight, a grab or a bite, light or film a 3D shot | `.claude/skills/histroic-cinematic-short/references/animation-rulebook.md` (the owner's master rulebook), `.claude/skills/histroic-acting/SKILL.md` and `.claude/skills/histroic-cinematic-short/references/acting.md` |
| move the camera, cut, dissolve, place captions | `.claude/skills/histroic-cinematic-short/references/camera-and-transitions.md` |
| build or light a set | `.claude/skills/histroic-cinematic-short/references/sets-and-light.md` |
| design the look, a character, a camera move or a set for the Doom Short or anything after it | `.claude/skills/histroic-cinematic-short/references/premium-bible.md` (the owner's newest guide, December 21, 2026: "i want a change"; it beats the older look rules) |
| build anything in Blender (sets, sky, light, shading, camera, transitions) | `.claude/skills/histroic-cinematic-short/references/blender-production.md` (the owner's guide), then `references/blender-pipeline.md` |
| add or change a character | `.claude/skills/histroic-hero-cards/SKILL.md` and `.claude/skills/histroic-cinematic-short/references/characters.md` |
| put a card in a Blender set, or build a scene with cards (from the Spider-Man variants Short on) | `.claude/skills/histroic-cards-in-3d/SKILL.md` (the sheet first, the take, the cut-out, light, rim, moving cards, cards that touch) |
| reach for a tool (beat check, film styles, number graphics, pixel effects, physics, Blender MCP) | `references/blender-pipeline.md`, section "The seven tools the owner asked us to use" |
| choose sounds, thumbnails, pacing, or wonder what they liked before | `histroic-shorts/skill/histroic-comic-short/references/lessons.md` (their feedback, video by video) |

When the owner gives a new rule, write it into the guide it belongs to and, if it is the kind that gets forgotten,
add a line here. Commit and push it in the same turn.

## What the channel is (the owner's words, December 2026)

Strange true stories and little-known characters from the comics (Spider-Man, Injustice, Green Lantern and the
rest) that most fans never heard of. Other channels show the comic panels; we draw and animate the whole story. That
is the edge: pitch only stories that are worth seeing animated.

December 18, 2026, after the six-arms numbers: "we need more interesting ideas for our videos people love ranking and
fights and comparing". So fights, rankings and comparisons are wanted now (the earlier "not who would win, not power
rankings" is withdrawn): a real fight from the comics we can animate blow by blow, a ranking or a comparison told as
one story with a winner the viewer can argue with. Every claim is still checked against the comic.

December 21, 2026, the direction they want for the channel: "trying to put hero's and characters into different situations
and the viewer would comment if that would be possible or no and we say our theory". So: one hero or character, one real
situation, one open question the picture raises (would it work? does he make it?), acted out step by step with real facts,
and our own theory said plainly in the last line. What is ours is that the whole thing is played out, never only talked
about. The arguing comes from the theory itself, and the last line invites it (see "The ending" under Scripts). The Flash at Pompeii and Nathan Drake at
the first emperor's tomb are the first two. See "The next format" in `lessons.md`.
The script says it is a what-if (the owner, same day): "make a hook sentence then like say what's happening cause people may
think this actually happened or was in a game". But a line that explained it was sent back: "Line is too long I want it
infused in the script and to sound humane". So: the hook, then two or three words inside the story ("Let's say he broke into
the tomb of ..., which is a real place"), and "he'd" in the last line. Never a sentence that only explains the video.

## Scripts (the ones that keep getting broken)

- Sound like a person telling a friend the story. No trailer voice, no stock suspense phrases ("but here's the
  thing"), no fake contrasts ("it's not X, it's Y"), no chopped-up tiny sentences for drama, no ellipses, no em
  dashes, no generic endings ("could you handle it?").
- Years and numbers are written the way they are spoken ("back in nineteen sixty-seven"), only when the year
  matters, never as a row of "In [year]" sentences.
- 25 to 35 seconds was the rule; on December 18, 2026 the owner said "the video can be longer no problem can tolerate
  till 1 min" so that "each scene be understood". So: as long as the story needs for every scene to be understood, up
  to a minute (about 3 words a second in their voice), one line per scene. Longer is allowed, never padding.
- 24 to 34 seconds again (the owner, December 28, 2026, after the count showed our views fell when our Shorts got longer:
  "make the thor vs sentry from 24 to 34 with the script"). This beats the minute above. About 85 to 115 words in their
  ElevenLabs voice (3.4 to 3.5 words a second once the pauses are cut); aim for the middle. How the count went: the end of `lessons.md`.
- Twist first, a scene every 2 to 3 seconds (the owner, December 24, 2026, on the Spider-Man variants script): "always remeber
  yea we need the twist at the start the craziest thing then the script follows nad to make it enagging and humane we split
  the script into 2 or 3 seconds scene each for engagement and priortize camera moves and animations". So: the first line
  SAYS the craziest thing of the whole video outright (never a tease of it), and the script follows from it; what is held
  back for the end is how it happened and what we think of it. This beats "the hook must not give it away" below. Every 2
  to 3 seconds of voice (six to nine words) is its own scene, one line in the script file, still sentences a person would
  say (a scene may be one clause of a longer sentence). Each scene gets its own camera move and its own action, planned
  before anything else about the scene: a scene where only the words change is cut.
- Told as a story, opened at its peak (the owner, same day, on the ranked version of that script): "i dont like the one
  third second and stuff lets just make it a story and drop the viewer at the peak first so he stays then start the tale".
  I read that as ONE character and cut the other two, and was corrected: "bro u forgot the idea we wanted 3 craziest
  spiderman variants and their tale in a quick way". So: the subject they asked for stays whole (three variants means
  three), and a note about HOW it is told never shrinks WHAT it is about. No countdown words ("third", "second", "number
  one"). The first scene IS the peak moment of the craziest one, already happening (the suit is cut open and the spiders
  pour out); one line says what joins them ("one of three Spider-Men who aren't even human"); then each one's tale, quick,
  two to five scenes; the last tale is the one the hook opened on, and the last line is our view of it, leading back into
  scene one. `script/spidervariants.json` is the pattern.
- The STAY formula (guide section 13): one comic story, never a list. One gap opened in the first two seconds.
  Follow one character who wants something. Beats joined with "but" or "so", never "and" or "also". A second,
  smaller question in the middle. The answer held back until the last three seconds: the hook must not give it away.
  The last line makes the first worth hearing again, so the loop pays off.
- The ending (the owner, December 21, 2026): "Let's make at the end bait for people to comment like what do they would happens
  but make it in a humane way". So a what-if ends on our own theory and then asks for theirs in the same breath, the way a
  friend says it: "I think he'd get out alive with nothing in his hands, but if you think one of those traps gets him first,
  tell me which one." Our side first, answerable in one word, about things they just watched, no question mark tone, never
  "comment below" or "what would YOU do". The next rule still says what a cringy one sounds like.
- That bait is withdrawn (the owner, later the same day, on the Doom script's "so if you've got a name, let's hear it"): "the
  bait at the end is corny and obbious bait to comment". So the last line never asks the viewer for anything, in any
  wording: no "tell me", "give me the name", "let's hear it". It is the narrator's own honest thought, left there for a fan
  to disagree with ("I keep trying to think of who's supposed to beat him, and honestly, I've got nobody").
- Never "honestly", and never slop (the owner, December 28, 2026, on the Superior Iron Man script): "it feels slop bro also the honestly at the end always like sound ai keep in ur rules
  we need it humane and natural also a little bit.fun or brainrot to add the creative element". So: no "honestly", "to be honest", "let's be real" or any other word that announces an opinion:
  just say the opinion. A script is not a row of facts with "then" between them: it has jokes of its own that come out of the story (a small silly detail said with a straight face, one or two
  properly absurd pictures), and each one is something we can draw. Slang and memes only when they fit the scene, never sprinkled on.
- Clean wording (the owner, same day): "revise the script for any words or anyuthing that may limit the vidoe reach". So no
  graphic description of a death or an injury, spoken or shown (bones, necks, blood), "finished him" or "didn't make it"
  instead of "killed", and no children in danger or in the title. YouTube's pages limit graphic violence, spoken too; none
  of them says single words cut reach, so never tell the owner that one does.
- No CRINGY bait question on the end (the owner, December 18, 2026, on the Hal script's "So who do you blame, Hal or the
  monster?": "the baiting question is bad like just tell the story in a humane way and remove all aspects of Ai
  slop"). The Short ends the way a person ends a story: on the last fact, or on the narrator's own honest opinion,
  which people may argue with. This replaces the two-sides comment question of guide section 14.
- The telling itself makes people comment (the owner, December 18, 2026): "as if you're telling a story in a humane
  way that would make people just listen and want to talk about it after", "not this cringy question at the end …
  Just by telling the story, they would feel prompted to comment". So the last line is the narrator's own view of
  what happened, said plainly, that a fan can disagree with.
- A hero at a real event (the owner, December 19, 2026): an event everybody knows ("i prefer a better known event"),
  older or light, never a recent tragedy. The twist: his own power makes the new problem. The last line loops into the
  first. See the end of `lessons.md`, which also says how their AI voice is made.
- Never "feels like AI" (the owner, December 29, 2026: "I feel like it's different from the others that it feels like AI ... they look like they were made by a person. Like the loud voice at the start ... how they drift between the stories ... a voice that it's steady"). 50 Shorts were measured. So every script is ONE scene told blow by blow,
  each picture caused by the one before; at least two lines are SAID by the heroes themselves; one comparison with a thing from the street; the first line is shouted; the narrator has an opinion of his own. And the voice: until Hal it was ElevenLabs' "Brady J" (it goes up and down 12 semitones, like the big channels), since
  Pompeii the copy of the owner's voice (8.5). Every recording is measured the day it comes and the number is told: under 10 is flat. How, and the ways to a livelier one: "It feels AI" at the end of `lessons.md`; the pattern: `script/spidermansuperman.json`.
- Plain sentences, never a punchline on every line (the owner, December 30, 2026, on the first Spider-Man vs Doctor Doom versus script: "It's sounds slop the script also try making it without VO first"). Each of its lines ended on a clever comparison ("like a stolen bike", "only has one volume"). So: most lines say plainly who does what;
  one comparison in a whole script at most; the joke is in what the people do, said straight; in a versus film a feat comes up because of the fight, joined by "but" and "so"; the second line says what the film is about. Count the lines that end on a joke before a script is shown: more than two, rewrite. And a film may be built
  whole on a planned timing before there is a voice (`scripts/plan_vo.py`). How: section 18 of `script/WRITING_GUIDE.md`; the pattern is `script/spidervsdoom.json` beside its `.v1`.
- Facts are checked against sources before the script is shown. Anything unconfirmed is flagged. Rumours are
  labelled. Never the word "god"; ask before other loaded words. No gore.
- Run the guide's section 12 checks on the draft before showing it.
- Send: the script in one copyable block, recording notes, what was checked, what was not confirmed.

## Order of work

Script, then the owner's own voice recording, then scenes, then check stills, then a low-quality preview, then
notes, and a full render only when they say so. Then thumbnail, title, description. They pay for every render.

- The owner's words, December 2026: "render low quality first and u get my notes till we render full at last".
  Build the WHOLE video, every shot, as a low-quality preview first (Blender at half size and low samples). Then
  notes, fixes, a new preview, round after round, step by step. The full-quality render is the very last step and
  only when they say so. Never send a one-shot test as if it were the video.

- A placeholder voice only when they ask for one.
- Keep every version; never overwrite or delete one. `out/` is not in git, so send files directly. The owner is usually on a phone, and over Remote Control a file above 30 MB does not arrive: send a `-phone.mp4` (H.264 in two passes, 7 Mbit/s, sound copied: 33 s is 30 MB) and say where the big one is. That copy is never smaller than 1080x1920: Thor vs the Sentry went up in 720p because a small one was lying there. The file for uploading is made at 1440x2560 (YouTube then keeps three to four times the data: end of `lessons.md`).
- Never hard-code a frame number for a story beat: take it from a cue, so a new recording re-times the video.
- Do not call something done from reading the code. Look at rendered frames, and report what is still wrong.
- You cannot hear audio or watch playback. Say so every time a preview goes out.
- Short answers. Read a terse note, say in one line how you understood it, act, keep it reversible.

## Picture

- From December 2026 the world is built and lit in Blender. The owner said yes to 3D characters (December 13,
  2026): the cast is built in Blender as toon-shaded, ink-outlined 3D models that keep the cards' simple look, so
  they can walk, turn, use their hands and act (`blender/lib/cast3d.py`, `blender-pipeline.md`). The 2D cards stay
  the design reference for how each character looks. Cloth that hangs over legs (coats) bends with the legs.
  The surroundings need real models: bevelled edges, architectural detail, a foreground, midground and background
  in every shot, no primitive blobs, nothing floating.

- Frame 0 is one big, simple image with the action already happening; the first word starts at once.
- Every character is told apart at a glance (the owner, December 18, 2026: "make models different and distinct not
  him and his father looking the same"): a different height, build, head shape, hair and one thing only he has (a
  moustache, a collar), never the hero's model with a hat on.
- The cast stays the cast: never hide characters, swap them for placeholders or redesign them without asking.
  A new character gets a look test on the real set, and a yes, before scenes are built.
- No mascot or host. No T-poses, no silhouette or block characters, no limbs clipping through bodies or props,
  no arms or hands drawn over a body or face by accident. Hands stay clear of set pieces they are not holding.
- Masked heroes (Spider-Man) never get a mouth: they act with the lenses, the head and the body.
- Faces big; characters look the same in every shot. No dead black or near-blank frames.
- Captions and labels never sit over a face, and stay out of the top corners and the bottom fifth.
- Nothing may pop in or out of a shot: if someone is in frame when a shot ends, they leave it or the cut hides it.
- Anything inside a container stays inside it. Screens that must be read stay up long enough to read (a second
  or more), not half a second.
- A change of place or time is a camera move or a short dissolve on a shape the two shots share. Aim a push-in
  at something worth looking at, in focus.
- Something new happens every one to two seconds; a stretch where nothing happens gets sent back.
  The owner sent back a 12-second test that "stays the same for 12 seconds and changes 1 time": the place, the
  framing or the action changes every couple of seconds, the camera is always travelling, and the characters act
  all the time (reach, turn, react, go somewhere), not hold a pose.
- A new place, new action and a new thumbnail picture for every video. Never copy an earlier video's choreography.
  "Each video must feel different, look different, sound different": a new colour palette and light, new kinds of
  places, new camera grammar, new music and sound palette. Check the last videos before choosing.
- The last frame meets the first so the Short loops.
- Every effect has a reason in the story the viewer can name. No bright white lightning or flashes as dressing,
  and nothing washes the frame white.
- Contact is real (the owner's rulebook, December 14, 2026): a grab, punch, hold or bite reaches the exact spot
  on the other body (hands driven by IK targets on that body), and the one who is hit reacts. Nobody is pushed,
  knocked back or bitten from a distance; nobody "attacks" by running at someone and doing nothing. Every action
  reads from one paused frame. Characters look at what they act on.
- Nothing phases through anything (the owner, December 14, 2026, sent back preview v5 for it): no head inside a
  head, no hair through a collar, no hand through a chest, no prop through a palm, no body inside another body.
  Before any preview goes out, run the intersection check (`blender/arms/clash_check.py`) on EVERY frame of every
  shot and fix every hit; a contact hand rests ON the surface it touches. The frames between holds (a hand going on
  or off, someone thrown) are where things go through: hands come on and off along the surface, never across a body.
- One place, one take (the owner, December 2026, sent back preview v6): never a cut per blow. They called it "just
  frames like a slideshow". A fight runs in front of one travelling camera that follows a thing (a web, a thrown man);
  a cut or dissolve is for a change of place. Simple and engaging beats hard: webs can do the work.
- The six-arms Short is preview v7 (the owner, December 16, 2026: "Keep v7"). v8 ("just stationary") and v9 (v7's moves
  redone closer and smoother) were both turned down, so v7 is the camera to start from: travelling the whole time. A
  camera note means small changes to the version they have, never a rebuilt camera. Every change of place is a join like
  Peter's room to Connors' porch: same person, same spot, size and pose on both sides; only the world changes.
- On v7 with their voice (December 16, 2026): "it's good but camera moves a little harsh bro and sometimes move too fast
  can u fix that without making stay still the whole clip also some transitions aren't seamlessly and don't make sense",
  and "make pacing slightly faster". So: keep the kept version's path and put a speed limit on it
  (`scripts/arms_cam.py`), never a new camera; a faster pace comes from shorter pauses in the voice, never a sped-up line.
- On v10 (December 16, 2026): "when he bit him it's weak", "now it also feel like still and boring", "I want the bite
  to be close camera zoom showing the two teeth and his neck", and the whole video "could be better": the storytelling
  "is weird", the scenes, motion blur, camera moves and transitions. So: the speed limit is for the travel between beats,
  never for the beats. A big beat (a bite, a change, a reveal) gets a fast zoom right onto it, and it is acted big:
  the fangs are bared and HELD where the camera can see both of them, then the strike, then the one bitten takes it with
  his whole body. Motion blur is on and strong enough to see (`v4_stills.py blur=0.8`). Ask which scene's story reads
  wrong before rebuilding scenes on a guess.
- Everyone in a shot wants something you can name; nobody just moves around. Nobody teleports: a thrown body is seen
  the whole way. A body change (Connors to Lizard) is calm, hand on hand, never a shaking head. What an event changed
  (the bite gave Connors his mind, not his body) must be visible on him.
- The clash check covers the set too (`SETCLASH`): nobody stands inside a bench.
- A fight is an exchange the viewer can follow: punches thrown and landed, blocks, dodges, kicks, throws, with
  space between the bodies between hits. Two characters holding each other is not a fight.
- Morbius (from the owner's reference): long black hair, pale grey skin, pointed ears, red eyes, fangs, black suit
  open to the chest, a high red-lined collar standing behind the neck. Nothing over his head, no hood.
- Peter drinks a formula with his mask off and the vial at his lips, seen clearly; never a vial through a mask.
- A bite is a close-up on the neck with the teeth going in (no blood).
- A character keeps doing what he is doing when he speaks: never turn someone who is running or fighting to face
  the camera for a line.
- No boxed text tags (black-background labels) on the picture. The word captions carry the words.
- On the Hal Jordan preview v1 (December 17, 2026): "i dont like it the animations of creating the constructs could be
  better", "the animations are bad", "the models and the sceneries we need better 3D and blender models". So: a
  mannequin of plain tubes and a set of plain rings and blocks is not a finished model. A hero has a build (shoulders,
  chest, jaw), real hair, and costume parts you can see (cuffs, boots, a ring that reads). A place has ruins, machines
  or architecture modelled in, near, middle and far. A thing made by a power is SEEN being made: it draws itself out of
  its source (a lattice of light first, then it fills in), it never just scales up. Send look stills of new models
  before the next preview.
- On the six-arms Short's numbers and the Hal preview v2 (December 18, 2026; 290 views, 68% swiped away): "it looks
  freaking ass", "we are losing views", "rework the whole video", with the St Kilda short as the reference
  (`C:/YT channels/Stiix/rick-match/stories/02-st-kilda-mailboat`): its pacing, sound effects, transitions, 3D and
  light, and "a reason to stay". So: the hook's action is done inside the first second and a half and it MOVES (Hal
  flying, making a construct, taking a ring), never two people standing. A new place every three to six seconds. A
  change of place is a move the story makes (he launches up into the sky and comes down out of the other sky), never
  a dissolve between two stands. Nobody "teleports" into flight: a take-off is a crouch, a push and a climb the camera
  follows. A fight is ONE framing wide enough for everyone, the camera on one slow arc, with one fast zoom on the big
  hit: a new framing per blow is the "slideshow". A ring is aimed AT the thing it makes, at its height, never at the
  floor. Acting is loose and off the beat ("spontaneous"): the eyes go first, the two arms never move together,
  weight shifts, a settle after every move.
- On the Hal preview v3 (December 18, 2026): the hook "works". The rest: "there is a picture of his hand at its initial
  state and at its final state and you just show them. There is no animation", "they just suddenly move, suddenly
  fly", "make it slower, make it understandable what is happening. The pacing need to be fast, but we need to also
  see what is happening". So: no move starts at full speed (ease in AND out; `halcommon.settle`), a gesture takes eight
  frames or more with a wind-up before it and a settle after it, one move melts into the next over eight frames or
  more, and a second of screen time holds one or two actions, never five. A blow is wind-up, strike, a held contact,
  follow-through, recovery. A hand comes down slowly. The camera in a place makes one slow move per story beat and
  stays on one side of the hero: never out to the scenery and back to him in a second ("it stayed on the street and
  then moved quickly to the crash and then went back to him"). Light a ring makes comes out of the RING's face, seen
  from the camera, never from behind the hand. Parallax "could look better": a creature is a model too.
- On the Hal preview v4 (December 18, 2026): "from 0:17 it still feels fast I didnt understand what's going on every
  scene needs to be understood well", "lighting and depth and shading 3d of Oa is bad and in the whole video it could
  be better and make cinematic". So: ONE thing happens per line of the voice, in one framing that is held until it is
  over; if a line has no room for an action, the action is cut, not squeezed in. Before a preview goes out, look at a
  sheet of every eighth frame and say in a few words what happens in each second: if it takes more than one sentence,
  it is too much. Light for depth: a key light with a direction and a dark side, a rim light that cuts every character
  out of the background, a background darker and less saturated than the people (never green people on a green set),
  haze that fades the far things, a floor that catches light, a grade and a vignette.
- Flicker (same note): nothing finer than about three pixels at the size it is rendered (thin lattice lines and fine
  noise crawl), fill lights cast no shadows (one shadow per light source you can name), motion blur in steps
  (`motion_blur_steps` 4 or more, or a fast head becomes four ghost heads). `scripts/flicker_check.py` on the frames
  before a preview goes out.
- The reference project's Poly Haven files (skies, rock and ground textures, boulders) are on the owner's disk in
  `C:/YT channels/Stiix/rick-match/assets`: use those; a NEW download still needs a yes.
- On the Hal preview v5 (December 18, 2026), with the St Kilda clip sent again as the reference: "Look at the
  transitions. Look at how the story is unfolding", "whatever is being said to match what they're seeing", "make it
  look unique". So: every line of the voice has its own picture (the person the words are about, doing what the words
  say, at the moment they say it), and a change of place is a camera move onto and out of one thing (the ring on his
  fist), see "The St Kilda clip" in `camera-and-transitions.md`.
- Rings (same day): "the rings on his fingers are bad and not shown well", "not bigger just to be obvious and well
  seen". A small thing that matters to the story reads by contrast and its own light, never by size, and no glow
  ball may cover it.
- On the Hal preview v6 with their own voice (December 18, 2026): "its slow make the pacing faster", "it literally
  feels like a slideshow", "there is a green beam under Hal Jordan. I don't know where is it coming from … it
  teleported to his hand", "the beam also is starting from outside his ring … he's just pointing his hand on the
  ground. Like he could point it like raising it from the bottom to up so that he's building the city", "make the
  beam at least go away and then appear again to form his father", "he has green stripes on him", "make the punch
  like throw him away out of the screen so he's not just standing", "make Hal, when you zoom on him, look like
  Parallax from the comics when he had sharp teeth". So: a light is never fired by someone the camera cannot see.
  A beam leaves the ring's FACE along the way the ring looks (`ring_n` in `shot_coast.py`), with a small hot heart on
  the ring, never a ball that hides it; the arm sweeps the way the thing grows. One beam for one thing: it goes out
  before the next one starts. Whoever is beaten leaves the picture (carried off by the blow) or lies down; nobody
  kneels in the background. A fight keeps ONE framing on one slow drift, with one push by the lens on the big hit.
  Being controlled is SHOWN: strings from the creature to his wrists lift his arms, then his own face changes (eyes,
  teeth) behind a blink. A lattice a construct is drawn with is gone once it is drawn (`grid=0`).
- On Pompeii preview v1 and Hal's numbers (December 20, 2026; 73% stayed, 18.5 of 42 seconds watched): "we need an edge",
  "start in the middle of the story and actually something happening every 1 or 2 seconds", "my voice is so emotionless",
  "he's wearing a dress, and this is a man", "The roofs are standing on nothing", "the Flash did a 360", "just slideshow of
  the Flash walking". So: frame 0 is inside the danger and the first line says whose fault it is. The camera LANDS, holds
  one thing happening, and whips along the place to the next (`Whip` in `pcommon.py`; see "Land, hold, whip"), never one
  long drift and never nailed to a walking man. Debris is big, hits something and somebody ducks. Nobody stands in a
  runner's lane. Turns go the short way round. The voice is measured (over
  10 semitones) before anything is timed to it, and the number is told to the owner. Men's tunics are straight and end at the knee. Roofs are closed all round.
- On Pompeii preview v2 (December 20, 2026): "i like it", but "in 0:22 there are black boxes or stripes" and "hook could be
  faster a bit so people stay". So: no thin black wires, rails or bars across a picture, no side of a street left black, no black
  car windows. The first big event of a hook lands by a second and a half. Time comes out of pauses, never out of a word.
- On Drake preview v1 (December 21, 2026): "We need sfx music and more engagement and better understanding like I didn't
  understand the video also there r many stills people would swipe early we need things to keep happening". So: a camera
  move over people who stand still counts as a STILL. Every second something happens to somebody, and it causes the next
  thing. What the words say is ACTED, never shown as a prop (a trap fires at him, he nearly falls in). One mission a
  stranger can follow: what he wants, what is in his way, what he does about it; no fact that needs explaining first. The
  first preview already has its music and effects that can be heard. See "Drake preview v1" in `lessons.md`.
- The look they want (same day, the reference Short jj32su5sFaQ): models "to look like it" with our own shading,
  light and 3D. So: shading that falls off through a soft gradient into blue-violet shadows (`cast3d.RAMP`), eyes with
  a ring round the iris and two lights, a set in two or three strong local colours with warm light against a cool
  night, and the hero's own colour kept OFF the set (Oa is plum stone and amber lamps; green is only the rings, the
  uniforms and the battery's window). Technique only: never that creator's character.
- The new look (the owner, December 21, 2026, after Drake preview v2): "i want a new look for our next video i want cinematic scenes with
  better lighting and 3D and i want the models to change i dont like them now i want them lighter but to also like look better than this
  and most importantly our storytelling and transitions and stuff we need to make those so much better as well". So from Doom on: sculpted
  models thinned to be light (`sculpt.mesh keep=`), a lit set, a shot list with every transition named before scenes are built. See the top
  of `premium-bible.md`.
- On the Doom look pictures (same day): "it looks cool ngl we can test with it continue with the script first 5 seconds test focus on the
  models animations they need to be flawless and also the camera moves". So the look is a yes; a new shot is judged on its acting and its
  camera. Contact is solved on the model (IK to a spot found on the other body), and the measured check prints `CLASH total: 0 frames`
  before anything is sent. See "the hook as a test" in `premium-bible.md`.
- On Doom hook test v1 (December 22, 2026): "doom eyes are weird also i want them to glow and shouldnt doom be wearing white for this".
  So: a character wears the costume of the story the line is about (Secret Wars is God Emperor Doom, in white), checked against the comic
  before the model is built. Doom's eyes are light behind the mask, with black lids. See `premium-bible.md`.
- The cast is ours (same day): "this a toy models that we made from scratch and we can do whatever we want with them cause we made them and
  they are fan made". Build the character the video is about, never a stand-in with another name.
- On the first look of Sue, Johnny, Cyclops and Strange (December 22, 2026), with a plain artist's figure as the reference: "i wan the
  strucutre like that bro cause what u made looks weird", and "males have boobs dawg". So a body is built like a person: about seven heads
  tall, a neck, sloping shoulders, a waist, limbs that taper, ONE piece with no doll joints, and a man's chest is flat (no rounds on it at
  all). On the hips, with a picture of them: "make this part smooth as well it looks weird": nothing stands out in front, the trunk runs
  into the thighs in one round; and "the are big bro the hips": hips narrower than the chest, measured on the finished mesh. A new body is bent (a kneel, a stride) before it is shown. See "a body is built like a person" in
  `premium-bible.md`.
- On Doom preview v1 (December 22, 2026): "Make the camera movements smoother", "the fire on the human torch is bad we need like make
  fire surround him and remove these 🔥 looking things", "the laster from cyclops could be way better it's a flat cylinder no glow no
  nothing", "thr way doom block shield could be better glow and his hand movement is weird when blocking he put his hand down",
  "starnge eyes and face stayed when he got vaporized", and on my own list of what was still wrong: "Fix those as well". So: what I
  know is wrong gets fixed before a preview goes out, never listed under it. Camera moves are long and have no corners (`cam.STRETCH`,
  `cam.SMOOTH`). Fire wraps the whole body (`dcommon.ablaze`), never tongue shapes stuck on it. A beam, a shield or any thing made of
  light has a hot heart, a body and a glow with no edge, never one plain shape. A hand that blocks goes UP to what it blocks and stays
  up. Whoever vanishes takes his eyes and brows with him (`dcommon.bits`). See `premium-bible.md`.
- On Doom preview v2 (December 22, 2026), with the Short 9pCM3pCuo48 as the reference for camera and transitions: "our camera movements
  and transitions are so harsh also our hook could be better and when he beat cyclops it was too fast I couldn't comprehend what
  happened". So: frame 0 is wide and ALREADY pushing in, on a face inside a second. Every move is a push in, a pull out or a turn round
  somebody with the subject in the middle all the way (`cam.AIM`), and every frame of it can be read (`cam.SHUTTER = 0.3`). A change of
  place is made on a shape both pictures share, same place and size (the moon is the Earth, the sun is the Thing's eye: `marks.py`),
  never a turn into an empty sky. The end of a fight is a chain seen link by link in one held framing, until the loser is down. See
  "Glide, and change the picture on a shape" in `camera-and-transitions.md`.
- The reference for 3D, sets, light and acting (the owner, December 22, 2026): the Segment Zero Shorts, "its so flawless and good",
  "we need only the 3d and scenes and shading lighting and stuff also models animations and facials and expressions". So: no surface in
  one flat colour (joints, wear on edges, dirt low, snow on tops), a set dressed until no part of the frame is empty, one low warm key
  with long blue shadows, every lamp in the picture lit, the fact shown on one big prop, a face that changes on every line. Methods
  only, never their characters or designs. See "the Segment Zero Shorts" in `premium-bible.md`.
- On Doom preview v3 (December 22, 2026): "I feel the hook is weak", "she puts her hands up, they're not even connected … just walk
  and do nothing", "the suit made a part of his skin appear on his neck", "the music gets over my voice … it's some playful music …
  something more serious", "it looks like he's doing a push-up … so stiff", "make the movements of the cape and the cowl better and
  more smooth, and for all characters". So: something is DONE to somebody inside the hook's first second, never two people standing.
  A touch that does not read as a touch is cut. Whoever is beaten goes down on his BACK, loose, never face down on his hands. A
  head is bowed fully before a body is shown. Cloth has a soft spring, a ripple to the hem and smoothed values (`dcommon.cloth`).
  Music fits what the film is about and sits about 20 dB under the voice. See `premium-bible.md`.
- References for the next look (the owner, December 24, 2026): "use these for env and 3D and lighting and stuff and use this
  one for the models and characters". Places and light: four Shorts (two Segment Zero, a gold-rush town, a neon cinema).
  Characters: our own paper bag and Sentry Shorts, so flat 2D comic cards with ink outlines in a 3D world. Asked "flat 2D
  cards in a 3D world, or 3D people?", the owner answered "2D cards in 3D" (same day). So from the next video on the people
  are the 2D hero cards again (`histroic-hero-cards`), standing in a 3D world built and lit like the four place
  references; this beats the 3D-people rules above for new videos. A look still on the real set still comes first. Numbers in `histroic-shorts/style.md`, methods
  in `premium-bible.md`. Methods only, never their characters.
- The richer card (the owner, December 24, 2026, with our Sentry card as the picture): "like that 2D but more details more
  depth more color ... that they seem 3D shading and toon shading and lighting", "more deatils on the hands the feet
  directions", "the movement of their hair", "Create the character sheet, front and three-quarter. Makes 6 expressions:
  neutral, happy, angry, scared, sad, suspicious. and more expressions", "rich in reactions and movements". So a card stays
  flat 2D and is drawn to seem solid (`look.rich`), it turns three-quarter (`pose.turn`), its feet point somewhere, its hair
  blows, and every character gets a sheet (front, three-quarter, the six expressions and more, hands, feet) that the owner
  sees before scenes are built. How: the last section of `.claude/skills/histroic-hero-cards/SKILL.md`.
- The next Short and the saved method (the owner, December 24, 2026): "in that style let our next video be ... our channel got
  views on rankings and fights so ig we can make craziest spiderman variants like 3 of them or something and build sets for
  them", and on the card-in-set gaps I had listed: "also fix those and follow the sheet and things we did with sentry and
  save all that in a guide or skill to use on next shorts". The script with a living car, a T. rex and a swarm of spiders came
  back: "i dont like it iwant about scarlet spider and spider noir and any other good variant". So (my reading) "craziest"
  meant the variants fans already know and like, never the joke ones: ask "would a fan search for him?" before pitching a
  character. The next Short is Scarlet Spider, Spider-Man Noir and Spider-Man 2099, their tales told quickly with no
  countdown (`script/spidervariants.json`), a set built for each, every
  character gets a sheet and a look still first, and every card scene follows `.claude/skills/histroic-cards-in-3d/SKILL.md` (a card moves, is rounded by the set's light, its rim
  comes from the real back light, cards that touch are one take).
  The three sets are in `histroic-shorts/blender/spider/sets.py` (a thirties street at night, the 2099 gene lab, a rooftop at
  golden hour; the owner on the three sheets: "Build the sets"); what building them taught is in the same skill.
- Jackets and coats (the owner, December 24, 2026, three notes on the Spider-Man supporting cast): "make the coat one part",
  "like a block or a sqaure with blakc line is on them and it aint smooth", "it now look croped and unnatural". So a jacket is
  two fronts of ONE cloth with a rounded hem that hangs past the belt, a coat hangs to the knees and swings with the legs, and
  no black line is drawn on cloth (a fold is a darker tone of the cloth). How: the last section of
  `.claude/skills/histroic-hero-cards/SKILL.md`.
- Arms and kneels on cards (the owner, December 24, 2026, on the Spider-Man scenes): "this 90 deg arm twist is bad", "as if his
  legs are broken ... it seems like he doing splits". So a hand is never sent to a spot at its own chest, chin or head (the arm
  folds shut and reads as broken), elbows hang down and out, two arms never cross in front of the body, and a kneel is
  three-quarter with the shins folded under. Every held pose is looked at alone and big before it is filmed. How: the last
  section of `.claude/skills/histroic-hero-cards/SKILL.md`.
- (WITHDRAWN the same day, see "The cards stay" below.) Back to 3D people (the owner, December 25, 2026, on Spider-Man variants preview v1, the first whole film of cards): "lets keep
  the 3d ones like dr Doom with the same set just 3d ones and simpler animations cause ur struggling with the 2D ones". So the
  people are the sculpted 3D models again (`doom/people.py` `Person`; the Spider-Man cast is `blender/spider/cast_spider.py`),
  in the sets already built, and the acting is simple: a stand, a walk, a turn of the head, one clear arm move a line. This
  beats "2D cards in 3D" above; the cards stay the design each model is built from. How: "3D people in a set built for cards"
  in `premium-bible.md`.
- (Only for 3D models, which are not used now.) Faces (the owner, December 25, 2026, on the first look of the 3D Spider-Man cast): "the faces are kinda weird ... more natural
  ig or look better than this". So a face is not a ball with round staring eyes: almond eye openings with the lid resting on the
  iris, brows close over the eyes, flatter cheeks, a narrower head, closed lips. How: "A face that looks like a person's" in
  `premium-bible.md`.
- The cards stay; only how they move changes (the owner, December 25, 2026, after the 3D cast and after a test of new simple
  figures): "for a video with animations like that, I feel like the 3D models would be a bad choice because they're hard to
  animate", then on the simple figures "Wth is this", "keep our looks and scenes like the 2d characters we had just improve their animations ... we need the motion blue of blender and the scenes and stuff and we need just the animations of the character to looks better add stylesheets and make as many expressions for better engagement all sheets u want for their possible animations I want them natural and smooth so twisting no overlapping no snapping and weird moves". So the people are
  the 2D hero cards, exactly as they look, in the Blender sets with Blender's motion blur. A note about HOW they move never
  changes HOW they look: no new design, no simpler figure, no 3D model, unless the owner asks for that in words. Cards are
  animated through `src/characters/motion.ts` (a hand is keyed as a PLACE and swings round its shoulder, never a blend of
  joint angles; an arm shortens instead of throwing its elbow out; a walk's feet stay where they land and the body is turned
  the way it walks; eyes, then head, then body), faces change on every beat and talk, and every character has acting
  sheets (`scripts/act_sheet.py`: faces and moves). How: "How a card moves" in `.claude/skills/histroic-hero-cards/SKILL.md`.
- Something new every 2 to 3 seconds (the owner, December 25, 2026, on going from the acting test to the film): "remember engagement.
  We need to have something new every 2 to 3 seconds in the animations story ... so people can continue the video". So better
  motion alone is not the job: every 2 to 3 seconds of the picture holds a new thing that HAPPENS in the story (somebody comes
  in, takes, drinks, falls, turns, answers), and whoever is not acting still does something (talks back, nods, lowers a hand).
  The check is a sheet of each take: three cells in a row with the same drawing get something added. How: "A whole Short redone
  with it" in `.claude/skills/histroic-hero-cards/SKILL.md`.
- On Spider-Man variants preview v2 (the owner, December 25, 2026): "the video feels slow, pacing slow, and it's not exciting ... I got
  no reason to stay ... changes scenes every 2 or 1 second ... voice pitching up and down ... The camera zooms, camera moving ... lighting,
  shading ... And the SFX ... the sound overall". So a narrated Short is CUT on the words: a new picture every second or so (median under
  a second, none over two), each with its own size, lens, angle, tilt and move; the camera turns round in a place so the same wall is not
  behind every shot; all the heroes are seen in the first nine seconds; every blow has a recorded hit with weight and throws something;
  the music is loud at frame 0, drops for the quiet parts and stops dead on the worst blow. The voice's range is measured
  and told to the owner, never widened (see v3 below). This beats "one place, one take" except inside a fight. How: "Cut
  on the words" in `camera-and-transitions.md`.
- On Spider-Man variants preview v3 (the owner, December 26, 2026): "pacing story telling and camera moves perfecto", so v3's cut and
  its cameras are the ones to keep. The rest: "there is something wrong with my voice it keeps going sassy" (it was my widening of its
  pitch: never bend, widen or re-pitch the owner's voice again; a flat take is said to them, not repaired), "the sfx are a bit loud"
  (effects peak about 7 dB under the voice's peak, rain 22 dB under it), "when spider noir comes down u can make him like swinging down",
  "miguel doesnt drink correctly" (the thing is on the lips, the hand goes to the thing), and "3D look is great btw we could just enhance
  it more" with the @InsanityInteractions Shorts: same places, same colours, same cards, richer sets. How: "Raising a set that is already
  liked" in `premium-bible.md`, and the last section of `.claude/skills/histroic-hero-cards/SKILL.md`.
- On Spider-Man variants preview v4 (the owner, December 26, 2026): "the rest of the video is really good. The camera moves are good. Okay, I
  like that style. We should keep it like this", "work more on the 3D for our next videos". So the cut, the cameras and the card-in-3D look of
  v4 are the house style now: the next Short starts from them and only its sets get richer. The two notes: "make the hook a little bit stronger
  ... a reason to actually stay" (a hook never answers itself in its second half; the biggest thing falls on the biggest word), and "it showed
  the punch, then a cut ... I didn't fully get what even happened" (who has whom is shown first, then ONE take from the hero coming in to the
  loser out cold; a cut never falls on a blow). How: "A fight is seen to its end" in `camera-and-transitions.md`, and the end of `lessons.md`.
  Mid-work, on a test still: "he isphasing through it be careful" (Noir came down through the awning). So cards are checked against the set on
  every frame before any picture is sent (`cut.py --clash`, "Checks before anything is shown" in `histroic-cards-in-3d`).
- The next Short's direction (the owner, December 26, 2026, with three building Shorts: a digger, a dam, a dry dock): "I like the 3d a lot ...
  merge that and make character actual interact with 3D things and have the video be engaging so people stay". So: one big thing, one job, and
  every fix breaks until the last one holds; the hero does the job with his own hands on real models that move, bend and break when he touches
  them. How: "Built in front of you" in `premium-bible.md`; the ideas are in `script/next-short-ideas.md`.
  Same day: "I wanna trigger comments and people to make them stay what works is rankings fights". So: a claim about who is stronger or lasts
  longer, with a favourite put low early and one reason a fan can repeat for each side. The claim is the bait: still never ask for comments.
  The count behind it: "What gets comments" in `lessons.md`.
  December 27, 2026: "We don't need something that happened we can make claims or just animate fights and people decide". So a fight may be our own,
  between any two heroes: true powers, never told as if a comic did it, a winner shown, and one good reason for the loser. This beats "a real fight from
  the comics" above. See "Fights we make up ourselves" in `lessons.md`. (December 30: the winner is no longer said; see "Fight, break it down, let them argue" below.)
- On the mountain Short while it was built (the owner, December 27, 2026): "make the models better ... more animations and the motion blur movement
  like u did in this one", "hulk has no feet", "make their hand close oin the weapons", "focus on sfx to not sound like slop please and the sounds
  in general they are so important". So: a weapon is in a closed hand, bare feet have toes, a man under a weight is a lunge that deepens (feet apart
  and flat, never two knees folded the same way), and sound is planned like the picture (recorded parts, no sound twice the same, nothing held under
  a scene). The reference videos are opened again before the sets of every film. How: the last sections of `.claude/skills/histroic-hero-cards/SKILL.md`,
  `premium-bible.md` and `lessons.md`.
- The mountain Short is dropped (the owner, December 28, 2026: "ignore the mountain one we dont do it"). Never pitch it or finish it. What it
  taught about hands, feet, sound and sets still counts. The next Short is Thor vs the Sentry (`script/thorsentry.json`).
- Go where people already are (the owner, December 28, 2026): "From now on we look for ideas and stuff that will generate likes and comments ... we can
  search for what work already and make videos about it like next one could be who is superior iron man". So every idea is pitched with this week's numbers
  for that subject (views, likes per 100 views, comments, length), and a trend is made within days. The next Short after Thor vs the Sentry is Superior Iron
  Man (`script/superiorironman.json`). The table: "Go where people already are" at the end of `lessons.md`.
- On Thor vs the Sentry preview v1 (the owner, December 28, 2026): "It's good but the fight could be better more blur and when he punches him like Sentry eyes glow
  or something and when thor gets up it's kinda choppy and fast ... the fight overall can be better the way they move and punch". So: a fight shot is drawn six times a
  frame so the ARMS blur (never the camera on the frame of the hit), everybody walks into a blow on real steps, one punch misses before the big one lands, a throw lifts
  him first, and a climb or a get-up is one slow curve with its own seconds (it starts early and runs on under the next line, never a pause in the voice). How: "A fight between two cards" in
  `.claude/skills/histroic-hero-cards/SKILL.md`.
- On Thor vs the Sentry preview v2 (the owner, December 28, 2026): "thor was pushed and he slowed down before falling and frame later he is on the edge and holding to get up like it looks weird". So: a thrown
  man never brakes on his own before the edge, and a fall and the catch that ends it are ONE take: he goes over at the speed he came, one hand gets the edge, he swings under it and comes to rest; only then a cut. How: "A
  fight between two cards" in `.claude/skills/histroic-hero-cards/SKILL.md`.
- "study what happened to the channel like why r we getting so low views" (same day). What we found, the one series to make now, and what YouTube asks before it pays: "Why the views fell, and what it takes to get paid" at the
  end of `lessons.md`. Read it before pitching.
- The Spider-Man variants Short's first day (the owner's Studio, December 28, 2026: "u can use that to learn"): 84.2% stayed and 35 of 50 seconds watched, nearly twice our usual 18 to 19. So the cut on the words with a new picture every second
  is the format for every Short, and a fast cut matters more than a short film. Its weak spot is likes (1.2 per 100) and shares: give people something to argue about. The table: "Spider-Man variants: numbers after one day" in `lessons.md`.
- The finished Spider-Man variants film is the one to start from (the owner, December 28, 2026, sending it again with their references): "save the camera position. Look at how the camera keeps moving", "The hook it has to be strong", "enhance them to make
  the 2D cards look better, to have better animations ... to wow the user", "If you want to add effects in the video ... do it as well". So: take a new film's cameras from the table in `camera-and-transitions.md` ("The camera positions to keep"); the second
  person in a picture always reacts, a few frames after the first; a face changes INSIDE a shot; every contact throws something; the light of a place changes with the story; the ground and the front of the picture are dressed. Why, and how the
  references do it: "Our two films beside the references" at the end of `premium-bible.md`.
- On the first pictures of Superior Iron Man (the owner, December 28 and 29, 2026): "aiming at the direction that the character is looking", "doesn't really look like he's holding it", "just make the phone fill it ... or make just tips appear",
  "is this normal his hand is behind his back", "the tram from behind him would walk fast, and the camera go through it as a transition", "Make sure you fix all phases and or flickering", "make the fighting actually really look cool". So: feet point
  where he looks; a phone is whole in front of the hand with only fingertips round its edges; a hand is never behind the back; what he held before a cut he still holds after it; about one cut in five is a join you can name (through a thing with the
  cut inside it, onto the same shape, between two people, the same man in another world); `node scripts/take_check.mjs` finds the shapes that vanish between two frames (that was the flicker). How: the last sections of
  `.claude/skills/histroic-hero-cards/SKILL.md` and `camera-and-transitions.md`.
- On Superior Iron Man preview v1 (the owner, December 29, 2026): "the video is good ... but it's fast a bit like there r some parts I can't follow well", and in the end only "0:18 to 0:22 needs to be slower a bit", "it's just the scenes with it are fast". So: a line that sets
  something up or lands a joke is ONE picture with one action, big, up for about a second. What is cut is the second blow and the second joke, never the voice. How: "A line that has to be understood is one picture" in `camera-and-transitions.md`.
- How a fight opens (the owner, the same day, sending our own Sentry vs Superman Short: "immediately starts with fight then break ... so people stay"), and "weird things just happen and they get views". So: frame 0 is a blow with both of them in the picture, the first words
  are both names, the same sentence says the craziest thing, three or four blows before second four, then everything stops and one calm picture shows why. One silly thing you can SEE, each hero's own power backfires on him, said with a straight face, and the last line falls into
  frame 0. How: "How a fight opens" at the end of `lessons.md`; `script/batmanironman2.json` is the pattern.
- On the first Batman vs Iron Man script (the owner, the same day): "not like those that I see on yt and it feels kinda calm and boring like there is nothing unique". So in a made-up fight both of them act in turn and every line tops the one before; nobody stands
  and watches, nothing is explained, a fact is a joke inside a move, and one running line comes back and is turned round at the end. How: "Calm and boring, nothing unique" at the end of `lessons.md`.
- "why am I not getting views even tho last 2 vids have 80%+ stayed to watch ... is it the voice or pacing or the content" (the owner, December 29, 2026). The count of ours and of nine small channels says: the SUBJECT, not the look, the cut, the length, the likes or (as far as we can tell) the voice.
  Asked again that night ("Idk if it's our idea or presentation"): the idea, and first whose name is in the title. All seven of ours with Spider-Man or Superman in the title passed 26K, three of the other twelve did.
  So the first question about any idea is: is this already in people's heads this week? Two shapes pass: a moment from a film they have all seen with one thing changed ("What If ..."), or a hero everybody knows (Spider-Man, Iron Man, Batman, Superman) doing one thing so silly they have to know why
  ("Why ... Once ..."). Neither: it is not pitched, however good the story. The title asks and never tells the end. The next script has about 90 words for 30 seconds: we talk faster than everyone who blew up (a lead, count it). How: "Good videos nobody was looking for" at the end of `lessons.md`; count with
  `histroic-shorts/scripts/count_channels.js`.
- "why am i not hitting at all ... do I just need more videos or more patience" (the owner, the same day, with @storyarcadetv). Neither: the small channels that hit, two of them 2D Shorts channels like ours and younger than us, kept their drawings and changed the QUESTION to what everybody asked that week, then made
  the next part the next day. Copies of a hit get nothing. So every pitch comes with the MIDDLE of this month's search page for it, in two wordings (`found()` in `scripts/count_channels.js`), never with the best one: under 5K somebody already has it, over 20K there is room. People who watch our Shorts don't go over to
  the long videos: no new whole-life film before its title passes that test. How: "They did not draw better, they asked something else" at the end of `lessons.md`.
- "look and understand how the scenes start ... Like every 2 scenes something is happening ... We have to start exactly on the story, exactly on the biggest part ... study them, all of them" (the owner, December 29, 2026). 48 Shorts were measured. So: frame 0 is ONE picture with the hero everybody knows big in it and the craziest
  thing already happening to him (as small as a stamp it still says who and what); it stays 1.5 to 2.5 s while the camera pushes in hard or goes through something, with the whole first sentence over it, and only then the cut on the words begins. After that at least every second picture has an event of its own: a fast zoom onto the one
  thing the line names (their example: the USB stick), a thing that comes through the screen (the cable car), a join. A fight never opens when it is already over (Thor vs the Sentry did). Count it with `histroic-shorts/scripts/study_starts.js`. How: "How the big ones start" at the end of `lessons.md` and the last section of
  `camera-and-transitions.md`.
- "I don't like it" (the owner, the same day, on the script about Doctor Doom having Tony Stark's face), after both Batman vs Iron Man scripts. Our reading of every yes and no: they want a TRUE crazy story or fight from the comics between heroes everybody knows, cool first, funny second (paper bag, the three variants, Thor vs the Sentry,
  Superior Iron Man), not a joke we made up around them. So ideas come three at a time, each told by its FIRST PICTURE, with the count beside it, and no script is written before one is picked.
- Fight, break it down, let them argue (the owner, December 30, 2026, on our own Superman vs the Sentry, 50K views and 92 comments with simple pictures): "we just have to start at the fight because so people don't leave ... Then we break it down, then leave the argument to them so that they can argue in the comments". So a fight Short is: both names,
  Marvel AGAINST DC; frame 0 is a blow and the fight runs about four seconds; it stops; one short true fact for each side in turn, each acted in its own picture, each man's strength being the other man's problem; back into the fight; and the last line is sure of itself and never says who ("it's not even close"). No question to the viewer.
  This beats "a winner shown" of December 27. On top comes everything that film lacked: big faces that act, steps, blur, contact you can see, a moving camera, a lit set. How, and the counts: '"Study the super v sentry we did before, it worked"' at the end of `lessons.md`.
- A versus film is a versus film (the owner, December 30, 2026, on the finished preview of the first Spider-Man vs Doctor Doom, one comic story told blow by blow): "this ain't build like ... our superman v Sentry made the argument about them actually fighting and saying how it could go and display each other's feats like we could do the same here
  and show if spiderman has black suit or any variant of stringer spiderman". So "X vs Y" means: the two really fight, the words say how it could go, the feats of BOTH come in turn, and whoever is losing comes back in a stronger form (the black suit, then Cosmic Spider-Man) that the other man has an answer to. A comic story with a fight in it is
  another kind of Short: say in one line which of the two it will be, and show the script and one to three first pictures before a night goes into the film. How, and the counts: '"This ain't build like our superman v Sentry"' at the end of `lessons.md`; the pattern is `script/spidervsdoom.json`.
- The film everybody is seeing (the owner, December 30, 2026, with @blockverselore: "we can make some like it with our own style ... I want people to like and stay ... I wanna get monetised", "How can we be unique enough"). That channel is not unique: block figures, a slower cut than ours, 455 views a Short in the middle. Then Avengers: Doomsday came out, it posted
  the question people left the cinema with on the day itself (858K), and everything since gets 24K in the middle. So while such a film runs, every Short is about it or its villain (now: Doctor Doom): a question people ask after seeing it, answered with a true thing from the comics, played by our cards, made from people and sets we have, a day a Short at most, as a series.
  A second channel the same afternoon (@mationman082: "his shorts are buns and he still gets views"): 12 Shorts in eight days, all on that film, plainer pictures than ours, middle 48K, best 2.9M. Each asks "why" about ONE moment everybody saw, in the title and in big letters on the first picture, answers with a
  thing from the comics as a theory of what comes next, and counts its steps on the screen. Counts, the film's story and what is not proven: the last section of `lessons.md`.
- The 3D to reach (the owner, December 31, 2026, with @OvercoatPictures: "look at how good bruh the 3d looks"): flat cards like ours, 1.5 million views in two days. So from the next set on: the ground is a real surface near a low lens, one low warm light from the side by day too, the far part soft, a new place every few seconds,
  two or three joins the camera flies through, and one side man with a face and one silly wish that comes true in the last second. How, and the counts: the last section of `lessons.md`.
- Fights in depth, with webs, light and magic (the owner, the same day): "when there r fights u make them so close to each other and it looks bad make the fights better bro with lasers web shooting ... if it looks good people will stay", "make the suits like have more details ... moving glowing ... dojt overdo it",
  "when their character move always motion and always smooth movement and their transitions". So: two fighters are never side by side; one is near the lens, the other 2 to 3 m behind him on the diagonal, and a web, a beam or a thrown man crosses the gap; suits do something (the black one crawls and glows, Doom's gloves light up
  before he strikes); nobody hangs still; about one cut in six is flown. How: "Fights in depth" at the end of `.claude/skills/histroic-cards-in-3d/SKILL.md` and "Suits that do something" at the end of `.claude/skills/histroic-hero-cards/SKILL.md`.
- Light, full places, both fists, words of our own (the owner, December 31, 2026, on the film with its voice: "make unique text animations ... I don't want it to be a replica", "what makes the difference is the lights and the shadows and stuff and the details", "he punches with on arm", "scenes arent good 3D isnt good").
  So: ONE light makes the shadows (a low sun from the side, or one lamp) and all the others are weak; under every man lies a shadow; a place is packed with things and one small joke a shot; the street behind the people changes from part to part; a man hits with both fists, the trunk behind them, at three heights; and the captions act:
  names wear their suit, a word does what it means (`scripts/live_words.py`). How: "One lamp, cool shadows, full places" at the end of `.claude/skills/histroic-cards-in-3d/SKILL.md`, "Both fists" at the end of `.claude/skills/histroic-hero-cards/SKILL.md`, "Words that act" in `camera-and-transitions.md`.
- The owner's own edits (the same night, on an upright file I had cut out of their wide export: "bro u sent it wrong we need black bars so text can be read also can u make its quality better"). So: look for the project first and render that at its own size, never stretch an export; text lies between 12 and 80% of the height, black bars above and below if need be.
  How: "An edit that YouTube takes for a video" at the end of `lessons.md`.
- On Spider-Man vs Doctor Doom preview v3 (the owner, January 1, 2027: "To be honest, I don't like it"): "just in the middle of the street with some cars", "they could hit each other and actually the characters fall somewhere", "a little bit fast, and I don't catch on what's happening", "his leg is kind of twisted", "his hand has to be at the direction ... he's shooting the webs at",
  "not around Doom's full body". So in a fight one picture is ONE thing that happens, 1.2 to 2.2 s (this beats 0.8 s for fights); every big hit throws somebody into something that breaks; the fight goes from place to place, never a street; a thrown body is loose and goes seat first, lying legs lie the same way; a field goes round the whole man; one joke a picture comes out of the blow.
  The whole fight is looked at as a moving sketch (`scripts/animatic.py`) before a frame is filmed. How: the last sections of `lessons.md`, `camera-and-transitions.md` and both card skills.
- "Look at these ones" (the owner, January 2, 2027, with "What Happens When Iron Man Has to Pee?", 7.6M in fifteen hours from a channel that had 20K a Short). Two men in an empty blue studio, one thing in each picture, the villain of the week as the side man who plays it straight, nine short lines said by the two. So: a hero everybody knows + one ordinary thing everybody
  has to do + his own power makes it a problem; the men half to two thirds of the picture high, a quiet background, one text at a time, each step of the answer is a thing you see. Never the same question again. How, and the counts: '"Look at these ones"' at the end of `lessons.md`; our own idea in that shape: the top of `script/next-short-ideas.md`.
- A what-if needs no comic (the owner, January 2, 2027): "Shouldn't even be a real comic we could be what if something unordinary happens and this gets views on its own because of [its] opinions we just gotta make it engaging". So: something out of the ordinary happens to a hero everybody knows, we make up what he does about it, step by step, and everybody has a view on it.
  True stay the powers, the characters and any number that is said; the first words say "what if", and nothing we made up is told as if a comic did it. The last line is our own claim. How: "A what-if needs no comic" at the end of `lessons.md`; the pattern is `script/spidersuburb.json`.
- Detailed 3D heroes (the owner, January 2, 2027, with the Iron Man Short that had 7.6M): "Do we change out models and stuff turn them 3D for better looks and detail ?", then "The 3D environment is good but I want the 3D models to looks better and move better like the video i sent u", and on the story "It doesn't have to be while he fighting dom juts as he swinging between buildinga". A session then stopped the
  model and pitched a hero of its own; the owner: "No I want spiderman". So from "What If Spider-Man Ran Out of Buildings?" on the heroes are detailed 3D models of the heroes themselves, built by us from scratch (`blender/hero/`: a real body, a suit with raised webs, lenses that act), in our 3D places. This is the owner asking for 3D in words, so it beats "the cards stay" for new Shorts; it is never again the
  toy-like 3D cast of December 25. A body's way through the air is computed (`path.py`), a hand is still a place (`act.py`), and every joint is checked against Blender (`posechk.py`). That Short has no fight and no Doom. The fight film's cards stay as they are until the owner says otherwise. How, and what went wrong on the way: "Detailed 3D heroes" at the end of `premium-bible.md`.
- From the owner's second kit ("rick-style-short", December 2026) we take ONLY the 3D world methods, the character
  animation and the facial-expression methods (written into `acting.md` and `blender-pipeline.md`). Our 2D cards,
  look, stories, transitions, sound and rules stay ours. Its Poly Haven downloads still need the owner's yes.

## Sound

- No whooshes. Quiet effects. Every sound has a source on screen.
- People react out loud (the owner, December 28, 2026: "from now on we use human interactions for the laughs and grins and stuff if we need to add them as an sfx u can use audio
  library that sounds natural and fit the emotion of the scene"), but few and whole (December 29, on the 24 clipped ones in Superior Iron Man: "the gasp and stuff. It's not good. It sounds so AI and so still"). So: six in a film at most, each one
  complete (two thirds of a second or longer, never cut inside), the feeling its own page names is the feeling of the picture, and only for a face that is big at that moment. Best of all the laugh is in the voice itself. Real recordings, CC0, never re-pitched: ours are in
  `histroic-shorts/assets/sfx-library/`, then Freesound. Never a crowd laugh track. How: "The gasps and grunts" at the end of `lessons.md`.
- One quiet sound per visible thing; do not repeat the same effect over and over.
- Effects are built from recorded parts with earshot (as in the St Kilda Short), never computed tones or noise, and no hum
  or buzz is ever held under a scene (the owner, December 19, 2026, on Hal: "so slop", "so annoying"). See `lessons.md`.
- No square waves, bare high tones or bright noise bursts. Music changes with the story.
- Music is ONE track with a groove that runs through the film (the owner on Superior Iron Man preview v2, December 29, 2026, where I had cut 17 short pieces out of a horror track: "not fitting at all ... there is no music. There's something, the music doesn't match with the video"). Cut only on its own bar lines, three to five times,
  the last bar leading into frame 0; it has the hero's character; about 15 dB under the voice and still heard over 300 Hz, because a phone plays no bass. Two or three named tracks are sent on the whole film, since we cannot hear: the owner picks. "Black Vortex" was turned down twice: never again. How: "Music: one groove" at the end of
  `lessons.md`.
- Processing never changes the length of a spoken line.
- No pauses in the voice, ever (the owner, December 28, 2026, on Thor vs the Sentry v3, where I had put 0.65 s in at the catch and 1.2 s at the cliff to make room for the
  fight): "We can't have pauses in the voice bro my voice pauses it needs to be smooth with me always talking a pause can cause a swipe". So: nothing longer than 0.08 s
  between two words (`maxPause`, the default in `scripts/use_vo.py`, which prints any pause it leaves), never `padAfter`, the last word runs into the first, and the music
  never drops to nothing in the middle. An action that needs more time starts before its words and runs on under the next line.
