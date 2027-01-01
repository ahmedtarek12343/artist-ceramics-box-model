---
name: histroic-hero-cards
description: Create and edit the Histroic channel's comic-book hero characters, which are flat ink-outlined 2D "hero cards" with rigged joints, heroic faces, expressions, capes, glowing eyes and idle life, drawn in Remotion + three.js and placed in 3D sets. Use this whenever the user wants a new character (a superhero, villain or civilian) for a Histroic Short, wants to change how a character looks (costume, face, hair, ears, glasses, build, cape, glow), needs a character posed or acting in a scene, or says things like "make Namor", "add Purple Man", "the face looks off", "make him more muscular", even if they don't say "hero card".
---

# Histroic hero cards

Every character in the Histroic Shorts is a **hero card**: a flat 2D drawing on joints (shoulders,
elbows, hips, knees, neck) standing in a 3D world. One function call draws the whole character from a
**look** (the base colours of each body part) plus three costume **layers** you write in code. The
faces are shared, so a new character mostly means choosing colours and drawing costume details.

`assets/code/` holds the working code: 25 characters are already defined (Doom, Thor, Captain
America, Sam Wilson, Superman, Sentry, Hulk, Bruce Banner, Ares, Purple Man, Wonder Man, Namor,
Cyclops, Gambit, Mystique, Magneto, the Fantastic Four, Yelena, Bucky, Guardian, Sentinel, Bob).
Copy what you need from them. `references/recipes.md` has full worked examples and a helper list.

## Setup

If the project already has `src/characters/Hero.tsx`, work there. Otherwise copy `assets/code/src/*`
into the Remotion project's `src/`. It needs `remotion`, `@remotion/three`, `@react-three/fiber` and
`three` (tested with remotion 4.0.548, three 0.187, react 19). Register `CharacterLineup.tsx` as a
1920x1080 composition to see a model sheet of any characters.

Rendering on a machine without a GPU needs `--gl=swangle`, and often `--browser-executable=<chrome-headless-shell>`.

## How a character is built

`src/characters/Hero.tsx` has a table `DEFS: Record<HeroWho, Def>`. To add a character:

1. Add the id to the `HeroWho` union at the top of `Hero.tsx`.
2. If it has a face, add a `HeroFace` constant next to `SUPER_FACE` (skin, iris, brow, hair style and colours, jaw).
3. Add an entry to `DEFS`:

```ts
namor: {
  h: 1.05,                                   // height against the average hero
  arms: [12, 12],                            // resting arm raise [left, right] in degrees
  stance: { legR: [9, 1], legL: [-9, -1] },  // how he stands
  look: { kind: "civ", torso, arm, fore, hand, leg, shin, foot, skin, hair: skin, hairStyle: "bald", build: 1.12, ...HEAD_FIT },
  gc: "#5AE0B0",                             // his glow colour (eyes, powers)
  under: (c, x) => [...],                    // behind the body: capes, long hair, wings
  over: (c, x) => [...],                     // on the body: muscles, belts, emblems, trunks, boots
  top: (c, x) => drawHeroFront(c, heroFace(NAMOR_FACE, x, burn, core)),  // the head
  side: { ... },                             // optional: the costume in profile
},
```

- **look** paints the base body: each limb segment gets its own colour. `build` is the bulk (0.7
  slim civilian, 0.92 Purple Man, 1.1-1.17 Superman and Sentry, 1.3 big brutes). Use
  `...HEAD_FIT` with `hairStyle: "bald"` and `hair: <skin>` for the modern heroic head, which is
  drawn by the `top` layer.
- **under / over / top** return arrays of drawn shapes using the context `c` (see the drawing API
  below). `x` carries the frame, glow, mood, expression and wind, so details can move.
- **side** is only needed if the character must be seen in profile (`pose.view: 1`). Without it,
  keep the character in front view (`view: 0`).

## The face (`faceHero.tsx`)

`drawHeroFront(c, face)` draws the neck, ears, head, brows, eyes, nose, mouth and hair.
`drawHeroSide` is the profile. Options on `HeroFace`:

| field | what it does |
|---|---|
| `skin`, `iris`, `brow` | colours |
| `hair` | `"super"` (short and neat, side part) or `"mane"` (long, parted, sways) |
| `hairColor`, `hairLite`, `hairDark` | the hair and its sheen and shadow |
| `jaw` | 0..1 jaw width (0.4 narrow and sly, 1 square hero) |
| `cleft` | chin cleft |
| `curl: false` | no forehead curl on `"super"` hair (only Superman has it) |
| `pointEars` | Namor's pointed ears |
| `shades` | dark glasses in that colour (Wonder Man) |

Mood (`neutral`, `angry`, `smirk`, `wide`, `sad`) sets the brows, eyes and mouth. Expression
(`shout`, `grit`, `grin`, `pain`) overrides the mouth for acting beats. Pass both through the `Hero`
props `mood` and `expr`; `heroFace()` copies them, plus blinks, gaze and sway, from `x`.

Glowing eyes: `...eyeBurn(c, burnK(x.glow), color, core, x.f, false)` after the face. They burn at
`glow` 0.7 to 1 (flames, halo and a light flare). Masked characters (Doom, Cap) use their own heads;
copy theirs.

## The drawing API (`FigureCtx` as `c`)

- `c.S.sp(x, t)`: a point on the torso, `x` across in world units (about ±0.2), `t` from 0 at the hip to 1 at the shoulders.
- `fp(c, u, t)`: the same, but `u` is a fraction of the torso's width at that height (-1 left edge, 1 right edge). Best for chest emblems and shirt Vs.
- `c.S.armR.sh / el / ha / tip`, `c.S.legL.hip / knee / ankle / toe`, `c.S.neck`, `c.S.hip`: joints, for things fixed to limbs (cuffs, ankle wings, shackles).
- `c.H(pts)`: head space (x across, y up from the neck; the face is about x ±0.17, y 0 to 0.5).
- `c.shape(pts, fill, key, {smoothing})`: a filled shape with the ink outline.
- `c.detail(pts, fill, key, line?, smoothing?)`: a shape drawn on the body (line = outline width, 0 = none).
- `c.stroke(pts, width, key, color)` and `ln(c, pts, width, key, color)`: lines (`ln` is brush-tapered).
- Every `key` must be unique inside one character.

