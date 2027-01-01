# Camera and transitions

Learned from a frame-by-frame study of a reference Short (flat characters in a lit 3D city) and from the owner's
notes: "bad transitions", "the dissolve was good, add more engaging ones like it".

## What the reference does

- **The camera almost never stops.** Long flying takes replace cuts: out of a car through the windscreen to an aerial,
  a glide down to street level, a push onto a prop, a drop down a building face that rises to a sign.
- **Wide lens, close to the subject, often low.** Buildings lean in behind the character.
- **Transitions are mostly camera travel.** When place or time changes, it is an 8-frame cross-dissolve matched on a
  character or shape that stays in the same spot of the frame. A few hard cuts. Some cuts hidden inside a fast move.
- **Something new every one to two seconds:** a new framing, prop, expression or caption.
- **Captions:** one to three words at a time, small white rounded letters with a black outline, low-centre, every
  spoken word shown.

## Camera keys: `orbCam`

Describe a camera by what it looks at, not by where it sits:

```ts
type Orb = { f: number; at: V3; yaw: number; dist: number; h: number; roll?: number; fov?: number };
const cam = orbCam(F, [
  { f: 0,        at: [0, 1.75, 0], yaw: 5,   dist: 3.5, h: -2.3, roll: -6, fov: 62 }, // tight and low under the hero
  { f: tLand,    at: [0, 1.3, 0],  yaw: 15,  dist: 5.6, h: -0.55, fov: 58 },          // rips back as they land
  { f: tLook,    at: [0, 2.25, 0], yaw: -6,  dist: 3.3, h: -0.3 },                    // pushes to the face
]);
```

- `yaw` is degrees round the target from +z, `dist` the distance, `h` the height above the target.
- Moves between keys ease in and out (smootherstep), so nothing jolts.
- **Two keys on consecutive frames make a hard cut** inside the same shot.
- Add the hero's position to both `position` and `lookAt` to follow a moving character.
- Hold frames still creep: give every hold a small push or orbit so no frame is static.

## A flight between places: `spline`

`spline(points, t)` is a smooth curve through 3D points (Catmull-Rom), `t` from 0 to 1.

```ts
const u = e5((F - tFly0) / (tFly1 - tFly0));
const pos = spline([startCam, overHisHead, downTheAvenue, highOverTheStreet, nearTheTower, endAtTheSign], u);
const look = mix3(heroHead, signCentre, e5(u / 0.42)); // eyes leave the hero early and lock on the target
const roll = -7 * Math.sin(Math.PI * u);               // banks into the move, level at both ends
const fov = 50 + 16 * Math.sin(Math.PI * u);           // widens mid-flight for speed
```

Start the flight on the exact framing the previous key ended on. End it at a distance that makes the target the same
size on screen as the shape it will dissolve into.

## The shot list

```ts
const shots = [
  { from: 0, render: hook },
  { from: C.tired, via: "fade", render: morning },   // same spot, another time of day
  { from: C.black - 1, via: "fade", render: lab },   // sign on the tower becomes the sign on the wall
  { from: C.taking, render: night },                 // through black
  { from: C.end - FADE, via: "fade", render: out },  // last frame meets the first
];
```

- `via: "fade"` is an 8-frame cross-dissolve (`FADE = 8`). `via: "zoom"` punches through in 9 frames.
- `push: "left" | "right" | "up" | "down"` is a 14-frame eased panel slide with a smear in the middle.
- No `via` or `push` is a hard cut. Use it when both sides already match (same framing, or both black).
- Each `render` returns one stage with its own camera. Use `F >= a && F < b` checks, never `<Sequence>`.

## Transition recipes that worked

Pick a different one each time. The same transition twice in a row reads as a template.

1. **Time-lapse in place.** The character holds one spot and framing. Dissolve to the same camera with the light
   changed (day to dawn) and the character changed. Compute the position from the same function on both sides so the
   two line up.
2. **Shape match.** Fly to a round sign on a building until it fills the frame, then dissolve to the same sign on an
   indoor wall at the same size, and tilt down to the people under it.
3. **Through black.** Push into a dark part of the character until the frame is one flat colour, cut, and pull out of
   the same colour in the next place. Fade captions out before the frame goes dark.
4. **Emblem match.** End a shot pushed in on a chest emblem; dissolve to the same emblem at the same size in the next
   scene.
5. **Whip pan.** Hide a cut in a fast sideways move inside one shot.
6. **Empty-frame return.** Travel the camera off the characters to a prop, let the story happen off screen, and travel
   back.

Rules learned the hard way (the owner called an earlier cut "weird transitions"):

- **A dissolve needs the same pose on both sides.** Same spot is not enough: a walking side view over a standing front
  view makes a ghost. Carry the walk through the dissolve (same stride function, same camera keys) and change only
  the costume and the light; let him stop and turn afterwards.
- **Same room, same moment: move the camera, do not cut.** A dissolve says time or place changed, so never dissolve
  inside a moment; but the owner also hated cuts "straight to characters" (a cut to a close-up of Reed, then Johnny,
  then back). Pan or push to the next subject over 8 to 14 frames and pull back the same way. Keep at most one real
  cut per scene, for a reveal, and let the people who are off screen keep acting so the pan finds them mid-action.
