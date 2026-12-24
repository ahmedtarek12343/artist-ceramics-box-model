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