Ready-made helpers in `Hero.tsx`: `physique` (pecs, abs, serratus), `muscles`, `limbLight` (light streaks down the limbs),
`torsoShade`, `boots`, `bootTop`, `cuffs`, `belt`, `capeFlow` / `capeSideFlow` (capes that stream with `wind`),
`capeYoke`, `shield`, `star`, `ellipse`, `mixHex`, `shadeOf`. The examples in `references/recipes.md` use them.

## Posing and placing

```tsx
<Casts>
  <group position={[x, y, z]} scale={1}>
    <Hero who="namor" frame={onTwos(F)} fps={fps} boil={boilStep(F)} shadow={false} name="namor"
      pose={{ view: 0, armR: [92, 92], armL: [-40, -110], legR: [22, 40], legL: [-6, 20] }}
      facing={-1} mood="angry" expr="shout" glow={0.5} wind={0.3} />
  </group>
</Casts>
```

- Pose angles are degrees from straight down: `armR: [upper, forearm]`. In front view `armR` is on
  screen right, positive goes out and up; `armL` uses negative numbers. 90 is straight out, 165 is overhead.
- `head` positive bows the head; `lean` tilts the spine. `facing={-1}` mirrors the card.
- Characters are about 2.9 units tall at scale 1 with their feet at the group origin.
- `heroJoints(who, pose)` gives joint positions without drawing, e.g. `J.head(±0.086, 0.262)` for the eyes (to put glows or beams there) and `J.armR.tip` for the fist.
- Animate on twos (`onTwos(F)`) while the camera moves every frame; `boilStep(F)` makes the ink lines wobble.
- `mono="#05030C"` draws the whole card in one colour (a shadow version of the character).

## Rules the channel owner set (keep them)

- No block or silhouette characters: real faces, costumes, muscles.
- Arms must never draw over the body by mistake. Front view decides from the pose; force it with `armRFront` / `armLFront` in the pose.
- Characters always have idle life (breathing, blinks, cape and hair sway). `Hero` does this when you pass `frame`.
- Each character gets a distinct silhouette: build, height, hair, cape or no cape.
- Everything is deterministic: frame in, seeded `random()`, never `Math.random()`.
- Marvel and DC characters are fan content: say once that videos can be claimed, then carry on.

## Workflow for a new character

1. Look up the character's classic costume (colours, emblem, hair, signature item). Pick the closest existing character in `DEFS` and copy it.
2. Write the face constant and the `DEFS` entry. Start with the look colours, then `over` details, then extras (cape, wings, glasses).
3. `npx tsc --noEmit`.
4. Render the lineup still with the new character next to two known ones and look at it. Check the face reads at small size, nothing pokes through the body, colours match the costume, and the height and build feel right next to the others.
5. Show the still to the user before using the character in a scene.

## Owner's note (December 2026): comic-accurate, distinct, expressive

"make the characters look comic accurate and different not all same look and make them more expressions like change
expressions frequently as the video requires with appropriate ones".
- Look up the character's look in the era the story comes from (Morbius 1971: Gil Kane's blue and red, the tall collar,
  the flat bat nose; the Lizard: long crocodile muzzle, Connors' lab coat torn, purple slacks, tail).
- Every card gets its own silhouette: height (`h`), bulk (`build`), stance and resting arms differ between cast members.
- Faces change on the beat, about every second while a character is on screen: key them with `faceAt(F, [[frame, mood,
  expr?], ...])` from the cue frames (shock = wide, effort = angry + grit, relief = smirk + grin, fear = sad + pain).
  A custom head (the Lizard) must read every mood and expr the scene uses.
- `look.noArmR` drops the right arm (Curt Connors); the costume draws the pinned sleeve.

## Owner's note (December 24, 2026): the richer card, and a character sheet for every character

With our own Sentry card as the picture: "our models i want them to look like this like that 2D but more details more
depth more color ... that they seem 3D shading and toon shading and lighting and everything more deatils on the hands
the feet directions and stuff the movement of their hair", "Create the character sheet, front and three-quarter. Makes 6
expressions: neutral, happy, angry, scared, sad, suspicious. and more expressions and for their mouth and nose and
everything i want them rich in reactions and movements".

So a card stays a flat 2D card, drawn so it seems to have volume, and every character gets a sheet before scenes are built.
`sentry2` is the first one (the old `sentry` is untouched, so the Sentry Short still renders the same).

- **`look.rich: true`** turns the richer look on for a card. What it gives:
  - Body (`depthPass` in `Hero.tsx`, after `physique` and `limbLight`): a deep tone inside every shadow, a cool rim light
    down the far edge of the trunk and every limb, a lit strip down the near side, the shadow one form throws on the next
    (head on chest, belt on hips), seams. No round lights on a man's chest: they read as breasts.
  - Face (`rich` in the `HeroFace` options): a core shadow and a cool rim on the far side, lights on brow, cheek, nose and
    lip, the lid's shadow on the eye, an iris with a dark ring and two lights, nostrils that flare.
  - Hands: fingers with a fine steady outline, a line between each two, a light on each knuckle, seams on the back.
  - Cape (`capeRich`): folds from the shoulders to the hem, the dark channel between them, a rolled hem.
  - Hair: a lock each side of the parting and more strands, light on the lit side, deep in the shadow.
- **Three-quarter**: `pose={{ turn: 38 }}` turns the body and head toward +x (`yawX` / `headYaw` in `Figure.tsx` slide every
  point round a rounded form; the far side is squeezed, the nose and mouth stand out). Mirror with `facing={-1}`.
  `headTurn` turns the head on its own. A cape hangs behind a turned body.
- **Feet point somewhere**: `pose.toeR` / `toeL`, 0 = at the viewer, 1 = to +x, -1 = to -x (`bootOf` draws the boot's
  length on that side). A turned body turns its feet with it. A stance gives a default (`toeR: 0.45, toeL: -0.45`).