- **Normal speed.** A beat needs about a second. If the recorded voice leaves less, drop the beat; never speed the
  camera up to fit more in. (A dive to street level squeezed into a second was called "fast and weird"; the calm
  version simply flies over the avenue.) When a version is liked, keep its camera and only re-time it.
- **Sound: one quiet sound per visible thing, once.** An alarm ping repeated every 12 frames, traffic, horns and paper
  rustles together were called "weird and chaotic" and "keeps repeating". Use the short list.
- **Thin dark bars near a moving camera shimmer** (air-conditioner grilles 5 cm tall, 1 cm off the box). Use three
  thick matte louvres that stand well off the surface, in a colour close to it.
- **A landing is a wide crouch**: feet apart, knees out, arms out for balance. Knees that point inward look broken.
- **The loop is a hard cut.** End on the payoff; do not dissolve the last frames into the first frame.
- **A flight must arrive facing its target.** Climb well in front of the sign and lock the look onto it from halfway,
  so it stays centred and only grows. A sign that floats in front of its wall slides about when seen from below:
  build the panel out to the sign.
- **Do not ping-pong.** Cutting A, B, A, B between two framings reads as a mistake; hold one shot and move the camera.

Check the frame before, the middle and the frame after every transition in stills. Problems seen so far: a caption
left sitting on a black frame, a head poking into the bottom of a sign close-up, a close-up of eyes flashing past on
the way into black.

## Lens and impacts

- Depth of field: `lens={{ focus: distance to the subject, blur: 3.2, k: 1.0, far: 0.2 }}`. Close shots blur the
  background; wide and aerial shots stay sharp.
- A punch-in on a punch word: `easePunch(F, t, 0.025, 3, 3, 12)`.
- A shake on an impact: `shake(F, t, { amp: 5, dur: 7, seed })`, with `overscan={1.03}` so the edge never shows.
- A fast move can take a few pixels of CSS blur for one or two frames.

## Studied from the owner's reference Short (R-mWVMM-LAs, December 2026)

- The camera never stops: a slow drift under everything, a bigger move on the beat word (push-in, arc, pan).
- Low and wide: chest height or below, a wide lens, the floor and ceiling in frame, something in the foreground.
- Something changes every 0.3-0.7 s on screen: a pose, a face, a move of the camera, a character entering.
- Cuts on action (mid-turn, mid-step); a place change is a match dissolve of 5-6 frames on a shape both shots
  share at the same spot on screen.
- A focus pull carries the eye from one character to the other when the second one speaks.
- Warm practical lamps against cool sky light; a moon or sun as a fixed anchor in the frame.

## One place, one take (the owner's notes on preview v6, December 2026)

They sent v6 back because the fights were "just cuts ... one cut he punch, one cut dodge and one cut moving down ...
like a slideshow". Going over the reference Short again showed why: it has one take per place, and dissolves only when
the place changes.

- Everything that happens in one place is ONE continuous take. No cut per blow, ever: the punch, the dodge and the
  landing happen in front of the same travelling camera.
- The camera follows a thing, not a list of angles: a web being fired, a thrown man, a hand going to another hand. It
  arrives just after the action starts and leaves with whatever moves next.
- Wide enough to see both bodies while they act on each other; close only when a face or a detail carries the beat
  (the bite, the eyes turning human), and it gets there by travelling in, not by a cut.
- One clear action at a time, while the other one reacts. Two things at once is what they called "so chaotic".

## A travelling camera without jerks, joins that match (the owner's notes on previews v7 and v8, December 15, 2026)

Their words: "the camera movemetns arent smooth and they are little harsh or intense also transitions arent seamless
enough onlt the one when peter went to conors house is good also work on camera moving and make it cinematic". Preview v8
then went too far the other way: "No it's bad camera is just stationary like that bro maie it like preview 7 ans just
make camera moves little closer to characters". Preview v9 rebuilt v7's moves closer and smoother, and was turned down
too: "Keep v7" (December 16, 2026). **v7 is the version they kept, so v7's camera is the model**, not v8's or v9's. They
did not say what was wrong with v9. Next time, change only the moments a note names and leave the rest of the camera alone.

- **The camera travels the whole time and goes to the story**: along with a thrown man, low into the surf to his red
  eyes, back in front of him as he runs, round a face, in on a bite, off after the yank. A new framing every one to two
  seconds, in one take. A camera that only creeps is "stationary".
- **Close**: faces and upper bodies fill the frame; wide only for a moment, to show who is where.
- Smooth, not slow: what felt harsh in v7 was the jolt at every key, not the travelling.
- Dolly, do not zoom: 20 to 25 mm, up to 29 for eyes.
- `blender/arms/probes/cam_report.py` measures the moves, to compare two versions. It does not say which one is good: v9
  had the best numbers (peaks of 5.5% growth a frame, jolt under 0.3) and lost to v7 (peaks of 19%, jolt 10).
- Someone thrown or running stays in the frame.
- **Every change of place is a join like the liked one**: the same person at the same spot in the frame, the same size,
  the same pose, facing the same way, lit from the same side, the moon in the same place in the sky, and the camera
  creeping at the same speed on both sides. Only the world behind changes. Two people can carry it too (the Lizard and
  Spider-Man, hands held out), or one stays and the one beside him changes (Connors, then Morbius).
