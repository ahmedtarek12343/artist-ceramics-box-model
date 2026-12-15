# Character animation

The characters are finished card designs. Animate them; do not redesign them. The bar is a cartoon actor living in
the scene, never a still picture sliding around. A simple action done well beats a complex one done badly.

## Poses

A pose is angles in degrees from straight down. `armR: [upper, forearm]`, `legR: [thigh, shin]`, `head` (positive
bows), `lean`, `view` (0 front, 1 profile). In front view `armR` is on screen right and positive goes out and up;
`armL` uses negative numbers. 90 is straight out, 165 is overhead.

```ts
const STAND: Pose = { view: 0, armR: [9, 12], armL: [-9, -12], legR: [6, 1], legL: [-6, -1], head: 0 };
const pose = keyed(F, [
  [t - 6, STAND],
  [t - 2, { ...STAND, armR: [-8, 10], lean: -3 }, "io"],   // anticipation: back first
  [t + 3, { ...STAND, armR: [96, 150], lean: 5 }, "out"],  // the move, fast
  [t + 7, { ...STAND, armR: [88, 140], lean: 3 }, "io"],   // settle past the pose
  [t + 20, { ...STAND, armR: [88, 140], lean: 3 }],        // hold so it reads
]);
```

- `keyed(F, [[frame, pose, ease], ...])` with eases `io`, `out`, `in`, `snap`, `back`. A key's ease shapes the move
  into that key. Keys must be in increasing frame order.
- `track(F, [[frame, number, ease], ...])` does the same for one number (a height, a slide).
- Every big move gets an anticipation key before it and a settle key after it. Hold a key pose 8 to 12 frames.
- **Dropping an arm:** key the elbow leading down (`[72, 150]` then `[30, 74]`) so the arm never passes through
  straight-out. That one frame reads as a T-pose.

## Faces

`Hero` props: `mood` (`neutral`, `angry`, `smirk`, `wide`, `sad`), `expr` (`shout`, `grit`, `grin`, `pain`, `laugh`),
`gaze: [x, y]`, `blink: 0..1`, `brow: -1..1`, `wind`, `glow`.

- `gz([[frame, [x, y]], ...], 4)`: the eyes jump to each new target in a few frames. Eyes lead; key the head a few
  frames later, then shoulders, then arms.
- `blinkAt(f1, f2, ...)`: a 4-frame blink at each frame. Blink after a surprise and before a turn.
- `bump(t, up, down)`: 0 to 1 to 0, fast up and slow down, for a brow flick, a flinch, a recoil.
- Change mood on the emphasised word, not at the start of the line. The reference changes a face every half second
  to a second; aim for a new expression at least every second or two.

## Hands and contact

- `heroJoints(who, pose)` gives joint positions without drawing: `armR.tip` for a fist, `head(x, y)` for a point on
  the head, `chest`.
- `reachArm(who, pose, "armR", target)` returns the two arm angles that put the wrist on a point, for a hand on a
  shoulder or a prop. The hand comes in from above; it never sweeps across the other body.
- Pick up: look, reach, contact, grip, lift, adjust for the weight. Put down: align, contact, release, hand away.
- A prop held in a hand is positioned from the joint every frame, so the grip never slips.

## Body and feet

- `man(who, at, { pose, sq, sx, rot })` stands a card in the set and casts a real shadow. `sq` squashes from the feet
  for landings (about 0.12 for two or three frames, then stretch past and settle).
- `turnSx(t)` narrows the card for a few frames around frame `t` to sell a turn between front and profile.
- `walkSide(phase, k, slump)` is a side-on walk cycle. Move the character by the same phase so feet do not slide.
  Match the walk to the mood: slumped and slow when tired, upright and quick when confident.
- A fall needs a cause, a shift of weight, arms reacting, gravity that accelerates, an impact and a settle.
- Animate cards on twos (`onTwos(F)`) while the camera moves on every frame.

## Reactions

Everyone on screen reacts to what happens: a flash, a sound, another character. Two characters who interact look at
each other, and the second reacts to the first one's reaction. Cut to a listener at least once in ten seconds.