- **Expressions** (`expr`): `happy`, `scared`, `suspicious`, `disgust`, `ooh`, on top of `shout`, `grit`, `grin`, `pain`,
  `laugh` and the five moods. The six the owner named: neutral (no mood), `expr="happy"`, `mood="angry"`,
  `expr="scared"`, `mood="sad"`, `expr="suspicious"`. Each one moves the brows (one each side when the face is
  lopsided), the lids, the iris, the nose and the mouth together; none is a mouth swapped under the same eyes.
- **Hair moves**: `wind` (0 to 1) on `Hero` streams the lower half of a mane off toward -x and lifts it, with a ripple
  from the frame; `sway` still moves the ends. The lock on the far side is held by the head and only lifts.
- **The sheet**: `SentrySheet` (`src/scenes/SentrySheet.tsx`) is one drawing per frame from the list `SHOTS`;
  `scripts/sheet.py` lays them out with labels as two pictures, body and faces:
  `npx remotion render src/index.ts SentrySheet out/sheet/fr --sequence --image-format=png` then
  `python scripts/sheet.py out/sheet/fr out/sheet/<name>.png`. A new character's sheet has: the body front and
  three-quarter (and one acting pose), the six expressions, six more, the same six turned, hands, feet, hair in wind.
- A thing the size of a finger gets `inkK` and `boilAmp` on its `shape` (the card's ink and its wobble are as wide as a
  finger, and turn a hand into a jagged lump). A cuff starts above the joint it sits on, so the round end of the limb
  under it does not poke out.
- **On a Blender set**: the skill `histroic-cards-in-3d` (the sheet first, then the card as a cut-out that the set
  lights, rounds and rims, that plays frame for frame, and that touches other cards).
- Not done yet: the other characters, a palm-side hand, a turn past about 45 degrees (profile is still the separate
  `side` cut), the richer look in profile.

## Owner's notes (December 24, 2026): a jacket or a coat is one soft piece of cloth

On the supporting cast of the Spider-Man variants Short, three notes in a row on the same thing: "make the coat one part it
looks weird and the peter sweater or jacket is glitching", then "the coats and jackets look so weird still its like a block or
a sqaure with blakc line is on them and it aint smooth", then "it now look croped and unnatural". What each try got wrong:

1. Two flaps drawn over the trunk in a second tone, each with its own outline: two parts, and the edges flickered ("glitching").
2. One closed slab with an outline and a black line down the middle: a box with a black line on it.
3. The cloth colour painted over the trunk with only a hem inked at the waist: the jacket stopped at the belt, cut off.

What works is the way the lab coat of Connors was already drawn (`connors` in `Hero.tsx`), and `civ()` now draws every jacket
and coat that way:

- **Two fronts of ONE cloth**, the same colour as the sleeves, closed at one button and open below it, each front ending in
  a ROUNDED hem that hangs PAST the belt. Between the fronts the shirt, the belt and the trousers show.
- **A coat** (`long`) hangs to the knees, each front swings with its own knee (`coatKnee`), and its back is drawn behind the
  legs (`under`), so between the legs you see coat, not the room.
- **A waistcoat** (`vest`) ends at the belt in two points.
- **No black line on the cloth.** A fold is one thin stroke in a darker tone of the cloth's own colour; the shaded side is a
  soft-edged patch with no outline; buttons are small and dark, never black.
- Look at a new jacket at arm's length next to a card that shipped before sending it: if it reads as a box, a bib or a
  crop top, it is wrong.

## Owner's notes (December 24, 2026): an arm never folds shut

Two notes on the Spider-Man variants Short. On Peter kneeling: "he looks weird here as if his legs are broken ... it seems like
he doing splits". On Peter's arm round Ben and the supervisor's arm at his chin: "this 90 deg arm twist is bad bro same here on
his right arm like they look so weird".

- A hand is never sent to a spot right at its own chest, chin or head: the arm folds shut, the elbow sticks up beside the head or
  the forearm crosses the body, and it reads as a broken arm. A hand reaches something at least a forearm away from its own
  shoulder (a tablet held at the belt, the other person's chest).
- Elbows hang down and out. In `reach(..., bend)` the arm on the +x side takes `1` and the arm on the -x side takes `-1` for a
  target in front of the body; the other sign crosses the forearm over the chest.
- Two arms never cross each other in front of the body.
- A kneel is drawn three-quarter (`turn` about 34) with both thighs forward and the shins folded back under them
  (`PETER_K` in `src/scenes/SpiderTakes.tsx`); a front-on kneel with the shins out to both sides reads as the splits.
- Look at every held pose alone, big, on a plain sheet (`scripts/take_sheet.py <take> <frame> <frame> 6 <crop> 1.0`) before it is
  filmed: in the set it is too small to see what an elbow is doing.

## Owner's notes (December 25, 2026): how a card moves

After a 3D cast and a test of new simple figures, both turned down: "keep our looks and scenes like the 2d characters we had just
improve their animations", "I want them natural and smooth so twisting no overlapping no snapping and weird moves", and before
it: "it's like they have from their shoulder to their mid hand as one bone ... It looks like their hands are broken when they're
moving", "The hand movements, the mouth because they talk, the expressions, the reactions", "their feet to point at the direction
they're actually walking at, their body to actually move and like be sideways if they're walking sideways", "the micro
interactions, the micro transitions". The look of a card is never changed to make it easier to animate.

Why the cards looked broken, and what replaces it (`src/characters/motion.ts`; the pattern is the `acting` take in
`src/scenes/SpiderTakes.tsx`):

- **Never blend two poses by their joint angles** (`key()` with whole poses, `mixPose`): between them the hand cuts through the
  body and the elbow flips. Key where each HAND is, measured from its own shoulder in the hero's heights (`handKey`), and let it
  `swing` round the shoulder (the outside way, the elbow bending in the middle); then `armAt` turns the place into arm angles.
  Body values that are single numbers (`lean`, `head`, `turn`, `headTurn`) may be keyed as numbers.
- **An arm shortens, it does not throw its elbow out.** `armAt` lets the elbow stand out a fifth of the arm at most and draws the
  rest as foreshortening (`armRK`, `armLK` in the pose). Both ways the elbow could bend are weighed, so it never snaps.
- **A walk is `walk(who, phase, w, turn)`**: the card stays in front view (the costume is only drawn from the front; side view
  loses jackets and suits) TURNED 30 to 42 degrees the way it goes, the feet follow the turn, a foot on the ground goes back as
  far as the card goes forward, and the phase comes from the distance walked (`WALK_END -/+ distance / (STRIDE * height)`), so
  a walk ends and starts on a standing pose. The far arm passes behind the body (`armRFront: false`), the near one in front. `w` fades the last and first step. Speed eases in (`setOff`) and out.
- **A turn is eyes, then head, then body**: the gaze goes first, `headTurn` leads by six to ten frames, then `turn` goes through 0,
  where the card is mirrored (`face`), and the head settles. Never a flip of `facing` on one frame with the body turned.
- **A touch is found on the other card**: solve the other card's pose (`heroJoints(...).armR.tip`), and send the hand there.
- **Faces change on every beat**: a mood or expression for each thing that happens, a blink over every change (`changes`), brows
  with the stress of a line, eyes that look at what the hands do, and a mouth that talks (`talk` 0..1; `say` for a line with no
  recording, the word timings when there is one). Masked heroes act with the lenses, the head and the body.
- **Small moves on top**: a weight shift after a stop, an anticipation the other way before a fast move, a settle after it, a
  breath in the lean. One or two actions a second.
- **Sheets**: `python scripts/act_sheet.py <who> ... [--masked who,who]` draws a character's faces (40) and moves (32, made with
  the motion layer) into `out/sheets/`. A new character gets both; a new move is added to `MOVES` in `src/scenes/ActSheet.tsx`
  and looked at there, alone and big, before it is used in a take. Poses that fold the legs (a kneel, a crouch, a jump)
  are NOT on the sheet yet: the three tried read as the splits or a frog, so each needs its own drawing before it is used.