- Never dissolve between two different shapes, or while the camera is still in a big move.
- A window behind someone beats a dark wall: film a night room toward its window, moon and lamp in the picture.
- Choose the angle of a close-up from tests (`probes/trycam.py`): a bite needs both faces and the fangs in view.

### v10: the kept camera with a speed limit (the owner on v7 with their voice, December 16, 2026)

Their words: "Look it's good but camera moves a little harsh bro and sometimes move too fast can u fix that without making
stay still the whole clip also some transitions aren't seamlessly and don't make sense u feel ?", then "Also can u make
pacing slightly faster".

- **Too fast has a number.** In v7 the subject crossed up to 18% of the picture's height in one frame and grew up to 20%
  in one frame. v10 keeps v7's path and lets nothing go past about 2.5% across and 5% growth a frame, with the change of
  speed under 0.25 a frame. The camera still travels the whole time: check that the calmest second of each shot still
  moves (the script prints it).
- The limit is put on the path they kept (`scripts/arms_cam.py`): calm stretches stay as they were, only a stretch over
  the limit lets go and flows between its neighbours. Where the flow leaves someone outside the picture, the camera turns
  to keep his head in (`AIM`). Look at stills of every shot afterwards: a smoothed path can pass through a porch post.
- **A transition that "doesn't make sense" is one where the picture changes for no reason the viewer can name**: a
  dissolve from one shape to a different one, a crane up to an empty sky, a hard cut inside one room. Each is replaced by
  a join (above), and the room is one take.
- A body change is a join too: Connors swells to the Lizard's size from his feet while he melts into him
  (`v4_stills.py swell=`), so the outline grows instead of jumping.
- **A slightly faster pace**: shorten the pauses between phrases (`maxPause` in `script/<id>.json`, 0.35 to 0.17 took
  1.3 seconds out of 32; since December 28, 2026 always 0.08: no pauses at all). Never speed up a spoken line.

### v11: a zoom on the beat (the owner on v10, December 16, 2026)

They found v10 "still and boring" and the bite "weak": "I want the bite to be close camera zoom showing the two teeth
and his neck".

- The speed limit is for travelling between beats. The beat itself gets a zoom that is over the limit on purpose: a hold
  marked `HARD` in `scripts/arms_cam.py` is never loosened, so the camera is on the fangs when they are bared.
- Zoom with the LENS from a metre and a half away (20 mm to 64 mm), not by flying in. Half a metre from a body that is
  turning, the camera went through its jaw, its coat and its tail for a second of green and white frames.
- Get there in steps that each show something: everyone (the swipe), the one about to be bitten alone, looking the
  wrong way, with room over his shoulder (where the other one comes up), then the mouth. A straight zoom from the wide
  to the mouth spent its middle on the back of a coat.
- Aim the close-up at where the action will be, so the strike comes down INTO the frame; do not chase it.
- Pull back in time for whoever is thrown to be seen the whole way: the next hold is a two-shot (the bitten one near,
  the thrown one going away behind him), not the close-up held on.

## The St Kilda clip (the owner's reference for joins and story flow, December 18, 2026)

`C:/YT channels/Stiix/rick-match/stories/02-st-kilda-mailboat/clips/r8_test_s01-s03_seamless_v1.mp4`, 15.6 seconds.
The owner: "Look at the transitions. Look at how the story is unfolding."

- The hook is one odd action, done inside three seconds, and the camera goes WITH the thing (a man throws a
  lifebuoy; we follow it down the cliff into the sea).
- Then faces fill the frame: the crowd laughs, one man runs up to the lens.
- Then ONE continuous pull up from the village through the clouds until the island is a dot, on the words that say
  where and when.
- Then a whip down into the next place, and three faces walk up to the camera.
- No dissolves between two stands. Every change of place is a camera move. Every chunk of the caption has a new
  picture: what is said is what is seen.

What we took for the Hal Short (v6): the first join is a push in onto the ring on his fist and a pull out of the
same ring in the crater (`halcommon.JOIN["ab"]`, `RING_J`): on Oa the fist is full of other men's rings, in the
crater there is one, so the join says "before" by itself. The second join is his take-off (kept). A new line of the
voice gets a new framing or a new action in the same framing: his face when the words are about him ("all seven
million people": his head sinks, his eyes shut), his father's mouth moving when the words are that his father is
speaking, the city going out on "and the city went with it", not before.

## Captions

The timeline has every word's time (`lines[].words[] {w, t}` in seconds), so captions can follow the voice word by
word. Show one to three words, low-centre (`y` about 0.72), and never over a face. Hide them during a black frame.

### Words that act (the owner, December 31, 2026: "make unique text animations ... I don't want it to be a replica")

`scripts/live_words.py`, used by `spider_cut_comp.py` for every film that has an entry in its `FILMS`. No box, no yellow highlight that jumps along: the word that is said wears a suit, comes in the way its owner would, and does what it means.
- **Names wear their suit** the whole time: Spider-Man red with web lines, the black suit dripping, cosmic with a sky moving inside, Doom riveted steel with a green edge, the Surfer chrome, Galactus violet and gold, the Hulk green and cracked. Every other word is white once it is said, in the part's colour while it is.
- **How words come in belongs to the part of the film**: `swing` on a thread (Spider-Man), `rise` out of a puddle (the black suit), `gather` out of stars (cosmic), `stamp` (Doom).
- **A dozen words in a film act**: BEAT UP is hit, UNFAIR tips over like scales, THROUGH runs into something, FORCE FIELD stands in one, OUT falls over, NOISE shakes in waves, DOOM! fills the picture, ORBIT loses its weight, SILVER SURFER carves in, GALACTUS is too big, BLEW UP does, WINS? is half his and half his. Not every word: the others are quiet so that these are seen.
- **It must still be read first**: whole within two frames, words that belong together stand together (`chunks`), nothing over a face (flying letters go down and out), the lower edge above 82% of the height.
- **A word that hits something has a sound of its own**, quiet, from recorded parts (`t_...` in `script/spidervsdoom-sfx.json`); where the picture has a sound on that frame already, none.
- A new film: an entry in `FILMS` (names, parts, chunks, acts), then a sheet of moments before the frames are filmed: the picture may be any test frame.

## Land, hold, whip (the owner's second reference, gNAviiNK0y4, and their camera kit; December 20, 2026)

On Pompeii preview v1: "the camera moves are not that good with the transitions. Like, study the camera moves from the
references I sent and make better transitions". The reference, frame by frame: 44 seconds, NO hard cut, about 20 whips (one
every 2.2 seconds). What we took, with our own stories and look:

