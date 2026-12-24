---
name: histroic-cards-in-3d
description: How a Histroic Short puts its flat 2D hero cards inside a Blender set so the set lights them ("2D cards in 3D", the look from December 24, 2026 on). Covers the character sheet every character gets first, the richer card, drawing a take in two passes, cutting it out, standing it in the set, light that rounds the flat card, a rim that follows the real back light, a card that moves frame for frame, several cards, cards that touch, and the checks before anything is shown. Use it whenever a character is added or a scene with cards is built in Blender.
---

# Histroic cards in a 3D set

The owner, December 24, 2026: "2D cards in 3D", then on the richer Sentry "Yes, set still", then: "follow the sheet and
things we did with sentry and save all that in a guide or skill to use on next shorts". This is that guide. The people
are the 2D hero cards (`histroic-hero-cards`); the world is built and lit in Blender (`blender-production.md`,
`premium-bible.md`); the card stands IN the set as a cut-out, so one render holds everything and the set's light,
shadows, haze and depth of field fall on it.

Run everything from `histroic-shorts/`. Blender is `/c/Program Files/Blender Foundation/Blender 5.3/blender.exe`.

## The order, for every character and every scene

1. **A sheet first.** Before any scene: front, three-quarter, an action pose, six expressions (neutral, happy, angry,
   scared, sad, suspicious) and more, the same turned, hair in three winds, hands, feet. The owner sees it and says yes.
   `src/scenes/SentrySheet.tsx` is the pattern (a `SHOTS` list, one drawing a frame), `scripts/sheet.py` lays it out:
   `npx remotion render src/index.ts SentrySheet out/sheet/fr --sequence --image-format=png --concurrency=4`, then
   `python scripts/sheet.py out/sheet/fr out/sheet/<name>.png`.
   Another character on the same sheet: add `--props="{\"who\":\"<id>\"}"` to the render and his name as the third
   argument of `sheet.py` (the Scarlet Spider, Spider-Man Noir and Spider-Man 2099 were made this way; the first body
   drawing is then our classic Spider-Man, so he is told apart at a glance).
   A masked hero has no mouth: his sheet shows the same feelings with the lenses, the head and the body (`spLens` in
   `Hero.tsx` shapes a lens for every expression and never lets it cross the nose; Noir's round goggles act with lids,
   `noirHead`). A character who
   is not a person (a car, a dinosaur) gets his own drawing code and the same sheet: turned views, what stands in for
   expressions (lenses, lamps, jaw, posture), what stands in for hands and feet.
2. **The richer card.** `look.rich: true` in the character's `DEFS` entry, a `pose.turn` for three-quarter (only toward
   +x; mirror with `facing={-1}`), `toeR`/`toeL`, `wind`, the full expression list. All of it is in the last section of
   `histroic-hero-cards/SKILL.md`. No round lights on a man's chest.
3. **A look still on the real set**, and a yes, before scenes.
4. **Scenes**: every shot is one or more takes (below), stood in the set, filmed by Blender's camera.

## A take: the cards of one shot, drawn flat

`src/scenes/CardTake.tsx` (composition `CardTake`) draws a take square on with a camera that never moves, on the numbers
in `src/data/cardtake.layout.json` (how many card units the picture spans, where the floor is, metres a card unit).
A take is rendered twice, as image sequences, at twice the size:

```
for p in color matte; do npx remotion render src/index.ts CardTake out/cardset/<take>/$p --sequence --image-format=png --scale=2 --concurrency=4 --props="{\"pass\":\"$p\",\"take\":\"<take>\"}"; done
python scripts/card_cut.py out/cardset/<take>
```