- **The hero face talks** (`talk` in `faceHero.tsx`, added that day: before it only the older "man" faces had a lip flap).

### A whole Short redone with it (Spider-Man variants, preview v2)

The owner on going from the test to the film (December 25, 2026): "remember engagement. We need to have something new every 2 to 3
seconds in the animations story ... so people can continue the video". The helpers are at the top of `src/scenes/SpiderTakes.tsx`:

- **`poseKey(who, F, keys)` replaces `key<PP>(F, keys)` for every card.** The poses are still written the way they were; between
  two of them each hand swings round its shoulder and the arm is solved to it. A key that gives an arm in angles after one that
  was solved also gives `armRK: [1, 1]` (poseKey does it for you inside a key list; do it yourself on a pose you build by hand).
- **`reach(who-in-the-take, pose, arm, point)`** puts a hand on a point of the take (a jaw, a glass, a sheet of paper); it returns
  the arm's values, so spread it into the pose (`{ ...pose, ...reach(...) }`).
- **Two angles close to each other are a straight arm**, and a straight arm out to the side is half a T-pose (the Vulture's
  "claws", a look at a fist, "arms wide" all came out as a T). When the elbow must be SEEN bent, write where the wrist is from
  its shoulder: `handAt(who, pose, "armR", [0.42, -0.2])`, `hands2(who, pose, R, L)`. Hands low and a little out read as
  "looking at my hands"; hands at shoulder height and out read as fright or a block.
- **Two hands in a lap or on one thing lie side by side**, never two forearms slanted in toward the middle (an X over the body).
  A thing held in both hands is held low, at the belt, both arms hanging to it.
- **A walk in a take is `stroll(who, x, x0, x1)`** with x keyed as a number: the phase comes from the place, so a walk backwards
  (a step back from somebody, `face` given) plants its feet too. `rest(who)` is the pose a walk ends on: key it on both sides
  of a walk and nothing jumps. A card that turns round to go: `stroll(..., front = true)` and `flip(rest(who, 0))` on the frame
  the card is mirrored. A hand that carries something through a walk is put there with `reach` after the walk's pose.
- **`faces(F, [[frame, face], ...])`**: one face per beat with a blink over each change. A masked hero gets NO blink (a lens that
  shuts is drawn as an empty ring) and no `head` tilt over about 12: on a card that faces us `head` tips the head sideways, so
  20 or 30 is a broken neck. Looking down is done with the eyes and the lean.
- **Somebody who is not the one acting still does something**: the one spoken to talks back with his mouth (`say`), nods, turns
  his head, lowers a hand. The check is the sheet of the take (`scripts/take_sheet.py <take> <first> <last> [step] [crop] [scale]
  [part]`): if three cells in a row show the same drawing, something is added there.
- **A change of place has a cause in the picture**: the Scarlet Spider looks up, a web goes up, it takes him off the roof, and the
  camera goes up after him to the lamp the next scene starts on.
- **Places that read** (measured from the shoulder, in heights; `hands2`): hands up in fright or a block `[0.36, 0.06]`; clawed or
  open hands shown beside the face, elbows down `[0.25, 0.03]`; looking at my hands `[0.34, -0.4]`; an open hand offered
  `[0.44, -0.34]`; pointing at somebody close `[0.5, -0.08]` (two who point at each other stop short of the middle). `[0.3,
  -0.16]` and anything like it is an arm straight out to the side: half a T.
- **A glass at the mouth**: the hand stops a hand's width off the face and below it (`lips + [0.2, -0.15]`) and the glass tips
  the rest of the way. A hand AT the lips shuts the arm over the face.
- **Legs**: thighs out and shins in (`legR: [34, -30]`) is a frog, in a crouch and in the air. A bent-over man stands on knees
  a little bent (`[16, -14]`); a jump goes straight up with the legs nearly straight and the fists low.
- **Look at the card in the set before filming it**: `film.py -- <seq> <root> 50 12 "frame,frame,..." 2` renders stills in a
  minute. Two bad poses (the frog legs in the tank, the claws out wide) were only seen there, on the wider framing.

## A thing a card drinks, holds or hangs from (the owner on preview v3, December 26, 2026)

"miguel doesnt drink correctly", "when spider noir comes down u can make him like swinging down".

