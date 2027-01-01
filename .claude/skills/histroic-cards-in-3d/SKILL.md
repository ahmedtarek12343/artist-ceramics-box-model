---
name: histroic-cards-in-3d
description: How a Histroic Short puts its flat 2D hero cards inside a Blender set so the set lights them ("2D cards in 3D", the look from December 24, 2026 on). Covers the character sheet every character gets first, the richer card, drawing a take in two passes, cutting it out, standing it in the set, light that rounds the flat card, a rim that follows the real back light, a card that moves frame for frame, several cards, cards that touch, and the checks before anything is shown. Use it whenever a character is added or a scene with cards is built in Blender.
---

# Histroic cards in a 3D set

> December 25, 2026: for half a day the owner went to 3D people ("lets keep the 3d ones like dr Doom"), then withdrew it: "the 3D
> models would be a bad choice because they're hard to animate", "keep our looks and scenes like the 2d characters we had just
> improve their animations". So this guide is in force: cards in Blender sets, with Blender's motion blur. What changed is how a
> card MOVES: every take is animated through `src/characters/motion.ts` ("How a card moves" in the hero-cards skill).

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

## A set built for cards (the Spider-Man variants Short, December 24, 2026)

`blender/spider/sets.py` holds three sets (a wet thirties street at night, a gene lab, a rooftop at golden hour) built
from a few helpers: `Groups` gathers geometry by material, `at(x, y, deg)` places a wall, `facade`, `escape`,
`street_lamp`, `car`, `skyline`, `brick` (bricks with mortar) and `windows` (a far building's lit windows with no
geometry). `blender/spider/look.py -- <set> <out.png> <take folder>` renders a look still with a card on it; add `wide`
as the last argument to check the build from further back. A set function returns its look camera, where the card
stands, and the card's `own` floor and `rim` settings. A one-frame take of any character standing ready is
`CardTake` with `take: "stand", who: <id>` (rendered to `out/cardset/stand-<id>`).

What building them taught:

- **The hero fills the frame.** With a 26 mm lens on the upright frame, 3.6 m from the card puts him at a little over
  half the picture's height. At 5 m he is a small figure in a set.
- **A dark card on a night set** (Noir, Miguel) is cut out by what is behind him and by his rim, never by more light on
  him: stand him in front of lit windows or a lit tank, give the rim to the lamp that is seen behind him
  (`rim=dict(light="lamp-key", k=0.75, width=0.007)`) and lift `own` a little. A bright card keeps the thin rim.
- **Each hero's own colours stay off his set**, and one coloured lamp must not wash the room: a 1400 W lime lamp turned
  cream walls olive; 300 W with neutral ceiling lights left lime as an accent. Glows above about 3 burn white and lose
  their colour.
- **Far towers cast no shadows** (`visible_shadow = False` in `skyline`): one of them a street away shaded the whole
  roof from the low sun and the set went flat.
- **Haze is a low box.** A haze box that reaches up into the sky veils the sky in one flat colour; keep it over the
  town and the street.
- **The sun and a card.** A sun that grazes the card's plane throws a sliver of a shadow. Put it behind and to one side
  (about 45 degrees to the card), out of the picture, with a soft key from the camera's side: a warm edge on him and a
  long shadow toward the camera.
- **A low camera hides a wall sign behind an awning.** A word that must be read hangs on a board out over the pavement.
- Nothing stands between the camera and the hero in a look still; a foreground piece is placed per shot, at the edge of
  that shot's frame.

## A whole film of cards (the Spider-Man variants Short, December 24, 2026)

The pattern is `blender/spider/film.py`, `scripts/spider_takes.py` and `src/scenes/SpiderTakes.tsx`.

- **One take sheet for the film, the take's frame is the FILM frame.** `SpiderTake` draws every scene on one tall, wide sheet
  (`src/data/spidertake.layout.json`: 8.8 by 10 card units, the floor at y = 0), so a cue is a cue in the take and in Blender,
  and nothing is re-timed by hand. Each scene is a function of the film frame that returns its PARTS (`{ id, el }`); a part
  is drawn alone (`part`) and becomes its own card. Cards that touch are parts of the same take, posed against each other's
  joints (`heroJoints`, `reach`).
- **A table of takes** (`scripts/spider_takes.py`): take, part, first and last film frame. A card's range covers every frame
  it can be IN VIEW, not only the frames it acts: before its first frame an image sequence draws magenta.
- **One set and ONE camera per sequence** (`doom/cam.py`: it lands, holds with a slow push, travels eased). A row of the
  camera list is: lands, leaves, what it looks at, from how far, round to the side, up, lens, push. Frame by the caption
  band: a face in the upper third, the floor under y 0.70 to 0.78 of the picture.
- **The camera never leaves the picture empty.** Between two subjects it rides the one that moves (a man dropping off a
  lamp is slow at first: the camera starts late) and the next one is already on his way in before the last one is out.
