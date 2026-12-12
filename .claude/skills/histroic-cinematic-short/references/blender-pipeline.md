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