- **The thing is placed first, the hand goes to it.** A drink: the glass's rim is ON the lips, it tips more and more (50 to 88 degrees),
  what is in it stays level and goes down, the head goes back, the eyes shut, then it comes away empty. The hand holds the glass near
  its foot, from outside, so the glass is seen (`SpiderTakes.tsx`, `labTake`: `foot`, `GRIP`, `palm`).
- **A card's head lies over everything**, so a glass "on his lips" is hidden by his own cheek and reads as held at his ear. Its upper half
  is drawn again in front of the face (`Glass from=`), set back for the camera so both halves meet; the lower half stays behind the
  fingers. The low edge of the rim is in the corner of his mouth, the mouth is round (`expr: "ooh"`), and what is in it never stands
  higher than that edge. Judge it on a big sheet of the drawing, every second frame, never on the shot's small still.
- **A held thing is drawn where the solved hand IS**, never on a path of its own beside it. The hand's own angle (`handR`) is given, so
  the palm is a fixed step from the wrist and the arm is solved once; solving again and again for the palm made the elbow jump.
- **A swing on a web** (`noir`, `SWING`): the hand stays at one point, the body turns about it along the web (a pendulum: legs trail,
  then swing through ahead), he lets go at the bottom, turns upright, lands. The way through the street and its depth is the card's own
  path in the shot list (`swing`), on the same frames, and the camera goes with him.

## Hands on weapons, feet, sleeves behind the body (the owner, December 27, 2026, on the four mountain heroes)

"make the models better ... alos hulk has no feet and thor could be better than this and captain america also make their hand close oin the
weapons".

- **A weapon is in a closed hand.** The fingers are drawn OVER the handle, the thumb over the fingers, the palm behind it (`grip`, `gripFist`,
  `Def.grip`); the handle runs through the fist on both sides. A handle that ends at a fist, or a shield that floats by a wrist, goes back.
- **Bare feet are feet**: a heel, an arch, five toes with nails and a big one inside (`bareFoot`). A leg never ends in a point or a block.
- **More than a flat suit**: the richer four (`cap2`, `thor2`, `super2`, `hulk2`, and `reed2`) have the light on one side of every shape, a dark
  far edge, folds, and one thing seen up close that is only theirs (scale mail and stripes, feathers and studs, a shield on the chest, torn cloth).
- **An arm that goes behind the body takes its costume with it** (`FigureCtx.behind`): a cuff or a gauntlet drawn in front while its arm is
  behind is a floating ring. Every costume loop over the arms skips those.
- Trouser and boot hems are built square to the BONE, never to the page: a hem with sideways offsets turns into a horn on a bent knee.
- **Hands on a thing over his head** (`under` in `MountainTakes.tsx`): hands flat on it on every frame, the knees as deep as its height asks,
  nobody still (a shake, a push, a shift of weight, each on his own clock), and everybody jolts on the frame it gives way.