- **A change of costume on the same spot** is two cards a centimetre apart, faded over each other on a value node between
  the card's alpha and its shader (`gate`). **A change of place** is a dissolve in the comp, eight frames, on a shape both
  pictures share at the same size (a lamp's globe on the roof and in the street: `d = r * k`; a head and a head).
- **A card that crumbles** (`erode`): the alpha is cut by the card's own x against a clock, with noise, and the take draws
  the dust on the same clock (`Ash` in `SpiderTakes.tsx`). The film's last frame and its first are the same reading of that
  clock, so the Short loops in the middle of it.
- **A card that walks in depth** is its plane moved (`move`), keyed on every frame; the take only walks on the spot.
- **Motion blur opens ON the frame** (`motion_blur_position = "START"`). Centred, half the samples of a frame read the
  drawing before it: a fast card doubles and a take's first frame is half see-through.
- **Nothing of the set stands where a card stands.** A card in a tank needs the tank empty in its middle (no rod, no hoops),
  and a card is put behind or in front of a lamp's globe, never through it.
- **A card that comes in from beyond the sheet's edge** appears at the plane's edge: keep that edge out of the camera's
  picture (4.4 units each side of the take's own x = 0).
- Speed, measured: a card frame at half size is about 0.4 s a pass in Remotion; a film frame at half size and 16 samples is
  2.5 s on the street and more in the lab.

## A film cut into short shots (Spider-Man variants preview v3, December 25, 2026)

The takes stay whole (`SpiderTakes.tsx`); the film is a list of windows onto them. Four files, in this order:

1. `blender/spider/shotlist.py`: plain Python, every shot as data (place, frames from cues, cards, what it looks at, `fh`, lens,
   angle, tilt, snap, shake, what flies). `python blender/spider/shotlist.py` prints it and stops on a gap or a shot under 7 frames.
2. `python scripts/spider_cut_takes.py [--still] [shots]`: works out which piece of each take each shot's camera sees and draws only
   that, as big as the shot needs, so a face that fills the picture is as sharp as a wide. One Remotion bundle for all of it.
3. `blender -b --factory-startup -P blender/spider/cut.py -- <set> <root> 40 12 --still [--only h1,h2]`: three stills a shot, a
   second each. Look at all of them on a sheet, WITH the grade on, and fix; then the same without `--still` films it. It goes on
   where it was stopped (a shot whose last frame exists is skipped).
4. `python scripts/spider_cut_comp.py <root> out.mp4`: grade, captions, sound.

What the stills taught:
- Bright flat things behind a head win over the head: a wall of lit windows wants one window in ten lit; a shop window wants
  dark things on shelves against the lamp (`sets.interior`), not one white, and not bricks of light.
- A glass tube lit from inside turns to milk at a window's own thickness: `alpha` 0.045 there, 0.08 dark blue for window panes.
- A lamp that should be lime or red goes white when it is strong: take the strength down (under 1.5) and the colour deeper.
- A face needs a cool light too when night falls, or it is a black shape.
- Two cards that point at each other are moved apart by 15 cm each, so the hands never cross.
- Drawn props that are read (a test result) carry a picture that says it: two masks, a cross, a tick.
- Do not draw cards and film at once while other Blender jobs run: 4 GB of video memory ran out ("Shadow buffer full" in the log,
  then a crash). Frames made after that message are filmed again.

What the filmed frames taught (the stills did not show it):
- In a close-up the chin ends at 0.70 of the height or higher: the captions sit at 0.745 and must not touch a mouth. Check it on a
  sheet of every shot's lower half, with the captions on, a third in and two frames before the cut.
- A camera that goes with somebody who walks is keyed on where his head IS (measured on the drawn card), along the card as it is
  turned to the camera (`quit_` in the shot list). Two guessed ends let his face slide out of the picture in between.
- A hit that touches for one frame is not seen: `hold=(frame, 3)` on the shot's cards keeps the contact four frames, and the next
  shot of the same take runs that much later (`off(card, -3)`), so the one who is hit is seen flying off.
- A change of suit: the new one comes in solid over the old one, which goes only after. Both half gone shows the wall through him.
- One background script does the whole chain. A script that waits for a line in another one's log sat still for hours: the line it
  waited for was not the last one.

## Checks before anything is shown

- Look at the cut-out on a mid grey and at its normal map: no hole in the mask, no part cut by the box.
- Look at the render: feet on the floor (no gap, not sunk), the card the right size beside a door or a step, the rim on
  the side of the back light and thinner than the ink, no white border, nothing of the set standing inside the card.
- A moving take: a sheet of every eighth frame, and say what happens in each second.
- Contact reads from one paused frame: the hand is ON the other body, and the one who is held reacts.
- The rules of `CLAUDE.md` still hold: captions off faces, nothing pops in, something new every second or two.

- **Nothing of the set goes through a card** (the owner, December 26, 2026, on a still of Noir coming down THROUGH the shop's awning: "he
  isphasing through it be careful"). A card is a flat sheet, so an awning, a hanging board, a crate or a lamp arm that crosses its plane cuts
  the man in two. Two parts to it: choose the plane first (in front of everything that sticks out of a wall, for as high as anybody in the
  shot goes: a man on a web goes up past the awning), then run the check on every frame of every changed shot, BEFORE a picture is sent:
  `blender.exe -b --factory-startup -P blender/spider/cut.py -- street out/spider/clash 10 1 --clash --only v1,v2` prints what goes through
  whom, where and on which frames (15 seconds for four shots; `haze` is air, ignore it). It must say `total: 0 frames`. Things that fly
  (crates) stay behind the plane, or cross it where nobody is.

- **Hands under a thing are measured, not judged** (the mountain, December 27, 2026). The height of the topmost painted pixel of a card
  against the underside of the rock, every sixth frame, prints how far a hand is inside it: a flat hand's middle is 0.115 of a unit under
  its back, the Hulk's 0.19. A man's hair counts too: a head that touches the rock is as wrong as a hand in it.
- **The ground where anybody stands, kneels, walks or dives is empty** of loose ore, and a rail or a sleeper runs beside the feet, never under
  them: small stones are the commonest hit of the whole check, and nobody sees them until a boot has a corner of rock in it.
- What is left after the fixes and may stay: grass round a boot, and one or two points on a single frame of a jolt.

- **Flicker is looked for with the movement taken off** (Superior Iron Man, December 29, 2026; the owner: "make sure you fix all phases and or flickering"). Our camera never stands still, so `flicker_check.py` only names the whips.
  `python scripts/blink_check.py out/<film>/v1/fr out/<film>/v1/blink out/<film>/shots.json` moves the frame before and the frame after onto each frame and rings what is there for one frame only; it saves before / this / after for the three
  worst of every shot. Open those pictures: a hand, a spark or a whip is fine, a letter or an eye that breaks up is not. (`shots.json`: a list of `{"n", "a", "b"}` made from the film's shot list.)
- **Letters on a thing that moves.** PAY, on the phone in the street, broke up from frame to frame, for two reasons that looked like one: it was in the phone's own shiny black, which mirrored the evening sky in patches, and the phone shook faster than the
  film's frames, so the blur ate the thin letters on every other one. So: letters are matte ink or give off light, dark ones on a lit button are heavy (`ariblk`), and a thing that has to be read never shakes: it hops, five frames or more a hop, each lower
  than the last (`hops` in `iplaces.py`), with no camera shake on top.
- **A thing that lies on the ground is measured there**: rays straight down from its corners, on every frame it hops or rolls. The phone in the road is 4 mm over the asphalt at its lowest; below 0 it is in it.
- **A whole face, or none.** Nobody's face is cut by the side of the picture while he only stands there (Tony at the edge while Daredevil landed; Nick beside the friend who sees Tony): the shot starts wide enough for both, then pushes onto the one it is
  about (`path` with `zoom` in `ishots.py`: d3, e3).
- **A framing that changed needs its cards drawn again.** Only the piece of a card the camera sees is drawn: a wider shot showed legs that ended in the air. `cut.py` now stops and names the card (`CARD ... was drawn for another framing`).
- **The caption lies at 0.72 to 0.77 of the height.** What the line is about ends above 0.70: the button that says PAY, the phone somebody taps, a chin. Judge it on frames of the finished film, not on the ones without captions: four shots of forty-two
  were only wrong there.

## A man on his back, bolts and copies (Thor vs the Sentry, December 28, 2026)

- **A lying card is filmed from his FEET side** (`az` 55 to 128, `el` 34 to 50): his face is then upright in the picture, with the thing on his chest and his
  hands under it. From his side (`az` near 0) the face lies on its ear and reads as nothing. His card gets `turn=0`: he lies where he lies, the camera goes round.
- **Hands on a thing are drawn in front of the body** (`armRFront/armLFront: true`), or they end up behind him and he "holds" nothing. The rich cards now wear
  their gloves and bracers on those arms too, and the forearm and hand get their own thin ink line, so a blue glove reads on a blue cape.
- **No eye flare on a card in Blender** (`glow` over 0.7 on the Sentry): light added to nothing comes out as a black block round his head. Show the power on the set.
- Light that is added (a bolt's halo) needs `surface_render_method = "BLENDED"`; in the default it is never drawn. A bolt is a finger-wide core, a halo nine times
  as wide that fades to nothing at its edge (`dress.bolt_glow`), a joint every half metre and a branch or two.
- `obj.copy()` shares the original's animation: `animation_data_clear()` before a copy gets its own keys, or all the copies blink with the last one.
- Before stills, print where every face, foot and prop lands in the picture (0 to 1 across and down, at the start, middle and end of each shot). It found eleven
  shots with somebody cut off, in one second, before any of them was filmed.
- **A path that jumps on a cut leaves a ghost** in the motion blur of the last frame before it: card paths are held to their own shot (`inside()` in `bshots.py`).
- **Nobody in a long cape sits facing us.** The cape covers the seat and he looks like a man with tiny legs. He stands, or he sits side on.
- **A dark metal thing carried against a night sky gets its own small light** that follows it (`on-hammer` in `bset.py`), or it is a grey smudge.
- **Bolts are filmed from in front, standing behind or beside the man.** A camera among the strikes turns them into fat flat bars across the lens, and a shake over 0.025
  smears them into stripes. One shake, on the strike that hits him.
- **A gesture is made with the hand the camera can see**: behind a prop on the chest it is lost.

## What is not built

- A card seen from behind or in profile inside Blender uses the card's own side and back drawings; none has been stood
  in a set yet.
- Light does not wrap from one card onto another, and a card's shadow is the flat shape's shadow.
- A camera that travels far round a card shows it is flat: keep the camera's swing about a card under about 30 degrees,
  or cut the take into two drawn from two turns.
- A shot with the lamps out is opened up in the grade, not in Blender (`LIFT` in `scripts/spider_cut_comp.py`, for every shot marked `dim`): filmed at night it
  looked right alone and sank into the black next to the lit ones. The dark still falls on the word, and the eyes "get used to it" over half a second.
- Every close-up is looked at with its caption on before the whole set is filmed: the chin ends above 0.70 of the height at the END of the push-in, not at the start.
- `scripts/still_check.py` on the finished preview finds the shot where two people only hold still. The cure is something that happens to one of them (the rock slips and
  he catches it, the other one grins), never a faster camera.

## A card that shines, part by part (December 28, 2026: "enhance them to make the 2D cards look better")

The drawing, its lines and its colours stay as they are; only what the set's light does to it changed. Before and after: `out/ironman/set/card-before-after.jpg`.

- **Every part is its own pillow.** `python scripts/card_relief.py <take> [strength]` after `card_cut.py`: each plate, muscle, finger and cheek between two ink lines gets its own roundness in the normal map
  (the cutter alone rounds the whole man as one balloon). 1.25 for armour, 0.8 for cloth; skin takes 40% of it by itself.
- **A sheen worked out from the camera's angle** (`blender/ironman/icards.py`, `card(..., gloss=)`): the sky on what faces up, the sun on the edges, the ground's colour thrown back on his legs, his feet a little darker where they
  stand. It moves when he or the camera moves, and there is no noise in it to flicker. Armour 0.85, cloth 0.12 to 0.15. Skin and red or yellow cloth take almost none: with it a face looked like plastic.
- **Leave room for the light.** A white suit lit to the top has no highlights: the floor colour (`own`) goes down (`#54515F` at noon) before the gloss goes up.
- **The rim stays thin**: `k=0.55, width=0.006`. At 1.0 and 0.009 he had a sticker's white border.
- Seen on stills only so far. The first moving take must be looked at for shimmer in the relief, frame by frame, before a preview.

**Stills while a film renders:** the card is 4 GB. `CYCLES=1` with `ilook.py` checks a SET on the processor (cards need EEVEE). Before an EEVEE still look at `nvidia-smi`; a YouTube tab in the Browser pane alone held about a gigabyte: close it.

## Beams, screens, snow: light that comes out of a drawn hand (Spider-Man vs Doctor Doom, December 30, 2026)

The owner: "good effects people like effects like the laser in the superman v sentry". All of it is in `blender/doomspidey/` (`dset.py` builds and lights, `dshots.py` films, `dfeed.py` films what is on television) and starts from the beam and the hand.

- **Blender has to know where the drawn hand is.** `node scripts/doom_marks.mjs` writes the place of every fingertip, palm, foot and chest a light needs, frame by frame, into `src/data/spidermandoom.marks.json`; `mark()` and `aim_()` in `dset.py` turn them into places in the
  set. Run it again after EVERY change of a pose that has a mark, or the beam leaves the old hand.
- **A beam is five things** (`beam` in `dset.py`): a white-hot heart (0.62 of its radius), a body with no edge (2.1), two threads of light wound round it that run along it, bright slugs that run down it, a wide faint glow (9). A lamp where it leaves the hand and one where it lands,
  so both men and the place take its colour. It shoots out in three frames, breathes, and goes out from the hand on, so its tail chases the man it threw.
- **The ball of light on the hand stays smaller than the hand** (1.8 and 4.4 of the radius), and the one on his chest smaller than his chest (7): at 7 and 9.5 the hand was gone and a red suit turned yellow. Light added on red gives yellow; that is the reason, not the lamp.
- **Beside a head, the wide glow stands BEHIND him** (`off=0.45` on the beam: metres away from the camera). Laid in front of him it turned the red mask orange for the most important half second of the film; moving the lamp changed nothing at all. When a card has the wrong colour, look for what lies in front of it first.
- **Green has to stay green.** The first beams were a light lime at strength 4.2: burnt to white, and nobody sees a colour in a white bar. Now the heart alone is hot (16), the body is a deep colour (`#3CFF1C`, glow `#16D838`) at 2.3, the threads 3.2, so their coils can be seen. Where two beams meet the hearts are cooled as well
  (`heat=3`, a coloured heart) and the ball between them is half as big: green from one side, orange from the other, white only where they meet.
- **The beam ends when he leaves the ground.** What follows (the flight, what he hits, the landing) is seen without a glow over his face.
- **Beams that miss are measured.** Five of them went through his head although he "ducked": they start two frames after he is down, and the distance to his head is computed on every frame. To send one out of the picture give its target as a place in the PICTURE (`aim_` with "sky"), not in the room.
- **A lamp in front of a screen looks straight out of it.** Turned toward the man on the couch, its plane cut the television in two: one half of the cabinet bright yellow, a straight edge down the middle.
- **A screen shows a film of the set itself** (`dfeed.py`: Doom's own camera, small, first), so what is on every television is what really happens there, at that second. Film it before anything that shows a screen.
- **What a man goes through bursts out of its whole shape**: three bursts with a radius, one per ball of the snowman (`burst(..., r, push)` in `cut.py`), small clods and big pieces, carried the way he flies. All from one spot, he had been gone for two frames before any snow flew. His hat goes up,
  turns over and lies on the stump in the next shot.
- **Clods are lit by the place** (`CLOD` in `cut.py`), only sparks glow. Snow that falls is `flakes` in the set's own dict. One moon: the bright spot in the sky picture is turned to where our moon hangs, or there are two. Coals have a dark base and little light, or they come out pink. And coals are not glowing balls (smooth ones read as oranges in a fireplace): eighty rough black lumps in one mesh, hot from below and in their cracks (`bed` in `dset.py`: a ramp on the height plus the edges of a Voronoi pattern), on a low strip of embers.
- **People who swing or fly are drawn with room under them** (`SKY` in `DoomTakes.tsx` lifts the drawing, the card's `z` brings it back down), or their feet are cut off by the card's edge.
- **The check for things that go through a card counts what is hidden** unless it asks: `clash()` now leaves out whatever is hidden on the shot's first frame. What may stay: a sole on a painted stripe, a hand on the knob it pulls, a man inside a chimney nobody sees into.
- **Time**: `BLUR = 8` in the shot list gives eight copies a frame only to fights and to a camera that runs (`shutter`, `cam`, `path`); everything else takes the number on the command line. 5 seconds a frame at half size with 5, 7 to 11 with 8.
- **What flies at the camera goes over it or past it, never into it.** The Thing's steel door came straight at the lens and one frame in the middle was black, which looks like a fault. Now the punch sends it up over us: the picture opens from below, his face is there under the edge, and no frame is dark.
- **A puff starts where the hand let go and flies the way the thing flies** (`burst=(frame, place, kind, r, push)`). Put at a guessed spot, the snow of a snowball blew out of the top of the thrower's own head.
- **Look at every shot frame by frame once** (`doom_sheet.py` with every number of the shot, 10 to a row), not only every third frame: the mask, the puff, the black frame and the spinning hand were all between the frames I had looked at.
- **In a close-up the chin stays above 0.68 of the height**: the words sit at 0.745. All three big faces of this film had a word across the chin, and it cannot be seen in a frame without captions. So put the captions on a draft and look at every close-up in it before the last filming: `look`'s z lower by 0.06 of the picture's height in metres lifts the face enough.

## A force field, and light that stays off the people (Which Spider-Man Could Beat Doctor Doom?, December 30, 2026)

- **A glow reaches as far to the front as to the back.** `spark_ball`'s widest shell is 2.4 times its size, and light is added: put at the fist, or a little behind it, it is laid over the fist, turns a red glove orange, and where the shell comes through the card there is the edge of a circle across the face. So a light belongs BEHIND the person as the CAMERA sees it: `behind()`
  in `blender/doomspidey/vset.py`, `back(name, a, z, place, size, metres)` in a shot, with the metres at least 2.7 times the size. The fist then stands dark in front of its own light, which reads as a harder hit than a white ball on it. `hot=False` is the glow a man is full of: ONE shell that fades all the way out and is weak (strength 0.42, power 5). Two shells one in the other, or a strong one, and the glow is a green balloon with a rim.
- **A force field is plates, not a glass ball** (`field()`, same file): six-sided cells of about 10 cm on a dome round him, with 7 mm seams. Hardly there until something lands on it; there it is white hot, the plates round it are lit one by one (each its own strength), and one ring of light runs out over the dome. The place of the hit lies on its NEAR side, or
  nobody sees the ring run. Plates in front of his face stay under a quarter of the light: at first they washed his mask out.
- **A fist lands because the card is moved, not the hand** (`pin()` in `VersusTakes.tsx`): pose first, then the whole card goes to where that knuckle is on that spot, on every frame.
- **No shake on the frame of the hit**: with the shutter of a fight it smears the only frame that counts. It starts two frames later.
- **Where will the heads be?** Ten lines of Python with `cam_at` and `basis` say on which pixel a place in the room lands, before anything is drawn. Two people in the air: tip the camera (roll 20 to 25) so that they lie on the picture's diagonal; side by side they are both cut off.
- **A light that is only there to say "hit" is left out** when sparks already say it: behind Doom's jaw it turned his whole mask green.
- **First pictures for the owner are filmed at 1080x1920** (`spider_cut_takes.py --fast --w 1080`, `doom_frames.sh <root> 100 32 5`): three frames, five minutes.

## What the first filming of all 39 shots showed (Which Spider-Man Could Beat Doctor Doom?, December 30, 2026)

Every shot was filmed once at a third of the size (two or three frames each, `doom_frames.sh <root> 35 8 2 "<frames>" "<sets>"`, nine minutes for 64 frames) before the whole film was. Thirteen things were wrong
that no strip of a card and no reading of the code had shown. All of them are checks for the next film:

- **The first frame is sharp.** Whoever arrives in frame 0 has ARRIVED two or three frames before it (his keys start at -9 and -3): with the shutter of a fight a man who is still coming in is a smear, on the one picture that
  decides whether anybody stays. And he is still in the picture at the shot's last frame: thrown down more than away.
- **The camera stays with the one who acts.** After the palm blast it ran after the man who was thrown: Doom was a sliver at the edge and the beam crossed an empty street. It now turns to the one who fires and the other is carried out of the picture.
- **A shake is half as big as it looks in the code, and never on the hit** (0.005 to 0.012 for a blow, 0.018 for an explosion, from the hit's frame + 2). With the long shutter the whole picture is one smear on the frame after every blow, faces too.
- **No long shutter and no shake on a line that is shouted**: the face is what that picture is.
- **Whoever moves fast is followed.** Doom on the board crossed a camera that stood still: a green smear. The camera now rides with him (`look` runs along his path, he drifts a quarter of the picture), so he is sharp and the roofs streak. The Hulk sent into the sky had
  been blurred away to nothing six frames before the cut: the camera looks AT him (`after_hulk`), so he is a sharp shape that gets small.
- **Nobody comes in from outside the picture into an empty one.** The last shot was an empty street for eight frames. Both are inside it on its first frame; the shot starts wider and pushes in.
- **Snow, sparks and lumps are thrown BEHIND the man** (a burst at his own depth covers his face for half a second).
- **Pale light on white snow is not seen.** The rings of the shout lay on the ground: nothing. They now stand upright behind his head, against the night (`rings(..., up=True)`).
- **One beam for one thing, and its other end is in the picture.** The second beam went to a hand outside the picture, across his face.
- **A set from another film brings that film's story with it.** The hideout's tube was fogged and its lamp nearly out, because in the film it was built for the man in it had been in there for a minute (`dset.C["get"]`, `["laser"]`). Read every key in a borrowed set that hangs on a cue.
- **A lamp that is right behind fogged glass is far too strong behind clear glass**: halve it and look.
- **A man who walks across the front is as far from the camera as his head needs** (at 1 m his hood was out of the top of the picture).
- **Two who hover low over a street look as if they stood on the cars behind them.** They hover 3 m up now (`UP1` in `vshots.py`), a 40 mm lens looks up at them, and on the filmed frames the roofs lie under the picture.

A second round of small frames (22 frames, the shots that had been mended) found five more:

- **A glow breaks the 2.7 rule without saying so.** Seven `back(` glows were bigger than their distance behind the man allowed (size 0.55 at 0.8 m), and each lay over a mask as a white haze. Before a film is filmed, one line of arithmetic for every `back(`: metres behind divided by
  the biggest size it grows to; under 2.7, shrink the glow or move it back.
- **A card is drawn only inside the window its camera sees** (`range.json`, `win`). Move a card, widen a shot or let a man walk further and part of him is outside what was drawn. The filming script stops that set and names the card ("CARD k2-doom was drawn for another framing"):
  draw it again, then its relief.
- **A ring that grows fast is smeared wide by the shutter.** The shout's rings were 6 cm thick and bright: on the frames they were white pipes across the sky. 3 cm, half as bright, and a reach that ends inside the picture (`rings(..., up=True, reach=1.7)`).
- **A thing seen exactly from the side is a line.** The Surfer's board as a 9 cm slab was one pale stroke under Doom's boots. It is drawn as a long pointed leaf seen a little from above, a dark underside, a light deck and a white stripe along it (`Board` in `VersusTakes.tsx`).
- **A hand held flat on a thing while the body sinks bends back at the wrist.** `node scripts/take_check.mjs VersusTakes <take> 0 985 0.5` names it as BENT with the frame; the hand's own angle follows the forearm down.

A third round, while the whole film was being filmed (985 frames), found the rest. Most of it was found WITHOUT the graphics card:

- **Where a card lands is worked out before it is filmed.** `SHOTS=vshots python scripts/where.py <shot> <frame,frame,...> [key=value ...] [pic=<file.jpg>]` takes the camera's numbers and the drawn card and prints, per frame and card, where the whole
  drawing and its head lie in percent of the picture; `key=value` tries other shot numbers (`look=(...) fh=(...) lens=40 ease='in_'`), and `pic=` saves the frames as "paper": the drawn cards where they land, on grey. A sheet of the first, middle and last
  frame of all 39 shots as paper takes a minute and found seven shots with a face cut by the picture's edge or hidden, which had cost an hour of filming to see one at a time.
- **A push-in is looked at on its LAST frame.** Three shots pushed in until a mask, a hand or two heads were out of the picture in their last five to nine frames. Where people move apart, the camera goes in on the contact and out again with them
  (`zoom=[(first, 1.0), (contact, 0.9), (last, 1.2)]`), never in to the end.
- **The camera waits for the thing to happen, then goes in** (`ease="in_"`). With a push from the shot's first frame the man who is about to be flicked away had slid out of the left edge nine frames before the finger touched the field.
- **Over a shoulder, the near man's head and hand stay off the far man's face.** The near one stands further aside (his head may leave the picture; 25 cm was 21% of the picture's width) and his hand reaches for the chest: at shoulder height it lay
  exactly over the mask of the man who was about to shout.
- **The first picture: everybody is held still over frames 0 and 1,** and a reaction never starts with "snap" on frame 0: it smears the face the first frame and the thumbnail need. The hero stays in the first shot as long as his name is said: the shove
  that sends him out belongs in its last four to six frames.
- **`blink_check.py` on every shot, never a sheet of every third frame.** A glow that looked like "pulsing" on a sheet was a flicker: 40,000 of 230,000 pixels blinking on one frame. Cause: a thick beam (`r=0.16`) with `wob=0.3` has balls of light at its
  ends that are another size on every frame, and they are sized for the far end, so the one in the near man's hand is bigger than he is: `beam(..., wob=0.07, ends=0.4)`. What the check also names and is no flicker: clouds in a fast climb, a wipe by a cape, stars that twinkle.
- **One graphics-heavy program at a time on this card (4 GB).** Measure per program first (PowerShell `Get-Counter '\GPU Process Memory(*)\Dedicated Usage'`): the snow street takes 1.6 GB. Beside another chat's full render (1.5 to 2.3 GB) ours filmed for an
  hour, then died with `VmaAllocator_T::BindImageMemory` after lines of "Shadow buffer full" with garbage numbers (the frames after the first such line are filmed again), and the other render ran four times slower all that time, so nothing was won.
  `SHOTS=vshots bash scripts/film_when_free.sh <root> 50 12 5 <frames the film has> "<sets>"` waits until no other Blender has run for three minutes, films what is missing, and steps aside the moment one starts. The check of what goes through whom
  (`--clash`) and the drawing of cards take no graphics memory: do those meanwhile.
- **Ask how long the other render will run before waiting for it.** Its folder of logs showed two more parts of two and a half hours each. That is the owner's call, not ours: say it in one line and ask.

**The last round (the evening of December 30):**
- Rings, waves, anything that repeats: if each one stands where the last stood a few frames before, it blinks. Spread them out in time (six frames) and let them grow evenly; `blink_check.py` went from 17,000 pixels to 1,300.
- A beam near the camera has no threads wound round it (`wind=False`): they are a scribble. It starts at a drawn place (a mark in `MARKS`, also on a giant's card) and its line is looked at against the eyes on every frame in which a head turns.
- A caption covers whoever is upside down: his head is where the caption is. Move the camera, not the words.

## Fights in depth, webs, magic, and a floor that is a floor (December 31, 2026)

The owner: "when there r fights u make them so close to each other and it looks bad make the fights better bro with lasers web shooting", "use actual scenes from trailers to learn", "yes make thr 3d like it" (@OvercoatPictures).
All of it is in `blender/doomspidey/vshots.py` ("the fights stand in DEPTH") and `vset.py`; version 1 of the same shots lies in `out/spidervsdoom/v1` to compare.

- **Two men in a tall picture are never side by side.** At the height a fight needs (about 3 m) the picture is 1.7 m wide: side by side they are always a hand apart, whatever the poses. So one stands at y 0 to 0.4 and the other 2 to 3 m behind him
  (`DFAR`), on the picture's diagonal, near one high and left, far one low and right (or the other way round on the next cut). Lens 18, `fh` about 3.4 at a `look` between them (y 0.9): the near one is about 60% of the picture's height, the far one 35%.
  `fstop` 5.6 or more when both must be read, or the far one is soup.
- **What crosses the gap is the fight**: a web, a beam, a thrown man, a leap that starts beside the lens and ends on the other one (a card's `at` may be a function that moves in y too: he gets smaller as he flies away from us). A fist is for the moment of contact only.
- **The next cut turns it round** (far one near, near one far): the same two people, another picture.
- **A web** (`thwip`, from the trailers): one thread at the wrist, a fan of fine ones from a quarter of the way on, cross threads that sag; three frames from hand to hit; there it bursts open flat on the surface (`n` = which way that looks) and stays; the line is taut until `let`,
  then its tail runs after it. The hand is `THWIP`, the body goes with it (lean 14, the other arm back), and on the last one he hangs his weight on it. Never let the web stick in front of a face: choose the place on the field low and to the side, look at it with `where.py`.
- **Doom's magic** (`rune`): a circle of signs of our own (a star with seven points, sixteen signs between two rings) that writes itself in five frames, star and signs turning against each other, brighter on `fire`, out in four. In front of his palm it looks where the beam goes (`n` = target minus palm),
  on the ground it has a man by the feet (`n=(0, 0, 1)`), and what comes out of it is BEHIND the man (three thin beams 0.4 m further back): one thick one on top of him was a white wall with nobody in it.
- **Snow that is thrown up is powder** (`bits(..., "powder", ...)`: 230 pieces of 13 mm), never big lumps: near the lens they were marshmallows.
- **A force field that is hit five times**: only the last hit goes on glowing, or he stands behind a white wall. When the other one is far behind it, the field is made a little smaller and its man stands nearer the edge.
- **The ground**: not one white sheet. Real stones as geometry near the lens (2 cm grid, `paving()` gives height, snow, which stone, how deep in a joint; the edge of a stone is round, each lies a little higher or tilted), old snow in patches and in the joints, wet places that mirror the lamps
  (roughness 0.26 to 0.62). A low camera. By day one low warm sun that comes up the street, and the man in the shot has a key lamp of the same colour.
- **The lens**: `OPEN = 0.30` in the shot list opens every shot that has no `fstop` of its own three times as far: whoever it is about is sharp, the lights behind him are soft discs.
- **Joins**: `JOIN` in `vshots.py` gives both sides of a cut the same turn of the head (`swing_out`, `swing_in`), the way the thrown man flies: about one cut in six.
- **Order when a suit changes**: every card is drawn again (6 drawings a frame in a fight: about a minute a card), so copy the old `cut` folder aside first, and test ONE frame per shot from a folder of its own before the film is filmed.

### What filming all of it showed (the same night)

- **A light behind a man stays behind him whole**: `behind()` puts the shell further back than it is big. Where its front edge came through his chest it lay over him on every other frame: a flicker that preview v1 had too. `blink_check.py` on every shot while the rest is still filming finds it early.
- **A card high over the camera leans over to it** (`flung`, `faces`, `tilt=`): upright it is seen from its edge, a line, and then empty sky. Whoever flies off gets smaller for the whole shot and ends as something: here a star (`Twinkle` on the card, `back` for the light round it, a point light under it, because the card's near side is in the shade).
- **No lamp inside glass**: it stood on the arms of the man in the tube as two white cones. The lamp goes in front of the tube, further away, `spec=0`. Cracks in glass are many straight splinters 3 to 8 mm wide with forks and pieces of rings (`CRACK`), never four thick lines.
- **A man who is thrown down**: look at the LAST frame of the shot with `where.py`: hood and mask whole in the picture, and nothing of the set sliding in at the edge.
- **Whoever stands with his arms out for more than half a second needs something that happens** (Doom's circle opening behind him on "Finally.").
- **Words under a big face**: `text_y=0.777` in the shot puts the captions lower.
- **A pass that is already running has the old shot list in it**: take frames out only after the set they belong to has started again, or they are filmed with the old one once more. For repairs name only the sets that need it (every empty set costs a minute or two).

## One lamp, cool shadows, full places (the owner, December 31, 2026)

"He punches with one arm ... the environment is bad ... what makes the difference is the lights and the shadows and stuff and the details", "full places ... little jokes". Done in `blender/doomspidey/vdress.py` (props and light), `vset.py` (`LOOK`), `vpics.py` (our signs as pictures), seen beside the old one in `out/spidervsdoom/look-v3.jpg`.

- **One light makes the shadows, everything else is weak.** Our days were flat because the lamps for the faces and the fill were stronger than the sun: 594 W against a sun of 6. Day now: sun 42 from the side and low (`(-0.53, 0.68, 0.47)`, amber), sky light 0.13, fill 7, back 25. Night: one spot from the street lamp's side (5200 W, amber) and a blue fill of 40.
  Look for it on the ground: under every man lies a shadow you can point at. No shadow means some lamp is washing it out: turn them off one after the other in a copy of `cut.py`.
- **Steam and haze eat the sun.** A volume in the street took the whole sun away: steam only at night. In the lab the air at 0.009 was a white curtain in front of whoever stood in the tube.
- **What stands in the sun's way**: a street that is turned (below) can put a house there. A ray from 25 spots round the people towards the sun tells it: 21 or more must be free.
- **The same street is not behind every shot**: `PLACE = {(degrees, metres): "shots"}` in `vshots.py` turns and slides the whole place under the people (every piece hangs on the empty `place`). After it: `--clash` for those shots, and look at the bottom corners for a car the camera stands over.
- **A place is full when you can read it**: three depths of things a person would own (washing on a line with a small Spider-Man suit in it, a hot dog cart "DOOM PAYS DOUBLE", LOST: SURFBOARD, VOTE DOOM OR ELSE, a snowman of Doom; in the lab his flags, best worker of the month four times himself, DAYS SINCE THE LAST EXPLOSION 0, THE PLAN). One joke a shot, at the edge, never lit brighter than the people.
  A sign that matters is whole in the picture: DO NOT PULL was cut off by the bottom edge until it moved up under its lamps.
- **Little lamps have a colour**: at strength 6 every one was a flat white dot; amber at 2.6 in a brass ring.
- **Puddles near the feet are black holes**; far ones that mirror a lamp are fine.
- **A shot that flies through snow** takes more blur copies (`steps=14`), or a flake is a row of dots.
- **Glass somebody stands behind is dark and clear, only its sides shine.** A pale glass at 4% was lit by every lamp and lay over the man and the room as a white curtain; with a near-black base colour, hardly any mirror (0.10) and light at the edges only (`vdress.lair`) the reds and greens came back.
- **A card that is drawn again is flat** until `scripts/relief_all.sh out/<film>/cut` has rounded it (`film_when_free.sh` does it first). Look for it on Doom's mask: every plate has its own light and shade.
- **From below, a street lamp is an eyeball** (white globe, black ring): keep it out of a picture of the sky.
- A shot that looks straight up is mostly cloud: overhead the photographed clouds were brighter than the ramp allowed, so all of them were one flat beige. `photo_sky(top=, lit_k=)` (`sky_top` 2.3, `sky_lit` 2.0 in `vset.LOOK`) gives them light and shade. Look at one frame of every shot whose camera leaves the street.

## Places that take part in the fight, a field round the whole man, spells with depth (January 1, 2027)

**Look at it as a sketch first.** `SHOTS=wshots GL=swangle python scripts/spider_cut_takes.py --w 260 --every 3 <shots>` draws every third card small on the processor, `SHOTS=wshots python scripts/animatic.py <out.jpg|out.mp4> "<0-60:4>" [columns] [width]` puts them through the shot's own camera over lines that stand for the place (`GUIDE(s)`). Seconds instead of an hour, and the graphics
card is free meanwhile. All seven shots of the opening were staged again on it before one frame was filmed.

**A place does something.** `wset.py`: what a shot changes in the set is a function that first puts everything back (`sign(s)`, `wall(s)`) and then does what the shot asks (`s["sign"]`, `s["wall"]`): things that belong to the set keep their keys from shot to shot, only things made in a shot are taken away after it.
- A sign: each letter its own object with bulbs of its own, hit and dented (`jolt`), hung on one bolt (`r_hangs`), fallen on a head. What lies ON a card follows marks of that card (`hat="a2"`: the line from chin to crown), or it covers the face.
- A wall: every brick its own object, with its mortar in grey on it; those in the hole fly out of it by a formula from the frame of the blow, so the next shot finds them where they are.
- A tank: the hole is staves broken at different heights, black behind them, ends that stick out, then the tongue of water (`spout`).
- A glass tower: the mirror image is a second card at the same distance behind the glass. The mirrored sky is painted by the way one LOOKS, not by where the wall is, so it stands still while the window frames rush up. No gloss on the glass: every lamp stood in it as a white door.

**Magic.**
- Field (`bubble`): one ball round all of him, feet and cape too, drawn round his middle and moving with him. Where it is hit its net of cells lights up. Who lies on it is placed by angles on the ball (`on_ball(az, el)`), his hips 0.24 m off it.
- Spell (`gates`): three rings of signs one behind the other along the way he shoots, the blast goes through them. One flat star in front of a hand was the thing sent back.
- Ray (`ray`): a white heart, a body, slugs that run, lightning that jumps round it; the balls at its ends small (`ends=0.45`), its end behind the chest it hits, or the glow eats his face.
- Fire (`stream`): a tongue that widens and tears, orange with a yellow heart. A beam in orange was a white tube. Strength about 2: at 5 it burns out to white by day.
- A lamp of magic gets `specular_factor = 0`: its picture in the wet floor is a green dot.
