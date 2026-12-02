# Components

Everything reusable lives in `src/comic3d/` (look and overlays) and `src/characters/` (rigged cards).
Story-specific code lives in `src/scenes/`. Props listed here are the ones you will actually set.

## Contents
- Stage and post
- 3D building blocks
- Set
- Characters
- Overlays (2D layer on top)
- Timing helpers
- Adding a new character
- Adding a new set

## Stage and post

| Component | Purpose | Props |
|---|---|---|
| `ComicStage` | One shot: canvas, key light, camera, fog, halftone + grain | `palette`, `camera {position, lookAt, fov, roll}`, `shake [x,y]`, `punch`, `keyLight`, `ambient`, `flash`, `flashColor`, `impact` (2-frame negative), `halftone {dotSize, angle, strength, misregistration, vignette}`, `grain`, `fog [near, far]`, `whipBlur` |
| `ComicPost` | The post pass (inside `ComicStage`) | `dotSize`, `angle`, `strength`, `dotColor`, `grain`, `grainSeed`, `misregistration`, `vignette` |
| `palette.ts` | `ComicPalette` type, `RED_ACCENT`, `INK`, `mixHex`, `sentryDoomPalette` | Make one palette per story. |

Compute the camera from the raw frame so it stays smooth. Characters and effects take `onTwos(frame)`.

## 3D building blocks

| Component | Purpose | Props |
|---|---|---|
| `ToonMesh` | Cel-shaded primitive or geometry with ink outline | `shape` (box, cylinder, cone, sphere) + `args`, or `geometry`; `color`, `outlineWidth`, `boil`, `position`, `rotation`, `scale` |
| `InkTube` | Tapered 3D tube with outline (tendrils, ropes) | `pts` (3D points), `radius` (number or function of 0..1), `color`, `outlineColor`, `outlineWidth`, `radial` |
| `Bolt3D` | Lightning that travels through the world | `from`, `to`, `seed`, `color`, `radius`, `segments`, `jag` |
| `InkShape` | Flat filled shape with boiling outline, for cards | `pts`, `fill`, `ink`, `inkColor`, `boil`, `shade` (1 clean, lower = dots), `z` |
| `Ribbon` | Flat stroke (detail lines, brows) | `pts`, `width` (number or function), `color`, `closed`, `z` |
| `BlobShadow` | Shadow under a card | `radius`, `color`, `shade` |
| `Lightning` | Flat comic bolt in a card plane | `from`, `to`, `seed`, `color`, `coreColor`, `width`, `branches` |
| `shapes.ts` | `ellipse`, `smooth` (rounds a rough polygon), `rect`, `mirror`, `starburst`, `bolt` | |

## Set

| Component | Purpose | Props |
|---|---|---|
| `CastleSet` | Terrace, parapet, towers, keep, braziers, moon, clouds, mountains | `palette`, `boil`, `outline`, `bannerColor`, `frame` |
| `Brazier` | Stone brazier with a flame | `position`, `palette`, `flame`, `frame` |
| `Embers` | Sparks drifting at different depths | `frame`, `fps`, `count`, `color`, `area`, `center`, `size` |
| `CitySet` | Sunset rooftop with a skyline at many depths; optional far castle with a green storm | `palette`, `boil`, `outline`, `frame`, `doomHorizon` (0..1) |
| `CastChairs` | Studio stage with a row of director's chairs, one marked as the empty one | `palette`, `count`, `mystery`, `spot` |
| `CinemaSet` (`scenes/spideyProps.tsx`) | Cinema screen with rolling credits, curtains, seats | `frame`, `boil` |
| `TrackerPhone` (`scenes/spideyProps.tsx`) | A real 3D phone with a tracker app | `mode` (locked, credits, map, space), `dot`, `fly`, `position`, `rotation`, `scale` |

Palettes: `sentryDoomPalette` (night), `spideyPalette` (bright sunset), `comicCastlePalette` (the
castle in a bright blue evening, for "in the comics" scenes).

## Characters

All cards take `frame` (pass `onTwos(frame)`), `fps`, `position`, `scale`, arm angles in degrees
(`armL/R` at the shoulder, `foreL/R` at the elbow; 0 hangs down, positive raises outward), `head`,
`lean`, `wind` (cape or cloak follow-through), `squash [x, y]`, `ink`, `shadow`.

