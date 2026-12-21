# Character cards

Every character is a flat 2D drawing on joints, defined in `src/characters/Hero.tsx` in the table `DEFS`. The shared
face system is in `src/characters/faceHero.tsx`. Existing definitions in that file are the reference for every
technique below; read the one closest to what you need before writing a new one.

Design your own characters. A distinct silhouette (build, height, hair, headwear) matters more than detail.

## Adding a character

1. Add the id to the `HeroWho` union.
2. Add a face constant.
3. Add an entry to `DEFS` (or a small table spread into it).
4. `npx tsc --noEmit`, then render a lineup still next to two existing characters and look at it before using the
   character in a scene.

```ts
const KITE_FACE: HeroFace = { skin: "#C98C62", iris: "#E8A21E", brow: "#17131F", hair: "spike",
  hairColor: "#1C1A2C", hairLite: "#4E6CB0", hairDark: "#0A0912", jaw: 0.45, curl: false };

kite: {
  h: 0.96,                                    // height against the average
  arms: [13, 13],                             // resting arm raise
  stance: { legR: [9, 0], legL: [-9, 0] },
  look: { kind: "civ", torso: TEAL, arm: TEAL, fore: ORANGE, hand: ORANGE, leg: NAVY, shin: ORANGE, foot: ORANGE,
          skin: KITE_FACE.skin, hair: KITE_FACE.skin, hairStyle: "bald", build: 0.95, ...HEAD_FIT },
  under: (c, x) => [...],                     // behind the body: scarf tails, capes, long hair
  over: (c) => [...],                         // on the body: shading, panels, emblem, belt, boots
  top: (c, x) => [...drawHeroFront(c, heroFace(KITE_FACE, { ...x, glow: 0 }, glowColor, "#FFFFFF")), ...extras],
},
```

Three original characters are defined as worked examples: `kite` (a rooftop glider in a teal flight suit with an
orange scarf and goggles pushed up), `vell` (a scientist in a mustard lab coat with round glasses) and `gus` (a big
bearded engineer in denim overalls and a cap). They were written but never rendered, so check them in the `NewCast`
lineup still before relying on them.

## Face options (`HeroFace`)

| Field | Effect |
|---|---|
| `skin`, `iris`, `brow` | colours |
| `hair` | `super` (short, neat), `mane` (long, sways), `spike`, `slick`, `none` |
| `hairColor`, `hairLite`, `hairDark` | hair, its sheen, its shadow |
| `jaw` | 0 narrow to 1 square |
| `age` | 0 to 1 lines on the face |
| `beard` | a short beard in that colour |
| `shades` | dark glasses in that colour |
| `cleft`, `curl`, `pointEars`, `locks` | chin cleft, forehead curl, pointed ears, side-lock length |

## Drawing on the card (`c`)

- `c.S.sp(x, t)`: a point on the torso, `x` across (about ±0.2), `t` 0 at the hip to 1 at the shoulders.
- `fp(c, u, t)`: the same with `u` as a fraction of the torso width at that height (-1 to 1). Best for emblems.
- `c.S.armR.sh / el / ha / tip`, `c.S.legL.hip / knee / ankle`, `c.S.neck`: joints, for things fixed to limbs.
- `c.H(pts)`: head space. The face is about x ±0.17, y 0 to 0.5; the eyes are near (±0.086, 0.262).
- `c.shape(pts, fill, key, { smoothing })`: a filled shape with the ink outline.
- `c.detail(pts, fill, key, line, smoothing)`: a shape on the body (`line` 0 = no outline).
- `c.stroke(pts, width, key, color)`: a line. Close a ring by repeating the first point.
- Every `key` must be unique inside one character.

Helpers: `torsoShade`, `physique`, `limbLight`, `belt`, `boots`, `cuffs`, `capeFlow`, `brush`, `seg`, `ellipse`,
`star`, `mixHex`, `shadeOf`.

## Making a card read as more detailed

- A shade strip on one side and a light strip on the other (`torsoShade`), light streaks down the limbs (`limbLight`).
- Panels, seams and piping in a second and third colour; an emblem with its own shadow half.
- Small real objects: a pocket with pens, a badge, a pouch, buttons, a rag, knee pads, turn-ups.
- Headwear and eyewear drawn in head space after the face so they sit on top.
- Parts that move: scarf tails and capes driven by `x.wind` and `x.f`, hair that sways with `x.L.sway`.
- A profile (`side: {...}`) is only needed if the character is seen side-on (`pose.view: 1`).

## Rules

- Real faces and costumes; no block or silhouette characters.
- Arms must not draw over the body by mistake; force the order with `armRFront` / `armLFront` in the pose.
- Idle life is always on when `frame` is passed: breathing, blinks, sway.
- A masked hero has no mouth: the mask covers it (the owner, December 2026: "don't give Spider-Man a mouth, he has a
  mask on"). Spider-Man acts with the lenses (narrow, wide, tilted), the head and the whole body, never a mouth.
- Hands have fingers that curl, fan, point and grip (`fingR` / `fingL` on the pose, also on each extra arm). A hand
  that holds something closes round it; a hand that talks opens.
- Unmasked faces talk: pass `talk` (0..1) from the voice track; `expr` gives shout, grit, grin, pain and laugh mouths.

## Clothes (the owner, December 20, 2026: "he's wearing a dress, and this is a man ... he looks so weird")

- A man's tunic is straight, belted low with the cloth bloused over the belt, loose short sleeves, and it ends at the knee;
  no puffed skirt. The legs, the sandals with their straps and the hem are all seen. Women and old women: to the ankle.
- Each one has one thing only they have (a purple cloak and a long white beard, a veil, a cushion on the head, two woven
  stripes), a different head shape, height and build (`TOWN` and `HEADS` in `blender/pompeii/cast_pompeii.py`).
- A face is big enough to read at waist-up size on a phone: head about 1/6.5 of the body for our 3D people, eyes first.
- A long robe hides the legs, and a lifted body in one is a white tube: whoever gets carried wears something short.

## A known character looks like his reference (the owner, December 21, 2026, on Nathan Drake: "make nathan hair and look more accurate also the ring around him and make the chain like around his whole neck its disconnected now make him more like nathan", with a picture of him)

- Dress him from the picture the owner sends, piece by piece: Nathan is a teal henley open at the neck with the sleeves
  pushed up, tan trousers, a dark belt, a leather shoulder holster (a strap round each shoulder, crossed on the back,
  the pistol under the left arm), a watch on the left wrist (`blender/drake/cast_drake.py`).
- Hair is shaped, never a smooth cap: a close cap with a ragged nape and flat clumps laid on it that end in points
  (`nate_hair`). Round tubes read as rolls or thorns; the front stands UP off the brow, lifted more upward than along
  the scalp, so its points break the outline. Look at it from the front, the side and the back before sending.
- Anything worn round the neck or the body (a chain, a strap) is a 3D band laid on the body by casting onto it
  (`surface_loop`, `ribbon`), all the way round, never a flat decal that stops at the shoulders. A ring on it is a
  real ring.
