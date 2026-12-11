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