- A framing LANDS on a composed picture and holds it (half a second to three seconds) with a slow drift, while one thing
  happens. Then the camera whips to the next one in 10 to 20 frames, blurred hard, and lands again. It arrives 6 to 12 frames
  before the word it is for. The old `Glide` averaged its keys, so it drifted all the time and never arrived anywhere.
- A whip goes along the real place: up the street to the mountain, across the road to the other door. The viewer always
  knows where they are. A jump in time hides in the middle of one.
- A change of place is a whip up into the sky that comes down out of the other place's sky (both cameras are looking at
  sky while the pictures mix), the light changing over one held picture, or something that covers the lens.
- In code: `F(a, b, pos, look, lens, vel, lvel, via)` and `Whip` in `blender/pompeii/pcommon.py`. Eevee's `motion_blur_max`
  is 32 pixels by default, which cuts a whip's blur short: 160, six steps, a shutter of 0.6.
- A camera nailed to a walking man makes a still picture of him. It rides with him a little slower or faster than he goes.
- Things that fall run on the story's own clock (`sec(f)` in `shot_day.py`): the same roof comes down in slow time, in the
  hook and from another side later, and is always in the right state.

## Glide, and change the picture on a shape (the owner's reference 9pCM3pCuo48, on Doom preview v2, December 22, 2026)

The owner: "Look at transitions and camera it's good", "our camera movements and transitions are so harsh also our
hook could be better and when he beat cyclops it was too fast I couldn't comprehend what happened also camera moves
could be better". Studied frame by frame (ten frames a second, the first twenty seconds). Technique only: never that
creator's characters, pictures or story.

What its camera does:

- Frame 0 is a wide picture that is ALREADY going in. Half a second later the face fills the frame. The hook is one
  push, never a held stand.
- Every move is a push in, a pull out or a slow turn round somebody, and its subject stays in the middle of the
  picture all the way. It never goes sideways across empty set to find the next thing.
- Every frame of a move can be read: almost no smear. A move takes ten to fifteen frames and eases at both ends.
- A hold is never a stand: it drifts, and somebody acts in it (a hand comes up, a head turns).

What its transitions do:

- A change of subject is made on a SHAPE the two pictures share, at the same place and the same size: the room seen
  from above becomes a ring of small portraits, a portrait in a circle grows until it IS the next close-up, a chess
  piece tips over and its round head is the next man's head. Eight to ten frames, one picture melting into the other
  while the camera keeps moving the same way.
- One picture idea (the board and its pieces) is come back to between the story's scenes, so a join always has
  somewhere to go.
- No whips, no turns into an empty sky, no cuts to black.

What we took for Doom preview v3 (`blender/doom/cam.py`, `marks.py`):

- `cam.AIM`: on every move the camera turns to the next subject sooner than it gets there, so the subject is in the
  middle before the move lands. `cam.STRETCH = 7`, `cam.SHUTTER = 0.3` (0.6 smeared every travelling frame), the lens
  moves by its ratio so a zoom looks even.
- The hook opens wide and already pushing in (a framing set BEFORE frame 0), on Thanos's face inside a second.
- The joins are discs. The hook ends on the moon; take B opens on an Earth, the same size in the same place
  (`marks.FRAC_AB`, `marks.lens`). The sun Johnny was turned into fills the same disc as the Thing's eye
  (`marks.FRAC_CD`). The two mask joins stay.
- A turn up into an empty sky and down out of another is not a join. It was the "harsh" one.

A beat that ends a fight is a chain the viewer can follow, each link seen causing the next, in ONE held framing:
the push, the hit landing on the other man, his head going back, his light going out, the fall, him lying there, and
the winner looking down at him. The camera stays until he is down. Time for it comes out of the next join (it moves
later), never out of a word.

## Cut on the words (the owner on Spider-Man variants preview v2, December 25, 2026)