- Many takes on one sheet: `python scripts/act_strips.py <out.jpg> <take:part:first:last:step> ...`.
- **A letter on a card that faces left is drawn mirrored first** (`x.flip` in a costume's layers, used by `shield`): the card itself is mirrored, so Superman's S
  came out backwards in every shot where he faced left, and nobody saw it until the close-up. Whoever gets a letter or a number on the chest needs it.
- Two men side by side under one thing: their fingertips never meet on the picture, or they are holding hands. A hand's width of rock between them.
- Whatever flies off a thing has a cause the viewer sees. Sparks out of a hammer that stands still are confetti; the hammer hopping in the dirt is a joke.

## A fight between two cards (the owner on Thor vs the Sentry preview v1, December 28, 2026)

"it's good but the fight could be better more blur and when he punches him like Sentry eyes glow or something and when thor gets up it's kinda
choppy and fast u feel like the smoothness of te fight could be better and the fight overall can be better the way they move and punch".
What was wrong, found on a sheet of every third frame, and what fixes it (`BridgeTakes.tsx`, `blender/bridge/bshots.py`):

- **A swinging arm had no blur at all.** Blender blurs a card that MOVES, never an arm that moves INSIDE the card: every punch was a row of crisp
  drawings. A shot with `shutter=` (0.7 in a fight, 0.4 elsewhere) is drawn six times a frame while the shutter is open and averaged
  (`sub` in `SpiderTake`, `card_cut.py`). Whatever the acting reads by whole frame must be read between two frames (`rd` in `BridgeTakes.tsx`).
  `--fast` leaves it out for a rough test.
- **Blur belongs to the blow, not to the camera.** A shake or a zoom ON the frame of the contact smears the one picture that has to be read. The
  push starts one frame before the hit and runs after it; a shake is 0.010 to 0.014.
- **Nobody slides into a blow on still legs.** `stepping()` turns the metres he really travels (`steps` in `bshots.py`) into walking legs.
- **One punch is not a fight.** A quick one first that the other sways away from, two steps back to load, then the big one, eight frames from behind
  him with the NEAR arm. An overhand goes up over his own head (a key with the fist above it), never across his own face.
- **A throw is pulled in, dipped, lifted, let go**: the feet of the one thrown leave the floor BEFORE he is let go, and the thrower's whole body turns.
- **A climb gets its time**: hang, the open hand, the hammer in it, his arms take the weight and he SINKS, then one long curve up and over (thirty
  frames), a soft landing, and only then the next thing. It was crammed into one second. (v2 and v3 bought the room with a silence in the voice, 0.65 s at
  the catch and 1.2 s at the cliff: the owner heard both as the video stopping, "a pause can cause a swipe". The room comes from the picture instead: the catch lands ten frames before its
  word, the flight starts on "two", he climbs under "Thor drops all his lightning", and the bolts come down under "on him, and the guy".)
- **Eyes that light up** are `eyeLamps` (a white almond with a gold rim and its light on the face), not `eyeBurn` (long streaks that look like whiskers
  on a turned head). They catch fire in his own close-up, right after the blow he caught, never already lit. `lamps="sen"` on a shot draws the card a
  second time with them out, and the difference is real light in Blender (`cards.py`): painted white alone goes grey in a dark set.
- **A thin thing that is thrown is wiped out by its own blur** (Superior Iron Man, December 29, 2026: Daredevil's stick was gone one frame after it was let go, twice, and the sheet of the take showed it fine). A stick or a card that turns and
  flies gets a third of the shutter (`Math.floor(F) + 0.35 * (F - Math.floor(F))` as its time), 25 to 30 degrees a frame at most, a path through EMPTY sky (never in front of a sign or a face), and it leaves the picture before the cut.
  A throw is judged on the filmed frames, one by one, never on the sheet.
- **The rim light only sits where a card is solid**, or a blurred limb gets a halo of white specks (`cards.py`, the edge times the alpha to the 8th).
- A glow is not in the card's mask any more (`CineStage` matte): it used to be cut out as a dark box round the head.
- **A fall is seen whole** (the owner on preview v2: "he slowed down before falling and frame later he is on the edge and holding to get up like it looks weird"). His slide eased out before the edge and a cut skipped the
  drop. Now `t1` is one take from the throw to the hang: his path runs at the same speed all the way (`"lin"` keys), the pillar turns him over so he lands on his back FEET first, his feet and then his hips go past the end,
  one hand gets the lip, and he swings under it like a pendulum (`70 * cos * exp`, round the hand, never round the hips) and settles. The cut comes a dozen frames after the catch.
  - While he swings, the card's path waits and the drawing does the moving (`b.hung`): a path that jumps is smeared by the motion blur. A card drawn below its own feet line needs a `box=` that reaches down there.
  - A card that has to turn to face the other way is swapped on the frame it is seen square on (`turn: 0`, both halves alike), in the middle of a flip.
  - A long take that ends where another shot begins carries that shot's lamps too (`lit_as="l1"`), or he goes dark and pops bright on the cut.
  - Things a sliding man breaks up start BEHIND him (after his head has gone by) and fly away from the camera: thrown up at his hips they crossed his face five frames later. While he slides, the card rides 8 cm
    over the floor, or its lower arm sinks into it.
  - Somebody who drops into a wide shot is checked at the edges of the frame, top to landing: Thor came down half cut off in v1 to v3 and I never saw it. Turn the camera (`az`) before widening it.
- Superior Iron Man's cast (December 28, 2026, "Make him look like comics"): `sim`, `daredevil`, `pepper`, `ironclassic` (`IRON_CAST` in `Hero.tsx`). `sim`: `hold` 0..1 pours the
  faceplate shut, `glow` 1 turns his lamps red. `daredevil`: with `item` the stick turns by `hold`; without it `hold` 0..1 clears his lenses to real eyes and 1..2 shuts them dark with a price in each.
  Chrome is white with a cool lavender shade, hard dark bands where a plate turns under, and dark joints; a white suit with only soft
  shade reads as pyjamas. Shoulder plates belong in `over` with a key that ends in the arm's name, or an arm in front of the body covers them. Any list of poses on one picture:
  `python scripts/lineup_sheet.py list.json out.jpg [cols] [px] [sky]`.
- **What the Superior Iron Man cards taught** (December 29, 2026; `src/scenes/IronTakes.tsx` is the pattern): `reach` and `armAt` give back ONLY the arm, so a pose built from them alone loses its lean, its turn and its fingers
  (`onto` in that file spreads them into the pose). `turn` and `headTurn` add up: past about 30 a drawn face smears. A thing in two hands (a phone, one finger on it) is held in FRONT of the belly with both elbows out; held at the
  hip, the other arm has to cross the chest or goes behind it. `python scripts/act_sheet.py <who>` first, then every part of every take on a sheet, big and alone.

## Held things, feet, a child's face, a hand behind the back (the owner on the Superior Iron Man cards, December 28 and 29, 2026)

"the feet ... would be moving or aiming at the direction that the character is looking", "the character needs to keep the phone visible ... but doesn't really look like he's holding it", "the little girl's face, I feel like it's a little big", "is this
normal his hand is behind his back", and on four fingers drawn across a phone's back: "just make the phone fill it that looks bad or make just tips appear". So:

- **A phone is whole and in FRONT of the hand**, and all that shows of the hand is the fingertips round its two edges (`Held` in `IronTakes.tsx`; `side` keeps the four tips on one edge when the hand travels). Never fingers across its back. A thin
  thing (a flower's stem, a handle, a stick, a lever) is wrapped by a closed hand (`Grip`).
- **What he held at the end of one shot he still holds in the next.** Grandpa's phone was gone after a cut. Look at the last cell of a shot beside the first of the next one.
- **Feet point where he looks**: `feet()` in `Hero.tsx` turns the toes with `turn` and `headTurn`, for everybody.
- **A tap on a phone is seen from the side**: the finger goes up first, then the hand comes in beside the phone and only the fingertip goes behind its edge (`near` in `gran`). Behind the phone the whole hand was gone; from above, the finger pointed
  past it. Two shots of one man get two lists of keys, split at the cut: a hand angle that runs across a cut folds the wrist back for a frame.
- **A child has a small face in a normal head** (`mia`): only the eyes a bit rounder.
- **A hand behind the back is a mistake**, never a pose. An arm whose hand would land behind the body is bent out in front of it (`crosses` in `Figure.tsx`, for everybody).
- **`handR` / `handL` is where the fingers point**: 0 hangs, 90 is straight out, 180 straight up. Left out of one key and not of the next, it runs through 0: a goodbye wave with a limp hand.
- **A face that is meant to change has to change from across the room.** The jaw that slides off (`hold` 1 to 3 on the San Francisco people) could not be seen at 1.5; at 3 it hangs over his tie and drips. Judge it at the size of the film, not on the sheet.
- **Anything looked up by frame needs `Math.floor`.** A fight is drawn six times a frame, so F is 38.17 and `blink[38.17]` is nothing: the eyes were gone for one frame in six, which is the flicker people see. Before a take is filmed:
  `node scripts/take_check.mjs IronTakes noon 0 90` names every shape with a broken number.
- **The fight they can follow** (`duel`, 42 frames, one camera): he swings and MISSES because the other leans away without hurry, his kick lands on a forearm, he comes down with the stick in both hands and ONE hand catches it, he pulls with all he
  has while the other looks at his nails, and the stick is torn out of his hands, upwards. Miss, block, catch, tug, loss: five links, each with its own frame to read, and each one says the same thing about who is stronger.
  The camera stays wide enough for the one who leans away AND the one who is thrown back, and pushes in only on the block and the catch.

## Doctor Doom (`doom2`) and what he taught (December 30, 2026)

- A new Doom beside `super2`, `sentry2` and `thor2`: hard steel planes, a barred mouth, green light in black slots, armour in overlapping plates, a belted green tunic, a cape over both shoulders. The old `doom` stays as it was for the old films.
- **A mask acts with the light in its slots**: a slanted upper lid cuts it for every mood (round lights read as surprised), the ridge over the eyes frowns with it.
- **What lies on an arm has a key that ends in `armL` or `armR`.** `worn()` draws only those again when the arm comes in front of the body; without the ending the arm loses its armour there.
- **Plates are as wide as the limb and curved at the lower edge**, or they stick out like boards. Cloth is matt: `depthPass` parts are filtered out of the tunic and the cape. The tunic is painted down UNDER the belt, because the figure's lower trunk takes the colour of the legs.
- Still missing: his profile (`isSide` gives him no costume and no head: draw it before he walks or stands side on), his faces and moves sheets, the clash check. The cloth on a raised shoulder looks a little like a barrel.
- **First pictures with a coloured blow:** `scripts/next_look.py ... --light R G B` lets the light of the blow fall on both men, `--soft` and `--rush` set the blur of the edges and of the place. Weak and tight: a strong green turned Superman yellow.

## Six new cards for one fight (Spider-Man vs Doctor Doom, December 30, 2026)

- **`c.shape` and `c.detail` take their layer when they are CALLED**, not by their place in the list you return: a constant drawn first and put last lies underneath. Draw things in the order they lie.
- **A line near the edge of a head gets wide when the head turns away** (webs, a mask's rim): thinner toward the edge, or leave it out past `headTurn` 25.
- **An arm that comes in front of the body keeps its armour** only if every part on it has a key that ends in `armL` / `armR` (`front` in the figure's context says which arm is in front).
- **The Thing is a wall** (`thing2`): build 1.74, the head small and low between the shoulders (`headScale` 0.76, `headLift` -0.055), hands 1.7. At build 1.36 he was a slim orange man, and a fan sees that first. Plates as wide as the limb: a heavier build needs wider plates too, or a dark stripe shows on both
  sides of the arm. So: a hero known for his size is looked at beside the others before he is filmed.
- **Two men in one beam still have to act.** Our first take held both of them in the same pose for 0.8 seconds. Now: it hits him, he digs his heels in and gets his shoulders against it, one heel slips, it has him; the other one leans in twice before the big push. `python scripts/frozen_check.py out/<film>/cut` compares each card with itself
  six frames later; a row of numbers under 15 percent is somebody who stands frozen.
- **A stretched arm** (Reed) goes on swinging when it is out: a sine that dies away on the forearm, the head and the shoulders answer it.
- **Doom never blinks** (metal lids that shut look like a fault), and no face changes exactly on a cut, on a blow or in the middle of a fall.
- **The walk row of the moves sheet is where a new card breaks**: an arm in front of the body without its plates, a gap in the fire at the hips, a man's stomach lines on a woman's suit. None of the three was visible in the standing poses. Look at that row first, for every new card.
- **The whole cast on two pictures for the phone**: `python scripts/cast_sheet.py out/<film>/cast spidey2="Spider-Man" doom2="Doctor Doom" ...` cuts eight faces and eight moves a person out of the sheets, one row each. Eighteen separate sheets are not looked at on a phone.
- **A hand that moves a thing is tied to the thing's edge** (`onRim` in `DoomTakes.tsx`). Flash's mask went up by itself while his hand waved beside it: each had its own keys. Now the hand's place is worked out from the head's own spot (`heroJoints(...).head(x, y)`) and the same `hold` that moves the mask, with an `on` from 0 to 1 for coming
  to it and letting go. The same for a hat, a hood, a pair of glasses. The fingers lie over the edge from outside, never on the eye.
- **A wrist never jumps.** Two faults of `poseKey`, mended there for every film: a key that names `handR` after one that does not snapped the hand round in one frame, and 196 to -168 (the same way to point) was a full circle. `node scripts/take_check.mjs <Takes> <take> <from> <to> 1` names them: WRIST = more than 40 degrees at the wrist in one frame,
  BENT = a hand folded back past 105. It found seven in this film that I had looked at and passed. Run it on every shot before the cards are drawn. A fast throw of the whole arm is named too; that one is fine.
- **A mark on a head (soot, snow, a plaster) stays inside the outline when the head turns.** It is laid over the card, not cut by it: a soot spot at the left edge of the mask came out as a red horn the moment he looked left. Keep it within 0.05 of the middle, 0.05 big, and look at the frame with the most turn.
- **A gesture is judged with everybody else in the picture.** Flash's thumb, meant as "me", pointed away from him and lay on the face of the man behind. Both fists on the hips say "I'm the hero" without a word, and the real one can do the same pose at the end.
- **Eyes that have gone wide do not blink by themselves any more** (`Hero.tsx`): the idle blink fell exactly on the stare at the television, which was the joke.
- **A head that comes up from the chest takes eight frames on a curve** (`"io"`), the eyes two frames before it. In five frames with `"back"` it was a snap.
- **A finger that points folds back in** (mended in `poseKey`, for every film): a `FIST` does not name `p`, so after a `POINT` the index stayed out for the rest of the take and looked like a red thorn on his hip. Look at both hands of every held pose, big.
- **A mask that is off the face is cloth**: its eyes stay open and do not blink or squint with the man under it (`ftHead`).
- **Arms that come down from a punch take nine frames on `"io"`**, not five on `"back"`: with `"back"` nearly the whole way is done in two frames.

## One man in three suits: the black suit and Cosmic Spider-Man (`black2`, `cosmic2`, December 30, 2026)

- **Same body as `spidey2`, told apart as small as a stamp**: red and blue; black with one white spider that goes round the ribs; a white mask and chest over a body full of stars. The marks on the chest are big and few: the first white spider had thin legs and read as ribs.
- **Black is not black**: a dark blue-violet base (`#22233F`), broad soft lights in violet, one cold rim. On a night street a real black is a hole.
- **A rim of light stops at the eye** (`rimPast`): what is drawn after the lenses lies on top of them, and one cold line ran straight across the right eye of both masks.
- **Shoes take their shade from their own suit** (`bootOf(..., sh)`): the shared warm brown looked like mud on white and on blue-black.
- **Cosmic's sky is on his arms and legs, not on round caps**: white shoulder caps with a dark ring looked like a second pair of eyes.
- **The black suit has limbs of its own** (`wind` 0 to 1.4 on the card; `Limb` in `VersusTakes.tsx` for one that goes somewhere): they start and end in a point and come out from BEHIND him (a blunt start on his shoulder is a pipe stuck on him), hold him up when he is out cold, and grab. A man who is out cold: head rolled on to his shoulder, eyes shut (`shut: 1`), one arm and both feet hanging; only the arm the suit moves is straight.

## Blows that land before anybody reacts, and poses that are made late (Which Spider-Man Could Beat Doctor Doom?, December 30, 2026)

- **The one who is hit starts ON the frame of the contact and is there two frames later** (`[t + 2, pose, "snap"]`). Keyed on the contact frame with "snap", his pose is already mostly there one frame early: the jaw has gone and the fist that is pinned to it
  carries the puncher into him. Measure it: `node out/_peek.mjs <card> <card> <from> <to>` prints fist and jaw in metres on every frame; within 5 cm sideways on the contact frame is a hit.
- **After a blow he stays hit until the next one** (`rec(i)` at the contact + 6, held to the next contact), or he bobs back into the fist.
- **A pose that uses another takes file is a function, never a constant** (`const DUCK = (): PP => stance(...)`). The takes files import each other; a pose built while the file loads stops the whole bundle with "Cannot access 'handAt' before initialization", and every card of the film is black.
- **A man who ducks also steps back** (his card moves 0.3 units while he goes down), or his head is still under the other man's forearm.
- **Something that falls on a head lands on the TOP of it** (`jawOf(card, F, 0, 0.56)` is the top of a hood), the head goes down two frames later, and the thing bounces off to one side, turning.

## Suits that do something (the owner, December 31, 2026)

"make the suits like have more details and look better the suits of venom for example would have more details would be interactive or moving glowing idk doom eyes glow dojt overdo it". So:
- **The black suit is alive while `wind` is over 0.1** (`blackRich(c, x)`): veins that crawl over it (`vein`: a line on a limb or the chest that waves with the frame) and a light that runs down each of them, away from the spider; wet highlights that slide; short licks of it that come out of arms and legs and go back;
  the legs of the spider breathe. At `wind` 0.2 (asleep, beaten) all of it is still. No mouth, no drool: that is another character.
- **A limb the suit grows** ends in a point: its ink is a wider shape under it (`tendril` drawn twice), because an outline cuts a point off square. Too short an arm for a blow: the suit's own fist (`LongFist` in `VersusTakes.tsx`).
- **The red suit** has web shooters (a steel band and a nozzle on each wrist: the web leaves from there, `joint(card, F, "armR", 0.12)`), ribs and two muscles on the thigh in a darker and a lighter tone of the blue.
- **Doom**: his eyes light the steel round them (`glow` over 0.2), the signs in his gauntlets are grey and fill with green over `glow` 0.6: raise it two frames BEFORE he uses the hand. A sewn gold border, a few old scratches.
- Light on a card is a `<Flare>` under 0.4 m and a brighter line, never a new shape; checked on a dark ground at three frames six apart, once as big as a head and once as small as in the film.

## Both fists (the owner, December 31, 2026: "he punches with on arm")

- A man who hits three times uses both hands: right, left, right, and the trunk comes round behind each (`turn` 26 for the right, 62 for the left with `armLFront: true`: `hitL` in `VersusTakes.tsx`). Three blows, three heights: jaw, ribs, chin from below out of a crouch.
- The one who is hit answers each one differently: his head goes, he folds over the fist, he leaves the ground. He is pushed back a step each time, or the two heads touch.
- A left that is aimed high crosses his own chin: aim it at the ribs.
- Something heavy is held with both hands (`two()`: the left hand is put on the web where the right one is), and he looks round at us once.
- Whoever stands near the lens while the other one works does something too: Doom turns his head and looks at us about it, then he blasts him.

## A body that is thrown, falls and lies there (the owner, January 1, 2027: "the animation of characters when they are hit or they fall ... doesn't look good")

- **Keyed poses alone look stiff in the air.** `src/characters/flop.ts`: each arm and leg hangs on a damped spring from the keyed pose and is dragged by how the body speeds up, slows down and turns. `loose` says how much (0 a man who is in charge of himself, 1 a rag doll). Hit: 0 to 1 in two frames; on landing 0.5, then 0.
- **The body goes by its hips.** `way[id]` in the shot list is where the hips are on every frame; `flying()` in `src/scenes/FightTakes.tsx` hangs the card there. Never key a thrown man by his feet: he turned round his soles like a gate.
- **Thrown backwards is seat first** (`BACKFIRST`): lean back, both knees up, arms and legs reach back for where he was. Flat against something: `SPREAD`, all four thrown wide, for 3 to 5 frames, then he slides.
- **Lying** (`FLATOUT`): both legs the same way, one a little more bent, one arm past his head. **Sitting on the floor** (`SEAT`): both legs out in front side by side, knees a little bent. Never one knee up and one leg flat: that is the "split" the owner sent back.
- **Landing**: down at full speed, up again a hand's width five frames later, down, still. Arms and legs arrive after the trunk.
- **Stuck in something** (the tank): knees by his ears, arms and legs out of the hole, the thing he broke round him.
- **A web or a beam leaves along the forearm.** Aim the arm with `palm()` / `joint()` at the place it goes to, and take its start from a mark on that forearm (`MARKS`), on every frame.
- A kick or a sole on a surface is solved (`sole()`), for every frame it touches.
- **A flip turns at one speed** (`"lin"`), over ten frames or more, and the tuck comes on over six. Eased (`"io"`) with a tuck in three frames, half the turn fell into one frame, and with the limb blur his head was drawn as a fan of six heads (v4, frame 6).