## Checklist before a preview

- Nobody frozen for more than two seconds; everyone breathes and blinks.
- No sliding feet, no teleporting into a pose, no instant stops.
- No arm crossing a body or face, no limb through a prop, no T-pose frame.
- Stills checked at every pose change, contact, impact and turn. Fix the animation; never hide a defect with the
  camera.

## Taken from the owner's cartoon-shorts kit (December 2026): acting and faces only

The owner sent a second kit ("rick-style-short") and said: take its 3D world, character animation and facial
expression skills, keep our 2D cards and our rules. Its look, its stories, its sound rules and its no-dissolve rule
are NOT adopted. What we use, as numbers (we run at 30 fps; the kit's 24 fps numbers are scaled):

- **Pose changes anticipate and overshoot.** Every arm, head and lean key eases with about 7 % back first and 7 % past,
  then settles (`ease "act"` in the scene's `keyed`). Legs and hips ease plainly so feet stay planted.
  Anticipation for a big comic action is 10-20 f, overshoot settles in 8-12 f, no key gap under 4 f.
- **Overlap.** The head trails the body's lean by 3 frames and swings past it (clamped to 9 degrees); hair, capes and
  coat tails trail further. No two parts start or stop on the same frame.
- **Faces snap, never melt.** A face holds, then swaps on the beat. The card squashes about 5 % in the 2 frames
  before a big change, pops 6 % tall on the swap and settles in about 10 frames (pivot at the feet), and a blink
  covers the swap (`takeOf` in the scene). Big = wide eyes, shout, laugh, grit; smaller changes get half.
- **Change faces often, for a reason.** About every 1-2 seconds while a character is on screen, each face a reaction
  the viewer can name (shock, effort, relief, fear). Wild faces peak 5-10 frames, then settle to a milder one. After
  a take, hold the reaction 22-45 frames as a moving hold.
- **Never a dead still.** Breath 1-2 % over 2-4 s, sway from two slow sines, blinks every 2-5 s never in sync between
  characters, eye darts every 1-3 s (the `life()` layer already does this; keep it on for the whole shot).
- **Key poses land 3-5 frames before the word** they illustrate and hold at least 15 frames.
- **Gags:** setup at least 1 s, a 8-15 f beat, the payoff in 5-12 f, the reaction held 22-45 f. The camera lands
  before the payoff and does not move during it.
- **Background characters each get their own arc of reactions**, never the same beat at the same time.
- Arms never cross more than 40 % of the body's width; a raised arm passes behind the head, never across the face.

## Studied from the owner's reference Short (R-mWVMM-LAs, December 2026)

- A new pose every 0.3-0.7 s, each with anticipation and a settle; the face changes exactly on the stressed word.
- Talking mouths change every 2-4 frames across about six shapes; blinks are 2 frames, every 2-4 s.
- Characters keep moving while they talk (walk, turn, point); nobody stands and recites.
- Props are real objects that hands hold and use.

## A fight that is easy to follow (the owner's notes on preview v6, December 2026)

- It does not have to be hard, it has to be engaging. Webs do the work: catch, hold, swing, pull away, snap. A web
  gives both bodies a reason to move, and the eye a line to follow from one to the other.
- Everyone in the shot wants something you can name in four words (hold him back, get to his neck, get up). They said
  Spider-Man "was just moving around like an idiot": he had moves and no purpose.
- Nobody teleports. Someone who is hit, thrown or pulled is seen the whole way, from leaving to landing.
  `clash_check.py` prints the fastest body movement per frame; look at anything over about half a metre.
- A change of body (a man turning into a lizard) is calm: he notices his arm, lifts it, lays his other hand on it, the
  colour climbs. No head shaking, no twitching: it looks like something is wrong with him.
- What a story event changed must be visible on the body for long enough to read. The bite that gave Connors his mind
  back shows as two marks on the neck, two blinks, and his own human eyes in the lizard's face; he keeps them in every
  later shot.