| Card | Extra props |
|---|---|
| `Sentry` | `expression` (neutral, angry, shocked, smug, sad, scheming, laughing), `mouth` (Rhubarb shape A-H or X), `float`, `glow` (eye power), `corrupt` (0..1 colours drain to shadow, eyes go red) |
| `Doom` | `eyeGlow` (drive from voice loudness when he speaks), `magic` (0..1 burst at the right hand), `silhouette` (dark back view), `inkColor` (rim colour for the silhouette) |
| `SpiderMan` | Lean flat animated-series look. `eyes` (neutral, wide, squint, sad, angry, happy), `eyePop`, `turn` (180 hangs him upside down), `legL/R`, `kneeL/R`, `symbiote` (0..1 the black suit takes over) |
| `Avenger` | `who` (thor, cap, panther) in the same lean style as Spider-Man. `puzzled` (0..1), arm angles, `head`, `lean` |
| `HeroSilhouette` | A generic single-colour hero for crowds. `color`, `variant` (cape, wings, horns, plain) |
| `VoidShadow` | Real 3D. `rise`, `lash`, `tendrils`, `eyeColor`, `rim`, `depth` |

`rig.tsx` has `Joint` (a pivot), `idle(name, frame, fps)` (breathing, blinks, tilts, pulse) and
`mouthAt(cues, frame, fps, offset)` for Rhubarb cues.

## Overlays (2D layer on top)

| Component | Purpose | Props |
|---|---|---|
| `Caption` | Big lettered caption, pops in | `lines` (wrap a word in `*stars*` to highlight), `start`, `end`, `y`, `size`, `rotate`, `highlight` |
| `WordCaptions` | Captions that follow the spoken words | `words` (from the timeline), `end`, `emphasis`, `maxWords`, `y` |
| `CaptionBox` | Yellow comic narration box; used for section stamps ("CLUE 1") and labels | `text`, `x`, `y`, `start`, `end`, `size`, `rotate`, `fill`, `color` |
| `ActionWord` | BOOM, KRAK, stamps | `text`, `x`, `y`, `start`, `duration`, `size`, `rotate`, `color`, `stroke`, `shadow` |
| `SpeechBubble` | Quote bubble with tail | `lines`, `x`, `y`, `tailTo`, `start`, `end`, `size`, `variant` (speech or shout) |
| `SpeedLines` | Radial lines to a focus | `cx`, `cy`, `count`, `color`, `inner`, `seed`, `opacity`, `thickness` |
| `SplitPanel` | Diagonal face-off split | `top`, `bottom`, `start`, `leftY`, `rightY`, `border`, `topShift`, `bottomShift`, `frame` (outer white frame on or off) |
| `PanelSlide` | Panel slides in over the old shot | `start`, `from`, `border` |
| `ShockLines`, `AngerVein`, `SweatDrop` | Comic symbols | `x`, `y`, `start`, `size`, `color` |

Story-specific effects in `src/scenes/fx.tsx`: `Burst` (3D-space explosion), `VoidCreep` (tendrils
from the screen edges and a swipe), `VoidIris` (black disc covers the frame, then opens).

## Timing helpers (`timing.ts`)

`onTwos`, `boilStep`, `grainStep`, `spr` (spring from a start frame), `gesture` (anticipation, spring,
hold, settle), `squashPop`, `shake` and `addShake`, `punchIn`, `lerp`, `clamp01`, `smooth01`, `srand`.

## Adding a new character

1. Copy `Sentry.tsx` or `Doom.tsx`. Keep feet at the origin and the height around 2.3-2.5 units.
2. Draw each part as a rough polygon passed through `smooth()`; give it a silhouette that differs from
   the others (height, headwear, cape or cloak, bulk).
3. Put arms, forearms and head on `Joint`s at the shoulder, elbow and neck.
4. Keep colours in one object at the top. Add drawn shadow shapes with `shade={0.45}` so they get dots.
5. Add detail lines with `Ribbon` (muscle lines, folds, brows); they cost little and add a lot.
6. Layer parts 0.004 apart in z. If the camera will see the card from behind, add a silhouette mode.

## Adding a new set

Build it from `ToonMesh` primitives and flat cards. Give the floor a grid. Put vertical set dressing
within about 2.5 units of the centre line or far in the distance (the frame is narrow), and keep the
places cameras sit free of geometry. Add a per-story palette.