"the video feels slow, pacing slow, and it's not exciting ... I got no reason to stay ... sometimes the video changes scenes
every 2 or 1 second ... scenes changing, voice pitching up and down ... The camera zooms, camera moving, and like the
references I sent you." So this beats "one place, one take" for a Short that is told by a narrator: a FIGHT still keeps one
framing long enough to be followed, everything else is cut.

What was measured (change from frame to frame, and jumps of the picture): v2 was nearly still for 40% of its frames with 25
big jumps a minute; the references are still for 2 to 21% with 41 to 54 jumps a minute and a median shot of 1.1 to 2.3
seconds. Measure a preview the same way before it goes out.

- **A shot list in data, not a camera path.** `blender/spider/shotlist.py`: every shot has its own place, frames (from cues
  or spoken words), size (`fh`, metres of the world the picture is high), lens, angle, tilt and move. 58 shots in 50 seconds,
  median 0.83 s, none over 2 s. The cut falls ON the word the new picture is about.
- **No two shots in a row have the same size or the same angle.** Wide, then a face, then a hand. A low lens (14 to 18 mm,
  the camera at knee height looking up) for whoever has the power, a long one (28 to 32) for a small thing. The tilt changes
  sides from shot to shot and settles as the shot runs.
- **Turn round in a place.** One door behind every roof shot made one picture out of twenty. The cards turn with the camera
  (`turn`), so a shot can look 40 to 50 degrees to either side: into the sun, along the tanks, at the city.
- **Every shot moves from its first frame**: in fast, then it goes on drifting (`EASE["out"]`). A snap by the lens and a knock
  on the camera only on a blow, a landing, a bite.
- **What a cut shows is a new thing**, never the same drawing nearer: the hand that is bitten, the glass on the floor, the
  boots, the screen.
- **The first nine seconds promise the film**: all three heroes are seen, a second each, before the first tale starts.
- **Hits throw something**: grit, rain water, glass, sparks, small (under a centimetre), flying their own arcs. Big flat
  triangles read as confetti.
- **Weather and light change inside the film** (rain in the street, a red beating alarm, night falling on the roof), each
  with its cause in the picture.

### A fight is seen to its end (the owner on preview v4, December 26, 2026)

"when he said the vulture attacked Aunt May, and the spider noir like finished him, it like showed the punch, then a cut. So like I
didn't fully get what even happened." The rest: "The camera moves are good. Okay, I like that style. We should keep it like this". So the
cut on the words stays, and a blow is the one thing that is never cut on:

- **Who has whom comes first, in one picture.** The villain's hand is ON her wrist and she pulls, both faces seen, before anybody comes in.
  In v4 she and the Vulture were never in the same picture, so nobody knew what the punch was for.
- **One take from the hero coming in to the loser lying there**: comes in, hit (frozen for three frames), the flight, the crash into something that
  breaks, the slide down, out cold. About a second and a half for the whole chain. `v3` in `shotlist.py`: the camera pushes on the kick
  (`zoom`), then goes with the thrown man and lets him land in the middle of the picture.
- **He lands in something**: the crates scatter (`crates` in `blender/spider/cut.py`), so the landing has a weight and a sound of its own.
- **Then the two who are left**, one second: he turns to her, she lets her breath go. That is what the fight was for.
- **The voice makes room.** If the line is over before the fight is, a second of quiet goes in after it (`scripts/spider_v5_voice.py`).

### A line that has to be understood is one picture (the owner on Superior Iron Man preview v1, December 29, 2026)

"the video is good ... but it's fast a bit like there r some parts I can't follow well", "when u said it was a free trial it went by fast", "it's just the scenes with it are fast", and in the end: "For 0:18 to 0:22 needs to be slower a bit that's
it". Not the voice, not the hook, not the rest. Measured on that stretch: 7 pictures and 10 separate actions in 5 seconds, and the one the joke needs (his eyes going blank) was on for 0.4 s, tiny, in a wide picture.