`pass` "color" is the cards alone on black with no vignette, grain or bloom; "matte" is their mask in white (the card's
own alpha is not a full mask). `card_cut.py` writes, every frame cropped to the same box: `card-####.png` (the drawing
with the mask as alpha), `norm-####.png` (the figure blown up like a balloon, as a normal map) and `meta.json` (the box,
where the floor and the take's own x = 0 are in it, pixels a metre).

- Cards draw with `shadow={false}` and `glow={0}` unless the glow is the character's own light (eyes, a visor).
- Acting is keyed in the take exactly as in any card scene (`frame`, `pose`, `expr`, `gaze`, `wind`), from cues, never
  from hard frame numbers.
- **Cards that touch are ONE take.** A grab, a punch that lands, a hand on a shoulder: both cards are drawn together
  and the contact is solved on the cards (`heroJoints` gives the spot on the other body, `armTo` in `CardTake.tsx` turns
  a hand target into arm angles). They come out as one cut-out on one plane, so nothing can slide apart in depth.
  A hand cannot reach its own shoulder: aim a grab at something an arm's length away (a forearm, not a wrist held at the
  chest).
- **Cards that do not touch are a take each**, a plane each, each at its own depth, so the camera gets real parallax
  between them and the set can stand between them.

## The card in the set

`blender/cards/cards.py`:

```python
o = cards.card(take_folder, at, toward, frame0=1, offset=0)   # the take's x = 0 on the floor at `at`, facing `toward`
cards.rim_from(o)                                             # the rim, from the light that is really behind him
```

- **Size and place** come from `meta.json`: a card is as tall in metres as it was drawn, its feet on `at`. It turns
  about the vertical only. If the camera travels round it, key `rotation_euler.z` so it keeps facing the camera, and call
  `rim_from` again on those frames.
- **The set's light on a drawing.** The material is the drawn colours times the light the set throws on the plane (a
  white Diffuse through Shader to RGB: lamp colours and shadows are in it), pressed into a range a drawing can take
  (`light / (light + KNEE) * GAIN`), plus a cool floor (`own`) so a night set cannot swallow the card.
- **Roundness.** The same light is read a second time through the balloon normal map, and the ratio of the two (round
  over flat, held between `ROUND_LO` and `ROUND_HI`) goes on top: the side toward a lamp brightens and takes its colour,
  the side away falls off. It has to be a ratio applied AFTER the pressing; fed in before it, a hot lamp flattens it to
  nothing. Knobs: `ROUND` in `card_cut.py` (how far the balloon stands out), `round_k`, `ROUND_LO`, `ROUND_HI`.
- **The rim.** `rim_from(o, light=None)` takes the strongest light behind or beside the card (`back_light`), projects
  where it is into the card's plane and lights only the edges that face it, in that light's colour. The rim is thinner
  than the ink outline (`width` 5 mm) and well under white (`k` 0.55): wider or brighter it reads as a sticker's border.
  A moving light or a turning card: call it again per frame and key the two node values.
- **A card that moves.** A take of many frames is an image sequence on the plane: scene frame `frame0` shows the take's
  frame 1 + `offset`. Render the take at the film's frame rate so one take frame is one film frame.
- Alpha is dithered and shadows are on: the card casts its own shadow, the set's things can stand in front of it, depth
  of field and haze fall on it.

The test scene is `blender/cards/card_test.py` on the dressed Doom terrace:
`DOOM_DRESS=1 blender -b --factory-startup -P blender/cards/card_test.py -- <pair | move> <out folder> [scale 50] [samples 16] [frames]`.
"pair" is two cards that touch (one take) with a third card further back; "move" is a card that plays for 48 frames.
`CARD_ROUND=0` in front of it renders the same picture with the roundness off, to compare.

## Checks before anything is shown

- Look at the cut-out on a mid grey and at its normal map: no hole in the mask, no part cut by the box.
- Look at the render: feet on the floor (no gap, not sunk), the card the right size beside a door or a step, the rim on
  the side of the back light and thinner than the ink, no white border, nothing of the set standing inside the card.
- A moving take: a sheet of every eighth frame, and say what happens in each second.
- Contact reads from one paused frame: the hand is ON the other body, and the one who is held reacts.
- The rules of `CLAUDE.md` still hold: captions off faces, nothing pops in, something new every second or two.

## What is not built

- A card seen from behind or in profile inside Blender uses the card's own side and back drawings; none has been stood
  in a set yet.
- Light does not wrap from one card onto another, and a card's shadow is the flat shape's shadow.
- A camera that travels far round a card shows it is flat: keep the camera's swing about a card under about 30 degrees,
  or cut the take into two drawn from two turns.
