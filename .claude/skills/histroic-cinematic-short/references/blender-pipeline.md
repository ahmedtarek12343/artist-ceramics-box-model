# The Blender pipeline

From December 2026 the world (sets, sky, light, shading, haze, motion blur, depth of field) is rendered in Blender.
The hero cards are still drawn by Remotion exactly as before, from the same camera, and laid over Blender's frames.
The owner saw the first test (the Flash race push-in and dissolve) and said it was better, and that the
surroundings need better models. Their production guide is `references/blender-production.md`: read it before
building any Blender scene.

## How a shot is made

1. **The shot is written in TypeScript, as before.** Cards, poses, acting, cues, and the camera (`orbCam`, splines)
   live in the scene file. The camera stays in code so the cards and the world share it exactly.
2. **Card passes from Remotion** (the scene component takes `layer`, `only` and `capture` props; see `FlashRace`):
   - `layer: "cards"` draws only the cards and their effects on black, with no vignette or grain;
     `capture: true` logs `CAPCAM` (camera, scroll, focus) and `CAPCARD` (each card's position) every frame.
   - `layer: "matte-<who>"` draws one card as a white silhouette on black (`CineStage matte`): the composite's
     alpha, and in Blender the cutout that casts that card's shadow.
   - `layer: "caps"` draws only the word captions, transparent.
   - `only: <shot index>` renders one shot at full opacity, so each side of a dissolve is its own pass.
3. **The capture** (`composite.py capture`) turns the logs into `capture.json`.
4. **Blender** (`blender -b -P <set script> -- <shot> capture.json <mattes> <out> preview`) builds the set,
   keys the camera from the capture every frame, moves the world by the scroll, and puts an invisible plane in
   each card's plane, cut out by its mask through a camera UV projection, so the card's shadow falls on the set.
5. **Composite** (`composite.py`): Blender frame, then the cards over it using the mask, effects added on top, the
   grade's lifted black taken back off, the shots dissolved with the video's own ease, captions on top, the mix
   muxed in. It also writes a side-by-side with the current version.

`histroic-shorts/blender/race_test/` holds the working first version (build.py, composite.py, passes.sh).

## A card inside Blender (December 24, 2026)

The owner's "2D cards in 3D", then "Yes, set still" on the richer Sentry. The other way round from the method above: the
card is not laid over Blender's frame, it stands IN the set as a cut-out on an upright plane, so one render holds
everything and the set's own light, shadows, haze and depth of field fall on the card. The whole method, with the
commands, is the skill `.claude/skills/histroic-cards-in-3d/SKILL.md`: read it before a scene with cards is built.
In short: a take is drawn flat in two passes (`CardTake`, `pass` "color" and "matte"), `scripts/card_cut.py` cuts it out
and makes its normal map, `blender/cards/cards.py` stands it in the set (`card()`, `rim_from()`). The card takes the
set's light pressed into a drawing's range, is rounded by its normal map, gets a thin rim from the light that is really
behind it, plays frame for frame when the take has many frames, and cards that touch are one take.

## Settings that work (Blender 5.3, RTX 3050 4 GB)

- EEVEE, AgX "Medium High Contrast", 24 samples for previews, ray tracing on, motion blur shutter 0.5.
- Camera: sensor fit vertical, 24 mm sensor, lens from three's vertical fov, narrowed by the 1.03 overscan
  (`tan(f'/2) = tan(f/2) / 1.03`). three (x, y, z) is Blender (x, -z, y); roll is about the camera's own z.
- About 4 s a frame for a day street, 4 to 10 s for the storm; the first frame is slower (shaders compile).

## Mistakes already made

- **A world volume (haze in the World shader) turns the whole sky black** in this EEVEE. Put haze in a big box
  with a volume material instead.
- **Shared unit meshes scaled per object stretch every object-space texture** (noise, road paint). Build each mesh
  at its real size, object scale 1.
- **Displacement in global coordinates swims** as the world scrolls. Use local.
- **The card's own alpha is not a full mask**: some card parts never mark themselves. Draw the mask with an
  override white material instead.
- **The cards pass's "black" is navy** after the grade. Sample it from a corner and subtract it before adding the
  effects.
- **Relative output paths** in a Blender script land on the drive root (`C:\out`). Make every path absolute.
- **Lumpy low-poly rocks** under motion blur read as floating blobs. Model rocks properly or leave them out.

## The shared kit (from the six-arms test, December 2026)

- `histroic-shorts/blender/lib/kit.py` holds what every set needs: args, EEVEE setup, materials (`mat`, `emissive`,
  numpy `image`), geometry built to real size (`box` bevelled by default, `cyl`, `ball`, `lathe` for turned glass and
  lamps, `grid` with a height function for cloth, quilts and curtains), `light`, `sun`, `sky`, `haze`,
  `camera_from_capture`, `key_prop` (a prop the card holds, from `CAPPROP` logs) and `card_shadows`.
  A set script (`blender/arms/room.py`) only builds its place.
- Layout numbers that both sides need (where he sits, the desk, the flask) live in one JSON file
  (`src/data/arms.layout.json`), read by the scene file and the set script. Never type them twice.
- Pass frame ranges come from the cue file (`blender/arms/passes.sh`), never typed in.
- Remotion names sequence frames `element-000.png` (padded to the frame count's digits).
- Mistakes made: a wall put behind the windows "for the outside" blocked the view out (cut openings, or leave it out).
  Refracting glass (transmission) hid the liquid inside a flask. Small glassware uses blended alpha (about 0.22).
  A morning room with sun 5, haze 0.018 and window fills at 180 W washed out to cream; sun 3.2, haze 0.007 and
  fills at 70 W hold colour.
- A seated card seen from the front reads as standing unless the knees spread (`legR [34, 2]`, `thighK` about 0.38) and
  the camera is a little above the hips.

## World techniques taken from the owner's cartoon-shorts kit (December 2026)

Only the world-building methods; our sets keep their own look and palette per video.
- **One hard shadow direction.** One sun or moon is the only crisp shadow (sun angle about 2.5 degrees, moon 0.5-0.6).
  Fills are broad (50-60 degrees) and at most half the key. Practicals (lamps, lanterns, fires) are real point or
  spot lights that light their surroundings. After building a set, list the lights and check this.
- **Never a flat sky.** Use a cloudy sky (a Poly Haven puresky HDRI, CC0, once the owner OKs the download) split in
  two: the camera sees a saturated copy (sat 1.25-1.4, tinted, drifting about 1.4 degrees a second), the lighting
  sees a clamped copy so the HDRI's own sun never casts a second shadow. Dusk and dawn get a painted gradient
  multiplied in.
- **Real textures, our colours.** A Poly Haven texture supplies only luminance; the colour is a hex we choose
  (luminance remapped round its mean, times the tint), sampled at two scales to hide tiling, with a little per-object
  brightness variation and grime toward the ground.
- **Atmosphere** is a volume box, never a World volume: outdoors 0.0006-0.0009 (more washes the sky flat), indoors
  0.012-0.02 with anisotropy 0.7-0.8 for visible light shafts. Add dust motes in the shafts and low mist where it fits.
- **Night must read:** a moon disc and stars, warm windows, exposure lifted, shadows blue or violet (never brown).
- **Ink on the world, optional:** an inverted hull (a pushed-out copy whose back faces draw flat ink `#141018`,
  0.006-0.04 m) on code-built props and buildings ties the world to the cards. Not on ground, grass, water or trees.
  Show the owner an A/B still before using it: they liked the world without ink.
- Build busy frames: foreground, midground, background, things happening in the background, gag props big.

## Flicker and wrong light: what caused it (December 2026)

The owner's v3 note "the floor flickers" had a plain cause, found on the 3D test: two surfaces at the same height.
- **No two faces level with each other.** A floor and the frame or slab under it, a rug and a floor, a shadow
  catcher and the ground: keep at least 1 cm between them. Level faces fight over which one shows, and the winner
  changes as the camera moves, so the floor flashes dark and light. Check every new floor for this.
- **`kit.sun(dir)` takes the way the light travels** (`(0.7, -0.12, 1)` comes down at about 6 degrees). Until
  December 2026 it aimed the lamp backwards, so every sun sat under the horizon and lit ceilings from below.
- **`kit.sky` lights from a dark ground below the horizon.** Before, the horizon colour lit every overhang from
  underneath (the glowing orange porch ceiling).
- Keep lamps clear of the geometry around them (the porch lamp sat inside the sloping roof).

## The 3D cast (the owner said yes on December 13, 2026)

The owner asked to try the characters in 3D, keeping their simple look, so they can walk and act, saw the porch
test and said yes. Their first note on it: Connors' legs passed through his coat. Coats and skirts are skinned to
the hips and two skirt bones that follow the thighs (`Rig.skin`); only those bones deform, every other part rides
its bone rigidly. Check every walk from the side for legs through cloth.
- `blender/lib/cast3d.py`: toon shader (banded light, colour regions as masks: side panels, belts, web, V-necks,
  coats), inverted-hull ink, a bone rig with IK legs and planted feet, jointed fingers on every hand, face
  features as decals on empties (lenses, eyes, brows, mouth shapes) so faces change by keys, a walk with planted
  footsteps, turns on the spot with two steps, blinks, arm keys that overshoot with the forearm and hand lagging.
- `blender/arms/cast_arms.py`: Spider-Man (six arms, lenses that act, no mouth), Connors (one arm, coat, side part),
  the Lizard (coat over scales, tail, jaw), Morbius (high collar, red eyes, fangs).
- A shot is a small script run through a set with `--cast=blender/arms/shots/<shot>.py`: it builds the cast,
  bakes the acting frame by frame, and keys the camera (always moving, chest high, wide lens, a cut on action
  keyed half a frame early so motion blur never smears across it).
- Look test: `blender -b -P blender/arms/look3d.py -- out/arms/look3d <front|close|cl|cr>`.


### Lessons from building the whole six-arms Short in 3D (December 13, 2026)
- Scale: the cast is built in metres; the older sets (room, porch, lab) are built 1.6 units a metre. In those sets
  scale the rigs by 1.6 (`v4common.place()`), give positions through `rs()`, and pass `size=K` to `show()`.
  Unscaled, everyone looked child-sized next to doors, rails and desks.
- Blender merges keys less than 0.01 frame apart. A cut or a visibility switch keyed 0.01 apart becomes one key and
  the camera swings (or the body shrinks) across the frame before it. Key the pair 0.2 apart, both outside the
  shutter: old value at c - 0.6, new at c - 0.4.
- Blender 5 actions have no `action.fcurves`: reach the curves through layers > strips > channelbags
  (`kit.fcurves()`); `linear_keys()` silently did nothing before that.
- Never aim a Catmull-Rom camera key at something far away (a moon 100 units off): the spline swings through the
  floor. Look at a point 10 units toward it (`toward()`, `to_moon()`).
- Before a big pose change on a cut, blend the poses over a few frames (`blend()`): a one-frame jump smears the
  frame before it through motion blur.
- Glass in hands uses the set's blended "glass" material; the transmissive one rendered as a milky, glowing bulb.
- Use our own skies (`kit.sky`), not HDRI skies: the owner's choice for Poly Haven was textures only.

### Contact, the way the rulebook wants it (December 14, 2026)
- Hands that touch someone are driven, not posed: `v4common.contacts(specs, frames)` puts one IK chain per arm
  (shoulder to wrist) on a keyed target that rides a point on the other body (`on_bone(ch, bone, local, u)`), with a
  standoff (a grip on an arm stops ~0.05 off the bone's axis, a palm on a jaw 0.03), then corrects twice by the miss.
  It prints the worst miss; keep it under 3 cm while the weight is 1.
- Bake EVERY character before any contact that reads it. The Lizard was baked after the contacts on him and every
  hand on him missed by 15 to 45 cm.
- Run hands that land on other hands' arms in a second batch (a dependency layer), after the first.
- A bite: `mouth_to()` slides the biter across the ground (a few centimetres, weight keyed) so his mouth meets the
  neck point; height is left to the poses (the bitten one's knees give), so feet stay on the sand. Place the bodies
  so the slide stays under 10 cm. It keys x and y only, and puts the rig back after: never leave a rig shifted.
- A drink: `drink(flask, ch, side, keys, rot, frames)` puts the rim on the lower lip (the face's "mouth" feature),
  the neck down into the mouth and the bulb up in front of the face, then drives the hand onto the bulb. The flask
  never rides a hand to the face (it went through the mask, and sideways in the lab).
- After a camera move near a set, ray-cast from the camera (frames that render one flat colour are a camera inside
  a wardrobe, a head or hair).

### Nothing phases through anything (the owner's notes on preview v5, December 14, 2026)
- Run `blender -b X.blend -P blender/arms/clash_check.py -- <f0-f1> 1` on every shot before a preview goes out. It
  builds a BVH per part (loop triangles, not polygon fans: a fan over a C-shaped collar gave false hits) and lists
  each frame's touching parts. Zero frames is the target; a hand resting on a surface is the only allowed touch.
- Put contact targets ON the surface: `surf(ch, guide, parts, off)` finds the point of the other body's surface
  nearest the guide and pushes it out by half a hand's thickness (0.05). A target on a bone's axis put fingers
  inside chests and arms. Fingers that rest on a body are "open" or "relax", never a fist or a claw curled into it.
- Hollow lofts (a high collar) take `caps="band"`: a fan cap closed the hollow and the head went through the lid.
- Morbius' head turns at most 14° off his chest each way (30° looking down): past that his hair goes into his
  collar. `mb_neck_limit` carries the rest in the chest.
- `arm(side, fwd, out, twist, elbow, wrist)`: at fwd near 90 the "out" angle only spins the arm about itself; to
  sweep a raised arm across or outward, use twist (+ across the body, - outward). A slash written with "out" went
  straight through the other man's head.
- Space first, then touch: between blows the bodies stand an arm's length apart (about 0.75 m root to root for
  these two); a fist travels to the surface and stops. Moves that cross (a slash over a duck, a backhand) pass at
  least a hand's width above or beside the other body: check the hand's world position per frame, not the pose.
- A bite needs a neck to reach: the Lizard has almost none (jaw on the shoulders) and Morbius' brow reaches a
  throat before his mouth does. What worked (v6): the spring knocks the Lizard down sitting (hips 0.75 down, feet
  0.75 forward, neck held 1.2 long, head turned away, right shoulder dropped) and Morbius kneels behind his right
  shoulder. The pose was searched on the models themselves (`blender/arms/probes/solve3.py`: every bone against every mesh, ink shells
  off) and built exactly; guessing angles never got under a few hundred overlaps.
- Holds are easy; the frames between are where things go through. Hands come ON along the surface normal from a
  hand's length out and lift OFF the same way, and ride with the body when it is pulled away (lerp the `surf`
  offset, add the body's travel). Arms reach for their spots through a whole leap (contacts on early) instead of
  swinging down from overhead: claws up by the head went through his own head.
- Whoever would be in the way moves first: the Lizard's arm goes to its place before Morbius' hand reaches past
  it; Spider-Man's first two pairs rise only after Morbius' claw has gone over them. A hand boxed in under someone's
  arm has no clean way in or out: put it ON that arm instead (Morbius pins the Lizard's forearm).
- A flat palm rests on a body only with the wrist bent back (about 60°); straight, the fingers dive in. Search
  clean palm spots on the model (`blender/arms/probes/handspot.py`: palm at each surface point, count overlaps) rather than guess.
- Morbius' collar is 25% wider (`CK = 1.25`) so his hair clears it when his head moves.
- His long hair hides his face from most sides. Before keying a close-up, render one small still per angle
  (`blender/arms/probes/camtry.py`) and pick: the bite reads only from the Lizard's front left. Someone thrown away from the camera
  shows only his back: cut to the far side. Follow a thrown body with a camera target every 2-4 frames taken from
  the baked pose (`bone_world`), or the frame empties between keys.
- A drink: the flask's neck goes through the measured hole of the fist (`hand_hole`), the wrist turns with a
  COPY_ROTATION so the neck points at the mouth, and the camera sits on the side away from the drinking arm, or
  the fist hides the mouth.

### One-take fights (preview v7, December 2026)
- `clash_check.py` now also tests the characters against the set (`SETCLASH`), and prints `TELEPORT` and `SPEED`. Until
  v7 it only tested bodies against bodies, and the Lizard stood inside the lab bench on every frame of v6 unnoticed.
- `Camera.key` works out its focus target BEFORE it places the camera. A focus function that steps the frame resets a
  camera that was already placed, and the shot freezes on one framing.
- Chain moves with `keyed`, `seq` and `carried` so each one starts from where the last one ended.
- Bite without a knock-down: `probes/solve_bite7.py` searched the two models for a standing bite over the left shoulder
  (pose in `shots/v7_bite.json`). Morbius comes up a step behind and upright, then in over the shoulder: straight in
  along his facing went through the coat.
- The Lizard's hand cannot reach his own neck (arm too short, jaw on the shoulders): searched, every pose goes through
  his chest or jaw or stops a quarter of a metre short. Use a sag and two visible marks instead.
- Both bodies of a contact stand on one level: the sand slopes, so take the ground height of one of them for both.
- A fixed yaw and a metre of clear floor keep a tail out of the furniture.

### Putting a new recording on a film the owner already kept (December 16, 2026)

Do not rebuild the shots: a rebuild moves poses and cameras and brings back clashes. Leave the built `.blend` files alone
and bend time (`scripts/arms_warp.py`): each new frame shows the moment of the kept film that belongs to its word.

1. Freeze the old timing (`src/data/arms.v7.timeline.json`), then `python scripts/use_vo.py <recording> --video arms`.
2. `python scripts/arms_warp.py` says how far each beat lands from its word and how fast each stretch runs. It stops with
   an error past 5 frames or outside 0.5x to 1.5x: then that stretch does need its own staging.
3. `make_audio.py` moves the effects the same way; `v4_stills.py` and `clash_check.py` take `shot=<a..g>` and read the
   new recording's frame numbers. A hard cut goes in `CUTS`, so no frame falls between its two sides.
4. Check stills against the kept film's own frames: where the times line up they are the same picture.
5. The shot scripts read the cues they were staged to (`arms.v7.timeline.json`, in `v4common.py`), so a rebuild of a set
   gives the same film; only `arms_warp.py` and the compositor read the new recording's cues.

### A new camera on built sets, without a rebuild (v10, December 16, 2026)

- `probes/cam_dump.py` writes a built set's camera and everyone's head, chest and feet on every frame.
- `scripts/arms_cam.py <dump dir>` pieces each shot's path together from those dumps (`PIECES`: the kept film's framings in
  the middle, the matched joins at both ends), puts the speed limit on it and writes `src/data/arms.camera.json`. It prints
  each shot's speeds and, with `-v`, where every head is in the picture.
- `v4_stills.py ... shot=<id> cam=src/data/arms.camera.json` renders with that camera; `pct=` sets the size, `swell=` grows
  a character through a crossfade.
- v10 is v9's built sets (v7's acting with a join pose at each end of a shot) filmed with v7's path under the limit:
  `out/arms/v10/render_low.sh`. A frame where a prop reaches a body (the flask at his lips) goes in `CUTS` like a hand.

### A bite that reads (v11, December 16, 2026)

- The faces are flat shapes on the head. A mouth pressed onto a shoulder points at the ground and is seen edge-on from
  everywhere, so the teeth are shown BEFORE they go in: the biter comes up behind the shoulder and holds there for a
  third of a second, leaning back, mouth open, face to the camera (`v11_shore.py`, `FANG`), then strikes in three frames.
- Fangs one centimetre wide do not read even in close-up. Morbius has a `"bite"` mouth (`cast_arms.human_face`): the jaw
  dropped, the fangs twice as long. Use it only for a bite.
- The one bitten takes it with his whole body: jaw thrown open, eyes wide, the free claw flung out, the tail lashing,
  and both bodies dip under the weight and sag while it lasts.
- A move shared by two bodies in a searched contact pose (the dip) is added AFTER `seq` has melted each one's moves
  together, the same number on the same frame for both. Added inside one move, it faded in over the melt for one body
  only, and for two frames one was five centimetres inside the other.
- When a contact's timing moves, move its guard in `scripts/arms_warp.py` `CUTS` too (the frame a hand snaps on).

### The gliding camera and the joins (preview v8, December 2026)

- `v4common.Glide` replaces `Camera`. The old one slowed down and sped up again at every key, which is what felt harsh.
  Glide joins the keys at an even speed (the distance by even percents, not metres) and averages the whole path over
  about a second. The ends of a shot stay exactly on their keys, still moving, so a dissolve carries on.
- `v4common.JOIN` holds one camera for each change of place, in metres from a person's feet, used by both shots
  (`join(name, "out"|"in", his place, floor height, set scale)`). The poses held through a join are shared as well
  (`sp_guard`, `sp_watch`, `sp_give`, `lz_give`, `sp_hands`), and `moon_in` hangs the shore's moon in a window.
- Two people in a join need the same gap between them in both sets (`LAB_GAP`; `v8_lab` stops with an error if not).
- Check with `probes/cam_report.py` (speed), then lay both sides of every join next to each other and look.
- The owner kept preview v7, filmed with the older `Camera`, over v8 (`Glide`, soft 8.0) and v9 (`Glide`, soft 5.0, more
  keys, closer). Start a camera from the v7 shot files, not from `Glide`.
- The film to finish is v7: `out/arms/v7/{shore,beach,lab}` plus `out/arms/v6/room` (the room did not change in v7), on the
  owner's recording through `scripts/arms_warp.py` (above; `out/arms/v7voice/render_low.sh` renders it).
- Window panes rendered as grey paper and hid the sky and the moon: leave them out at night.

## The full-quality render (v11, December 17, 2026)

The sets are built "low" for the notes rounds, and the full render does not rebuild them: `v4_stills.py q=final` renders
the same checked files at full size. Measured on a lab frame: 96 samples take about four minutes a frame, 32 samples
about one, and the two pictures differ by at most 9 in 255 (54 dB), so the full render runs at `q=final spp=32`
(about six hours for 950 frames instead of about twenty-three). `resume=1` skips frames already on disk, so a render
that stops carries on when the script is run again. `arms_v4_comp.py --crf 16` for the file that goes to YouTube.

Pompeii (December 20, 2026): 32 samples again (16 looked the same, 47 to 57 dB apart, and saved only a few seconds a
frame); full-size frames took 10 s (street), 10 s (city), 14 s (dawn) and 17 s (night), about six hours for 1,325
frames with the jobs in chunks of 120 frames. `open=START|END` sets where the shutter opens around a frame: a frame
just before someone changes place inside a whip takes `open=END`, the frame after it `open=START`, so the blur never
shows him in both places at once (`out/pompeii/full/render.sh` did this for the four night jumps).

Spider-Man variants (December 27, 2026): cards drawn at `--w 1080`, then 100%, 32 samples, 4 blur steps: 11 s a frame
with the card to itself, 25 to 60 s while other chats render, 19 hours for 1,474 frames. On the lab's gas shot Blender
died three times on the same frame (`VK_ERROR_DEVICE_LOST`): another film held 2.7 of the card's 4 GB. It is the
sharing, not the shot: with the card nearly empty the same frames went through. After the card is lost Blender goes on
SAVING: one copy of the frame before, then black frames, then it dies. So a render that says it is done is checked
frame by frame (all there, none black, none equal to the one before), and the full render is run with
`bash scripts/full_render.sh <cut script> <root> <frames> <sets>`, which waits for room, throws those frames away and
goes on at the first missing one. Ask the owner to let one film render at a time: it is faster for all of them.
Superior Iron Man (December 29, 2026): 8 blur copies instead of 4 (`BLUR = 8` in the film's shot list, read by `cut.py`). At full size 4 show as steps on a fast edge (Thor's helmet wings, flying bits), and 8 took no longer: 5 to 7 s a frame, 2.3 GB of the graphics card.

Superior Iron Man (December 29, 2026): check how sharp the cards will be BEFORE the full render. A card is drawn at most 2400 pixels
large, and that size went to the whole piece of the street the camera sees during the shot, mostly air: in a film whose cameras push
in from wide to a face, 40 of 61 cards had less than 0.8 of the pixels the picture has (Thor's film: 10 of 40). So full-size cards are
drawn with `--w 1080 --tight <folder of the preview's cards>`: the preview says where the person is, only that is drawn (up to 3200
pixels), with the same camera, so it is the same picture to the pixel with three to four times the detail, and a third less to draw.
`card_relief.py <card> 0.8 <the preview's card>` keeps the roundness the owner liked: it is measured in pixels, and without the third
word it gets thinner as the card gets larger. Steps, in order: `scripts/iron_full.sh` (copy it for the next film).
Drawing the cards counts as a render too: five browser tabs held 1.7 of the card's 4 GB and took the other chat's film from 4.2 to 6.7 s
a frame. So it waits its turn as well. `GL=swangle` in front draws a card on the processor, slowly: enough to try one while another film renders.

## The Hal Jordan Short (started December 17, 2026)

The owner picked the Hal Jordan story ("Emerald Twilight") and asked for a test with a stand-in voice
(`scripts/placeholder_vo.py hal`, then `use_vo.py`): `script/hal.json`, `scripts/videos/hal.py`, `src/data/hal.timeline.json`.
Their own recording replaces it later and re-times everything through the cues.

- `blender/hal/cast_hal.py`: Hal (green front, black sides, white gloves, a domino mask drawn under the eyes and brows so
  they still act, a ring for every finger, shown with `act(f, rings=n)`), a Guardian (small, blue, red robe skinned like a
  coat), Tomar-Tu (a beak covers the mouth shapes, a head fin), Kilowog (jaw fins, a brow shelf), Martin Jordan as a ring
  construct, and `parallax()` (the fear creature: parts round one empty, no rig).
- `blender/hal/oa.py`: `build()` makes the Central Power Battery's plaza (three.js axes, metres). The battery stands at
  `BAT`; a ring of obelisks 8.4 m round it passes just behind anyone standing at the origin.
- Look test: `blender -b -P blender/hal/look.py -- out/hal/look <views|all> pct=100 spp=32`.
- A ring construct: build the character in greens, then `constructify(ch)` swaps every lit colour for the same colour
  unlit and the ink for a pale edge. The edge material must cull back faces like the ink does: without it the inverted
  hull drew over the whole body and the man came out white.
- The camera's sensor fits the height (24 mm): a 40 mm lens sees only 19 degrees across a vertical frame. Two people side
  by side need about 28 mm from six metres.
- Which Lanterns he fights in #49 is not in any page we could read (the DC wiki refuses automated reading). Tomar-Tu and
  Kilowog are from memory and need the owner's yes or a source before the scenes are built.

### The scenes: three takes on two sets (first build, December 17, 2026)

Three takes on two sets, every beat from a cue of `src/data/hal.timeline.json`:

| take | set | what happens |
|---|---|---|
| a | `oa` | the hook: Hal tears the ring off a Lantern on his knees |
| b | `coast` | the crater, the city of green light, his father, the Guardian's image, the take-off |
| c | `oa` | he lands, the fight, the battery drained, the thing in the window; the last frame is frame 0 |

```
blender -b -P blender/hal/build.py -- <oa|coast> out/hal/v1 low        # builds <set>.blend, no render
blender -b out/hal/v1/oa.blend -P blender/arms/v4_stills.py -- out/hal/v1/frames/oa 0-180,565-1027 resume=1
blender -b out/hal/v1/coast.blend -P blender/arms/v4_stills.py -- out/hal/v1/frames/coast 172-573 resume=1
blender -b out/hal/v1/oa.blend -P blender/arms/clash_check.py -- 0-180,565-1027
python scripts/make_audio.py --video hal
python scripts/hal_comp.py out/hal/v1/frames out/hal/hal-preview-v1.mp4 --sheet out/hal/v1/sheet.jpg
python scripts/hal_sheet.py <stills dir> <sheet.jpg> [columns]         # a contact sheet of check stills
```

What the first build taught:

- `build.py` prints `VIEW ... out of frame at`: the frames where the one the shot is about (`S["watch"]`) is not in the
  picture. Read it before rendering stills. An empty frame is nearly always a camera key that looks at a point far
  from him: the `Glide` blends the LOOK points of two keys, so keep every look point within a couple of metres of the
  subject and move the camera's position instead.
- A hit lands BEFORE the one who is hit reacts. The first uppercut missed by 0.7 m because Kilowog's head was already
  snapping back on the frame the fist arrived. Key the reaction to start one frame after the contact is fully on.
- A tall man is hit on the jaw by bringing the jaw down to the fist: his own missed swing carries him over.
- Oa's obelisks stand at (±2.17, 0.89) and (±5.94, 3.06). A camera south of y = 0.9 looks through them: keep it
  inside the ring, or between x = -1.6 and 1.6.
- A body that falls along the screen needs four metres of width. Turn him as he staggers so he falls away from the
  camera, and pan after him.
- The battery's window at emission 2.2 fills a close shot with pale mint; 1.25 keeps it green. Its light is 5000 W
  in the shots (16000 W washed the plaza).
- Things made of ring light are named `glow-*` (the set check leaves them alone) and come out of a ring along a beam
  and go back into it: `halcommon.beam`, `halcommon.fist`. Towers rise by a z scale on a root on the ground.
- The join pose lives in one place (`halcommon.ring_look`), used by both takes of the join.
- A grip that passes the check is set the way six arms set it: the target is `surf(...)` ON the limb with `off=0.075`
  and no extra standoff, and the hand keeps the `grip` shape. A looser hand does worse: the IK points the hand AT the
  target, so straight fingers go into the arm. A hand that pushes is a fist; a hand laid on a shoulder comes on from
  the side with the fingers curled back a little (`c=-0.12`).
- The check must skip parts hidden on that frame (`_parts` in `v4common.py` does now): Blender leaves a hidden ring
  where it was last shown, and it counted as a hit for forty frames.
- A caption sits at 0.745 of the height. When the camera looks up at something over a character's head, his face ends
  up exactly there: tilt until he is out of the frame, or keep his face above the middle.
- Re-render only what changed: `v4_stills.py` takes a frame range and overwrites those files, then `hal_comp.py` again.
  A camera key moves the frames up to three `soft` widths (15 frames) either side of it.

### Better models, and constructs that are seen being made (preview v2, December 17, 2026)

The owner sent back v1: "the animations of creating the constructs could be better", "the animations are bad",
"we need better 3D and blender models". What was built for it, and what it taught.

- **A thing made by a power draws itself.** `cast_hal.light_mat(group, color, period, lead)` is one material for
  every construct: below a world height (a Value node named `Build`) it is solid light, for `lead` metres above it
  only a lattice of pale lines stands, and a hot edge rides the top of the solid. `cast_hal.build_key(group, f, h)`
  keys that height. A city: each tower's height starts later the farther it stands from where the beam landed
  (`coast.city()` gives the distance), and the streets are the same idea with a radius. Never a z scale from zero.
- **A person made of light** is the same character with every material swapped (`constructify(ch, group)`), drawn
  from the feet up with the same `Build` height. Call it once, in the character's own `__init__`; the group is then
  his name.
- **A copy of a body part as a construct**: `halcommon.light_copy(name, parts, frame, anchor, group, k)` takes the
  real hand as it stands on one frame and makes it a light mesh seven times the size. A fist of light is then HIS
  fist, with fingers and a thumb, and not a lump.
- **AgX turns a bright green emission pale mint.** Keep emission near 1 with a saturated colour (`#12C24E`,
  strength about 1.25). To make something glow, darken what is round it; never raise the strength.
- **A rim light in the toon shader**: set `cast3d.RIM = (colour, world direction, strength)` before the cast is
  built. On Oa it is the battery behind them (a green edge on every body); in the crater, the pale sky.
- **A hero is not a tube figure**: `build_up` (shoulder caps wider than the arm, chest and belly lines), `hero_hair`
  (locks swept one way), wider shoulders than hips by almost three to one, a squarer head. A sausage for a chin
  reads as a balloon: change the head's sections.
- **A place has things in it at three distances.** Oa: riser lights, fins and bolts on the battery (near), a
  colonnade (middle), towers with lit windows, a planet (far). The crater: footings where each tower stood, cracks,
  wrecked cars, ruins with floors and bars, ridges and sea.
- **A hand on a shoulder is seen from the camera's side**: the NEAR hand on the outside of the NEAR shoulder cap, the
  target pushed 0.16 towards the other man's own shoulder before `surf()`. The far hand on the far shoulder draws
  over the jaw however exact it is in 3D.
- **A blow shows the face of the one who takes it**: the camera goes past the hitter's shoulder. A side view puts the
  big man's own shoulder over his face.
- In `_G`, `g.step(x, edge, soft)` wants a number for `edge`: subtract the socket from `x` and step at 0.

### The rework after the six-arms numbers (preview v3, December 18, 2026)

The owner's note is in `lessons.md` and `CLAUDE.md`. What the rebuild taught:

- **The hook is the hero alone, big, already moving.** The first try put the camera ahead of the man he chases: the
  wrong man filled frame 0 and Hal was hidden behind him. The one who flees flies OUT of frame, behind the camera; the
  camera is beside and ahead of Hal, level with him. A shield of light in front of a fist is a wall in front of a
  face: nothing made of light stands between the lens and the hero in a close shot.
- **A chase that loops is one clock.** `tt = f` in the hook and `f - C1` at the end of the last take; the hips of both
  men are functions of `tt` (`hal_hip`, `tm_hip`), so the last frame IS the first. Give every stop a braking distance
  (`0.5 * speed * frames`) and work the gap between the two men out from it (`GAP`), or somebody's speed jumps.
- **A giant hand that holds a man** is the hero's own hand copied on the frame he throws it (`light_copy`), turned so
  the palm is at the man's back and the fingers round his body, small enough that his head and one arm come out of
  the top (7.5 times, not 11). Work the turn out from the hand's own bones (`yl`, `nl` in `shot_oa.py`), do not guess
  angles. It cannot close, so it DRAWS itself round him from below while he rears up in it.
- **A change of place the story makes**: he crouches, pushes off and goes straight up, faster and faster
  (`0.5 * a * t * t`), with the camera over his head looking down, riding with him and closing on him
  (`JOIN["bc"]`); the next take opens on the same picture over the other place, he tops out and drops away from the
  lens. Key the camera's look point on where he really is on that frame (`fall_z(f)`), or he is out of frame for half
  a second.
- **One framing for a fight** is square on from the front, about three metres back, drifting; the one push-in is a
  lens change on the blow. Whoever fires a beam stands to the SIDE of the frame, so the beam crosses it: a beam that
  comes from behind a shield is hidden by the shield.
- **Green is the power's colour only.** City windows amber, floor inlays and lamps cold blue, sky indigo, the battery
  a dark emerald with one bright window. Green men on a pale green battery under green light do not read.
- **Ring light under AgX**: its lattice lines and edges at about (0.14, 0.8, 0.32); anything near 1.2 in green with
  red and blue at 0.5 turns white.
- **`beam()` keys only while it is open**: when it opens again long after, key it shut on the frame before, or it
  grows for the whole gap (a rod of light across the landing, 600 frames after the hook's beam).
- **Kneeling on a step** needs the body lifted about 0.14: toes and shins sink into it otherwise (the ground is left
  out of the set check, a step is not).
- **The real sky** is `kit.hdri_sky(..., path=<file>)` with a file already on the owner's disk; it lights at about
  half of what the camera sees. Fill suns `shadow=False`. `kit.S["steady"]` gives 16 samples, 4 blur steps.
- `blender/hal/dbg.py` looks at one frame of a built .blend from any camera, with an object turned or moved: use it
  to choose a framing or a turn before rebuilding. `build.py ... try=key=v,v,v` hands numbers to the shot script.

### No snapping (the owner's note on preview v3, December 18, 2026)

"There is a picture of his hand at its initial state and at its final state and you just show them." What made it so,
and what stops it:

- **`armkeys` eased with `back`**, which starts at full speed: a move of five frames was over in two. A film now sets
  `cast3d.ARM_EASE` (Hal: `halcommon.settle`, slow out, fast through the middle, a little past and back). For keys
  with their own ease use `halcommon.armseq` / `kf`: `(frame, value, ease)`, the ease INTO that key.
- **A blow has five parts, each with frames of its own**: the wind-up (five or six frames: the fist AND the shoulder
  go back, the other arm comes forward), the strike (`strike`, faster and faster, it stops on the contact), the
  contact held two frames (the IK target stays at 1), the follow-through (six to eight frames), the recovery (ten or
  more). The legs and the twist of the chest drive it; the head of the one who is hit goes back AFTER the hold.
- **`seq()` melts of three to five frames are jumps.** Eight or more, except onto an impact (a landing).
- **Key lists out of order jump on one frame** (a hand "snaps" down). `keyed()` prints `KEYS OUT OF ORDER` now and
  `kf()` refuses them: grep the build log for it. Three were found in v3.
- **A step change in a pose argument is a one-frame jump too** (`step=-0.3 if f < X else 0.25` in `stand`): key it.
- **Too much in a second.** Landing, pointing, a charge, a swing, a duck and an uppercut in 32 frames cannot be
  animated, only shown. Cut an action (the pointing went) or start one earlier (the big man is already running while
  Hal drops), so each has ten frames or more.
- **A take-off is twenty frames, not six**: the hand comes down (ten), the knees bend and the eyes go up (ten, and a
  hold), the push, and a climb at 0.04 m a frame a frame. The camera that rides it gets a key on EVERY frame
  (`join()`), and `Glide(..., rigid=[(first, last)])` there: averaged, a camera riding a man who speeds up runs
  0.7 m off him, and the two sides of the join are different sizes.
- **`beam()` flattens its ends.** A limb's domed end, stretched to the beam's length, reached a metre back behind the
  fist: that was "the light flows from behind his hand". A beam starts thin at the ring's face (`r0`,
  `halcommon.ring_at`), and the camera is on the RING hand's side when he fires.
- **The camera in a place**: one side of him, one slow move for each thing that happens, the look point always on him
  (a look point out in the scenery drops him out of frame on the way back). Check a frame in the MIDDLE of every move.
- The teleport check divides by the rig's scale: something shrinking into a ring is flagged falsely. A hand in a part
  of a light-figure that is already undrawn is flagged too: time the reach to arrive after that part has gone.

### One thing per line (preview v5, December 18, 2026)

The owner on v4: "from 0:17 it still feels fast I didnt understand what's going on every scene needs to be understood
well". What v5 changed, as a method:

- Write the action list from the voice: one line of the voice gets ONE action. If two want the same line, one is cut.
  v4 had a shield, a beam on it, a splash, a landing wave and two punches inside "beat them, the lantern they sent";
  v5 has one punch on "beat" and one fist of light on "sent".
- One framing per action, held until the action is over. The camera makes its one move, then the next line.
- A blow that reads: a straight punch up onto the chin of a man who is standing up, his own fist still raised.
  An uppercut under the chin of a man who leans in cannot be seen and puts fingers in his face.
- The one who is hit is moved by it (pushed back a step, then down) and is out of the way before the next man acts.
- A take-off: he turns to the camera, looks up first, bends, then pushes. The join camera rides in FRONT of him, a
  little above, on his ring side, so both sides of the join show his face and fist against the sky.
- A landing is soft (ease into the floor), with no wave or flash: nothing in the story makes one.
- A thing made of light (the Guardian's image, the fist) draws itself from one end to the other and is undrawn the
  same way; it is scaled to zero only on frames where nothing of it is drawn.
- A character who is gone is gone a frame BEFORE his last frame of fading (scale 0), or a reaching hand is "inside" him.
- Before the preview: a sheet of every eighth frame, and one short sentence per second of film. More than one
  sentence means too much is happening.

### Light for depth (preview v5)

The owner on v4: "lighting and depth and shading 3d of Oa is bad and in the whole video it could be better and make
cinematic". What worked:

- The set is darker and less saturated than the people. Oa's battery and floor went from mid green to near-black
  green and slate; the only bright things behind the cast are the battery's window and the sky.
- One key with a direction: a low, warm sun from the side (`oa.build(L)` key `(-0.85, -0.5, -0.2)`), so every body
  has a lit side and a dark side. In the crater the sun is low AHEAD of Hal (`coast.SUN`), never behind the camera:
  a sun behind the camera flattens everything.
- A cool fill at a tenth of the key, casting no shadow. A rim spot from behind (`plaza-rim`) and a stronger toon rim
  (`G.C.RIM`, 0.7 to 0.85) cut every character out of the background.
- Haze with a colour (blue-green on Oa, warm dust in the crater) fades the far things.
- The grade is in the compose step (`scripts/hal_comp.py grade`): a soft glow on the brights, a gentle S of
  contrast, cool shadows and warm lights, a vignette. Look at stills WITH the grade (`scripts/hal_graded.py`).
- Try light values without editing the set: `try=l_key=...`, `l_keyk`, `l_fill`, `l_rim`, `l_up`, `l_haze`.

### Distinct models

The owner: "make models different and distinct not him and his father looking the same". Hal's father was Hal's
model with a cap. He is now a head shorter and stockier, with a wider head, slicked hair, a moustache and a fur
collar (`cast_hal.Martin`). A shorter man's hand on a taller man's shoulder needs its target moved out
(`capoff`), or his fingers go into the chest.

### The seven tools the owner asked us to use (December 18, 2026)

"Use these": Lemo-Opuscar, Manim, pixelfx, librosa, Video ShotCraft, Blender MCP, React Three Rapier. What each is
for here, and where it lives. The three skill repos are fetched (not in git) under `histroic-shorts/out/tools/`;
fetch them again with `git clone --depth 1` if that folder is gone.

| Tool | Where | What we use it for |
|---|---|---|
| librosa (`pip`, installed) | `scripts/beat_check.py --video <id>` | After every mix: how far each hard hit (punch, landing, take-off) is from the music's grid, and the tempo near the plan's that fits best. Set `bpm` in `scripts/videos/<id>.py`, remix. Run it again after a new recording. Its own beat tracking of a mix with a voice on top is unreliable (it heard 129 bpm in an 88 bpm mix): trust the grid numbers, not the "heard" ones. |
| Lemo-Opuscar (`out/tools/lemo-opuscar`, 99 film styles) | `DIRECTOR.md`, `TECHNIQUE.md`, `styles/<name>/STYLE.md` | A style's `STYLE.md` when a Short needs a look of its own ("each video must look different"): `comic-history`, `manga-panels`, `halftone-dossier`, `pop-art`, `cel-anime-80s`, `scifi-toon`, `countdown` (rankings), `telestrator` (a fight explained). Its director's checks: the subject fills a third of the frame height at key moments, two real near-silences before the turn, a held breath, 0.2 s strips of every key action. Its docs are CC BY-NC: read and follow them, never copy them into this repo. Films made with it are ours. |
| Manim (`pip`, installed, tested) | `python -m manim` | Number pictures for ranking and comparison Shorts: bars that grow, counters, a bracket. Render with a transparent background and lay it over the Blender frames in the compose step. |
| Video ShotCraft (Remotion shot recipes; in the plugin directory, the owner installs it from the card) | Remotion project in `histroic-shorts/` | Title cards, countdown numbers and "versus" cards for rankings and comparisons. Its guide is in Chinese. |
| pixelfx (`out/tools/pixelfx`, 244 pixel-art effects, Node only) | `node tools/list.mjs <words>`, `node tools/render.mjs <effect>` | Pixel art at about 128 pixels: it does NOT match the toon 3D look, so not over a Blender shot. For a Short made in pixel art on purpose (an 8-bit fight), or game-style hit sparks in a 2D Short. |
| Blender MCP (`uvx mcp-for-blender`) | the owner runs `uvx mcp-for-blender setup` once and restarts the app | A live Blender the agent can see, and its asset libraries (Poly Haven, Poly Pizza, Sketchfab) for real models. Set `DISABLE_TELEMETRY=true`. A download still needs the owner's yes. Our renders stay headless scripts. |
| React Three Rapier (in `package.json`, installed, unused) | three.js / Remotion scenes only | Physics for debris and thrown things in a three.js scene. Blender shots use Blender's own rigid bodies, baked, for the same job. |

### Preview v6: the words match the picture (December 18, 2026)

- The script is draft 3 (`script/hal.v3.json`), longer and plainer; the cues in `scripts/videos/hal.py` map the
  shots' moments onto its words. New cues: `proud` (his father starts to say it) and `cityout` ("and the city went
  with it": the towers, the streets and their light go out THERE, after the father).
- `scripts/hal_probe.py` tries framings on a built set without a rebuild: one still per
  `name:frame:px,py,pz:lx,ly,lz:lens` (a name that starts with `c` takes crater coordinates). Use it before
  touching camera keys; a rebuild per guess costs two minutes. The Glide smooths, so a key is not reached on its
  own frame: hold a framing with two keys.
- The frame is 13.5 mm wide (sensor 24 high, fit vertical): half the width is `atan(6.75 / lens)`, so a 24 mm lens
  sees 16 degrees each side, not 23. Two men side by side need to be inside that.
- The fight is seen from the side with Hal's face three-quarters to us; going behind the big man's shoulder put
  his back over everything, and a pillar in the lens.
- The rings (`cast_hal.rings`): a near-black band, a flat dark seat narrower than the finger and a green face that
  stands clear of it. `limb()` domes its ends, and a domed seat swallowed the face. The flare on a fist full of
  rings is a small heart on the ring's face (`r=0.014`), not a ball as big as the fist.
- `cast3d.SHEEN = (strength, roughness, part names)`: a band of white highlight on the limbs. Not on the chest
  (a pale smear over the lantern), and plain white, never the light's own colour (a flare burned the chest out).
- Blender MCP: `uvx mcp-for-blender setup` was run on December 18, 2026 (with `PYTHONIOENCODING=utf-8`, or it
  crashes printing a tick). It wrote entries for every app it found (Claude Desktop, Claude Code, Cursor, VS Code,
  Windsurf, Antigravity), telemetry is off in the two Claude entries, and the addon is enabled in Blender 5.3. It
  talks to a Blender that is OPEN; headless builds and renders do not use it. Asset downloads and anything paid
  (generation, cloud render) still need the owner's yes.

### Preview v7: beams out of the ring, one-take fight, strings (December 18, 2026)

- `shot_coast.py`: `ring_n()` is the way the ring's face looks; the city beam (`build`) runs along it, so it always
  leaves the ring. `A_AIM0` to `A_AIM1` is the arm raised from the bowl's floor to over the far side. `draw` is the
  second beam, for his father, on between `B2` and `DAD1`. The build prints `RINGAIM`: how far the beam is off the
  ring's face. Try an arm on the built set first (set the pose bones on one frame and print), it is cheaper than a
  rebuild.
- `shot_oa.py`: `t_hit` carries the man on the step off along `_d` at `TV` metres a frame for `TL_S` metres; the fist
  of light follows his chest. `string()` makes the three threads; `A_PUP` is the hung pose. `S.get("cam_*")` framings
  can be tried with `try=`.
- A zigzag drawn as one polygon is filled in flat by the decal's triangulation: draw each point as its own triangle
  (the `fangs` mouth in `cast_hal.Hal`).
- `cast3d.RAMP` (set in `halcommon.py`) replaces the banded light-to-shade ramp for one film.
- `oa.py`: stone is plum, the city's lamps amber, the battery's body gunmetal; the battery's lamp is 500 W in the shot
  (`bat`), or the floor goes green.