- Where a line sets something up or lands a joke: one picture, one action, 0.9 to 1.5 s. (Five seconds: four pictures.) The rest of the film keeps its second or less.
- What goes is the extra: the second blow, the second joke on the same line (grandpa's belly). The voice is never slowed or padded for it.
- The joke is the biggest thing in the picture, stays up for about a second, and works with the sound off: the free trial is over, so each of his lenses shows a price.
- Before a preview goes out, stop on every joke and every turn of the story: can it be read at phone size, and for how long?

## The camera positions to keep (the owner, December 28, 2026: "Yes, save the camera position. Look at how the camera keeps moving")

They sent the finished Spider-Man variants film again (49 s, 84% stayed) as the one to start from. These are its 56 cameras, read out of
`blender/spider/shotlist.py` (`cam_at` there turns a row into a place, a lens and a roll). A new film takes its cameras from this table: find the row
whose picture does the same job, copy its numbers, then change the subject.

- `fh` is how many metres of the world the picture is high at the subject (a man is about 2 m): 0.5 to 1 is a face, 1.5 to 2.5 a body, 3 to 7 the place.
- `az` round the subject, `el` up (minus is from below looking up), `roll` the tilt; "a to b" is how it moves during the shot. **Nearly every row moves in
  all of them at once**: closer, round, and levelling out. That is what "the camera keeps moving" is.
- `out` = in fast, then it goes on drifting (the usual one); `io` = a slow curve for a move the viewer should notice; `snap`, `shake` = only on a blow, a landing, a shock.

| shot | s | what it is for | fh | lens | az | el | roll | how |
|---|---|---|---|---|---|---|---|---|
| h1 | 0.73 | hook: his face over the mask he holds | 1.36 to 1.16 | 24 | -9 to -1 | 5 to 1 | -8 to -3 | out |
| h2 | 0.73 | hook: the mask as big as the screen | 0.66 to 0.5 | 30 | 10 to 3 | 9 to 5 | 8 to 2 | in_ |
| h3 | 0.67 | hook: it bursts, from low | 1.75 to 1.3 | 18 to 20 | -34 to -26 | -8 to -5 | -7 to -2 | out +shake |
| h4 | 1.10 | hook: he is alone, wide then onto his face | 3.7 to 1.2 | 18 to 24 | 26 to 8 | 4 to -2 | 5 to 0 | io |
| t1 | 0.87 | a hero lands on us | 3.6 to 2.5 | 16 | -14 to -6 | -14 to -8 | 8 to 2 | out +shake |
| t2 | 0.67 | face | 1 to 0.8 | 32 | 9 to 4 | -4 to -2 | -6 to -2 | out |
| t3 | 0.87 | face, second hero | 1.25 to 0.85 | 24 | -16 to -6 | -8 to -3 | 8 to 3 | out |
| t4 | 1.00 | third hero, from below | 2.2 to 1.45 | 16 to 20 | 14 to 4 | -12 to -5 | -9 to -2 | out +shake |
| n1 | 1.07 | he swings in, camera goes with him | 2.6 to 3 | 26 to 18 | -8 to 0 | -14 to -8 | 7 to 0 | out +follows |
| n2 | 0.87 | landing, up his body to the face | 1.9 to 1.35 | 18 | 10 to 3 | -6 to -10 | -5 to 0 | io +shake |
| n3 | 0.73 | wide, the street | 7.4 to 5.6 | 22 | 7 to 2 | -3 to -2 | 3 to 0 | out |
| i1 | 0.63 | a hand and what it touches | 0.95 to 0.72 | 26 | 10 to 4 | 4 | -7 to -2 | out +snap +shake |
| i2 | 0.67 | face, it hurts | 1.35 to 0.95 | 20 | -14 to -5 | -6 to -2 | 9 to 3 | out |
| i3 | 1.10 | body and the thing on him | 1.7 to 1.28 | 26 | -8 to 4 | 8 to 2 | -4 to 3 | out |
| i4 | 0.73 | the floor: the thing falls | 1.7 to 1.25 | 16 | 16 to 9 | -3 to 4 | 6 to 2 | out +shake |
| s1 | 1.13 | up the suit, boots to face | 1.35 to 1 | 22 | -18 to -4 | -3 to -6 | -5 to 0 | io |
| s2 | 0.70 | face | 1.4 to 1.05 | 26 | 12 to 5 | 3 to 0 | 6 to 2 | out |
| s3 | 0.60 | from below, power | 2.7 to 2.1 | 16 | -12 to -5 | -15 to -12 | -7 to -3 | out |
| v1 | 0.67 | villain walks, camera with him | 1.75 to 1.3 | 18 | 16 to 8 | -9 to -6 | 8 to 4 | out +follows |
| v2 | 0.70 | who has whom | 3 to 1.75 | 20 | -16 to -9 | -5 to -3 | -6 to -2 | out +shake |
| v3 | 1.47 | the FIGHT in one take | 4.1 | 18 | 7 to -5 | -6 to -4 | 5 to -2 | lin +shake +follows |
| v4 | 0.63 | the two who are left | 2.45 to 2.1 | 22 | -12 to -5 | -3 to -1 | -5 to -1 | out |
| m1 | 0.80 | mask | 1.5 to 1.1 | 20 | -15 to -6 | -8 to -4 | 7 to 2 | out |
| m2 | 0.93 | whole suit, from below | 2.4 to 1.9 | 16 | 12 to 5 | -13 to -9 | -7 to -2 | out +shake |
| m3 | 0.83 | the man, in on his face | 1.5 to 1.2 | 24 | 14 to 5 | -5 to -2 | 5 to 0 | out |
| m4 | 1.03 | out from his face | 1.35 to 2 | 22 | -12 to 6 | -2 to -4 | -4 to 0 | io |
| b1 | 0.77 | the boss offers | 1.6 to 1.25 | 20 | 12 to 4 | -8 to -5 | -7 to -2 | out |
| b2 | 1.30 | one take: glass from hand to lips | 1.05 to 0.95 | 24 | -14 to -4 | 3 to -4 | 6 to -3 | out +follows |
| b4 | 0.47 | the shock, snap zoom | 1.75 to 1.7 | 18 | 9 to 5 | 4 to 0 | 8 to 3 | out +snap +shake |
| b5 | 0.30 | glass breaks on the floor | 1 to 0.8 | 16 | -14 to -8 | 3 to 4 | -5 to 0 | out +shake |
| r1 | 0.90 | run, camera beside him | 2.5 to 2.2 | 16 | 24 to -14 | -7 to -5 | -6 to 4 | out +follows |
| r2 | 1.40 | wide machine, in on the face | 3.9 to 1.1 | 16 to 24 | -18 to -4 | -13 to -3 | 8 to 0 | io +shake |
| g1 | 0.60 | who did it | 1.45 to 1.05 | 22 | 14 to 4 | -9 to -6 | 7 to 2 | out |
| g2 | 0.93 | screen, then a whip to him | 1.35 to 1.05 | 20 | -24 to -8 | -6 to 0 | -8 to 0 | out +follows |
| g3 | 0.70 | pain, close | 1.5 to 1 | 22 | -12 to -4 | -7 to -2 | 9 to 3 | out +shake |
| g4 | 0.63 | pain, whole machine | 4.2 to 3.2 | 16 | 18 to 8 | -11 to -10 | -9 to -3 | out +shake |
| f1 | 0.83 | jumps out | 3.4 to 2.4 | 16 | -13 to -4 | -13 to -8 | 8 to 0 | out +shake |
| f2 | 0.70 | fangs, closest | 1.05 to 0.72 | 24 | 9 to 3 | -7 to -3 | -7 to -2 | out +shake |
| f3 | 0.70 | claws | 1.75 to 1.25 | 16 | -12 to -4 | -9 to -4 | 6 to 0 | out |
| c1 | 1.73 | two of them, in on the hands | 2.8 to 1.75 | 20 to 24 | -18 to -2 | -6 to 0 | -5 to 3 | io +shake |
| c3 | 0.97 | the point | 2.5 to 2.9 | 18 | 11 to 4 | -8 to -6 | -6 to 0 | out +snap +shake |
| e1 | 0.70 | he turns away | 2.6 to 2.2 | 18 | -14 to -4 | -6 to -4 | 5 to 0 | out |
| e2 | 2.00 | alone, wide then in, night falls | 3.4 to 1.15 | 18 to 26 | 44 to 30 | -6 to -4 | -5 to 1 | io |
| x1 | 1.13 | paper is handed over | 3.6 to 2.9 | 20 | 12 to 4 | -6 to -4 | -5 to 0 | out |
| x2 | 0.50 | paper, close | 0.95 to 0.72 | 30 | -7 to 2 | 6 to 2 | 6 to 1 | out |
| x3 | 0.87 | mask reacts, snap zoom | 1.25 to 0.85 | 22 | -46 to -36 | -7 to -4 | -6 to -1 | out +snap |
| q1 | 1.13 | walks off, camera with him | 1.5 to 1.35 | 22 | 42 to 34 | -6 to -3 | 5 to 0 | out +follows |
| q2 | 0.87 | the suit changes | 1.75 to 1.3 | 22 | -15 to -5 | 8 to 1 | -5 to 0 | out |
| q3 | 0.70 | from below, hero | 2.9 to 2.2 | 16 | 42 to 30 | -17 to -12 | 7 to 1 | out |
| l1 | 0.80 | the glider comes | 2.7 to 2.2 | 18 | -10 to 2 | -9 to -4 | -16 to -8 | out +follows |
| l2 | 0.63 | all three, wide | 4.1 to 3.3 | 16 | 10 to 3 | -11 to -8 | 8 to 2 | out |
| l3 | 0.53 | the hit | 2 to 2.4 | 18 | -8 to -3 | -7 to -4 | -10 to 0 | out +shake |
| o1 | 0.93 | holding him | 3 to 2.1 | 18 | 16 to 5 | -7 to -3 | 6 to 0 | out |
| o2 | 1.37 | face | 1.6 to 1.2 | 28 | -40 to -30 | 3 to 0 | -3 to 0 | out |
| w1 | 1.27 | slow wide | 4.6 to 3.3 | 20 | 44 to 32 | -5 to -2 | 0 | lin |
| w2 | 0.83 | the first picture again (loop) | 1.75 to 1.36 | 24 | 2 to -9 | 0 to 5 | -2 to -8 | io |

What the table says when it is counted: the longest shot is 2 s, 45 of 56 are between 0.6 and 1.2; 51 of 56 end CLOSER than they start; the side (`az`) nearly always
changes sign from one shot to the next (8 times in one place it does not); low cameras (`el` under -5) for whoever has the power.

## Joins people feel (the owner on Superior Iron Man, December 28 and 29, 2026)

"the tram from behind him would walk fast, and the camera go through it as a transition ... it feels creative and also makes people so engaged", "cool transitions, seamless and smooth". So about one cut in five is a join you can name, the rest are
hard cuts on a word or a blow. The kinds, all in `blender/ironman/ishots.py`:

- **THROUGH a thing, with the cut inside it** (`fly`, `out`). The cable car is seen coming behind him first (and its bell is heard), the camera backs away over the street, goes in at the front window, the picture is cut in the MIDDLE of the car, and
  it comes out of the back window at another hour. What makes it hold: the thing itself is in both sets, the camera's place, direction, lens and speed are the same on both sides, and so is the light inside (the lamps in the car go from noon's to
  the evening's in the seven frames before the cut). The inside tells the story too: a board over the doorway says FREE TODAY on the way in and $99 A DAY on the way out.
- **The head turns away and turns back somewhere else**: `swing_out=(degrees right, degrees up, frames)` on the shot that ends, `swing_in` with the same numbers on the next. 52 to 64 degrees in 4 to 7 frames; up for "from the sky", sideways for
  "meanwhile". The two blurs should be of one brightness.
- **The same man, spot, size and pose, and only the world changes** (the field becomes the roof): one light over his fingertip is on both sides, and he walks out of the pose after the cut.
- **Onto the same shape** (`last_bulb`, `street_lamp`): the one lamp of the hoop that still burns is the street lamp's globe, same place and same radius in the picture. Measure both frames, do not guess.
- **Between two people** (`between`): the camera flies between the two friends who are talking, to the one they are talking about. Their cards go past the lens out of focus. A card is flat: keep the camera square to it until it has gone by.
- **The last frame is the first one**, and only the hour is different (a thumb on YES, at night, at noon).
- Film every join frame by frame first (`bash scripts/iron_frames.sh out/<film>/st 40 8 3 87,88,89,90,91,92`): a join is judged on the three frames each side of the cut.

## The first picture, and something at least every second picture (the owner, December 29, 2026)

"the animation of the tram going through the screen, the camera keeping movement, the zoom in when you said he inserted the plastic chip ... Like every 2 scenes something is happening ... camera zooms in, camera zooms out, tram moves in, transition ... These are the things that make you continue the video. And also the start is
really important". Counted on 48 Shorts; the table and what it does not prove: "How the big ones start" at the end of `lessons.md`.

- **The first picture is one take of 1.5 to 2.5 s**: the hero big, the craziest thing already happening to him, the camera a quarter closer or more by its end, or going into something (a mouth, a hole in the road, a window, a train, a phone's screen). Only then does the cut on the words begin. Seven pictures in the first three seconds
  (Superior Iron Man) is two to three times what the hero Shorts that hit show; only Doctor Canon's quick cards have as many.
- **From then on at least every second picture has an event of its own**: a fast zoom onto the one thing the line names, a zoom out that shows how big it got, a thing that comes through the screen, or a join. Fast zooms and joins divided by pictures: Superior Iron Man 0.62, variants 0.45, Thor vs the Sentry 0.38. Under 0.5 something is
  added. Not a bigger shake: something the story does.
- **The two the owner named, to copy from** (`blender/ironman/ishots.py`): the cable car (`fly` into it, `out` of it) and the USB stick (`l6`: the stick alone, big, 0.92 to 0.74 m high in the frame at 30 mm, turning from the left to the front, a small shake and one spark on the frame it goes in, 0.6 s).
- **The check on a preview:** open it in the browser pane, run `scripts/study_starts.js` on it (`study(['this'])`, `shots('this')`), and look at frame 0 as small as a stamp: who is it, and what mad thing is happening to him?

## What he is going to hit is whole in the picture first (Spider-Man vs Doctor Doom, December 30, 2026)

He was thrown through a snowman, and nobody would have known: a cut-off white edge for four frames, then clods out of nowhere. A crash is understood when the thing stands there WHOLE for a third of a second before he reaches it. So the camera leads him: from the moment his heel slips it looks ahead of him, and gets a quarter wider, until the hit;
then it goes in with him to where he lands (`follow` and `zoom` of `h1` in `blender/doomspidey/dshots.py`). The thing breaks on the frame his back touches it, not when the beat says so: look at the frame before and the frame after.

- **The one who gets hit stands in the picture from the first frame.** The kick on the web was a smear: the camera ran along with Spider-Man and Doom came into the picture on the hit itself. Now both are in one framing, Doom whole on the left, Spider-Man swings in from the right, and the camera CLOSES IN on the hit (3.3 m times 1.5 to 1.05)
  instead of running with the one who swings (`p3`). The camera runs along with a man who is thrown, never with a man who arrives.
- **The first half second goes in on the two faces.** With the men at a third of the height our opening was small beside the paper bag's and the three variants' (we put the first frames of four films side by side, 90 pixels wide). So before anything flies the camera pushes in by a quarter in eleven frames (1.14 to 0.88), onto both heads with the
  beam between them, and opens again to lead him to the snowman. The check: the first five pictures of the new film above those of the films that held people, as small as stamps.

## A fight's pictures are long enough to read (the owner on Spider-Man vs Doctor Doom preview v3, January 1, 2027)

"It feels a little bit fast, and I don't catch on what's happening." It had a cut every 0.97 s, the rule for told stories, and in a fight that is a slideshow of poses. So in a fight:
- 1.2 to 2.2 s a picture, one blow from its start to where the man ends up. The camera goes WITH the thrown man (up to the sign, down the tower, off the roof backwards): that is the speed, not the cuts.
- The thrown man stays in the picture until the cut. A card that leaves the edge early leaves an empty place: read the staging sheet for frames with nobody big in them.
- The camera stands beside the line between two fighters, 30 to 40 degrees off it. On the line itself a beam, a web or a fist is hidden behind the near man.
- Lens 15 to 20 mm, the camera low, rolled 5 to 12 degrees one way at the start and back through level at the blow. Floor, a wall and sky or ceiling all in the picture.
- `shutter` 0.45 where the camera itself travels fast, 0.6 for blows in front of a calm camera. At 0.6 on a flying camera the lit letters of a sign were double.
- `text_y=0.80` where a body lies low.
The pattern: `CAM` in `blender/doomspidey/wshots.py`.
