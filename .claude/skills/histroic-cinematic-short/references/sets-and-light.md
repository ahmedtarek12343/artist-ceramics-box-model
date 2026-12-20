# Sets and light

The owner's notes that shaped this: the old city "is close to Batman, it's not good", and the scenery and lighting
"could be better like the reference". The fix was daylight, colour and modelled detail.

## The stage

`CineStage` (`src/comic3d/CineStage.tsx`) with `look="lit"` gives physically based light, ambient occlusion, depth of
field, bloom and filmic tone mapping. Useful props:

| Prop | Use |
|---|---|
| `camera` | `{ position, lookAt, fov, roll }` |
| `sky`, `fog: [near, far]`, `fogColor` | fog the colour of the horizon gives distance |
| `exposure`, `saturation`, `contrast` | the city uses saturation 1.2, contrast 0.3 |
| `bloom`, `bloomRadius` | only bright emissive things should bloom |
| `lens` | `{ focus, blur, k, far }` depth of field |
| `cardLight` | `{ tint, key, rim }` the light on the flat characters, so they match the scene |
| `shake`, `punch`, `overscan` | impacts |

Wrap characters in `<Casts>` so they cast real shadows. `Flare` is a glow sprite for lamps and the sun. `SkyEnv`
gives surfaces something to reflect.

## Daylight that reads

- One hard sun plus a soft sky fill. Sun about 4.8, sky and reflections about 0.55 to 0.6. A strong fill flattens
  everything and looks hazy.
- The sun is a `<directionalLight castShadow>` written as JSX with a ref, and a `useFrame` that sets its target. A
  light created in code and added with `<primitive>` cast no shadows.
- Keep the shadow box small and centred on the cast (`focus`, `shadow`) for crisp shadows; hold it still within a
  shot.
- A deep blue sky with a few soft clouds that fade toward the top. A sky full of cloud turns grey.

Three times of day from the same assets:

| Time | Sky fill | Sun | Feel |
|---|---|---|---|
| day | cool blue over warm ground | high, warm white, strong | saturated, long hard shadows |
| dawn | lilac over slate | low and behind the subject, orange, with a flare | backlit, rim-lit |
| night | deep blue over near-black | dim cool moon | lit windows and lamps glow and bloom |

## Building a detailed city cheaply

`src/scenes/nycSets.tsx` builds the whole static city into five merged meshes (matte, gloss, glass, lit windows,
glow) with vertex colours, cached once. That keeps a frame under ten seconds on a machine without a GPU.

- Near buildings get every window modelled: surround, pane, glazing bars, sill, blinds, plus cornices, shopfronts,
  awnings and fire escapes. Far towers use cheap glass strips and floor bands.
- Saturated wall colours: brick red, teal, cream, ochre. Glass is blue and metallic so it reflects the sky.
- The street has lane paint, crossings, lamps, trees, hydrants and traffic lights, with cars moving.
- The rooftop where the cast stands has things to frame against and cast shadows: a water tank, a stair hut, vents,
  AC units with spinning fans, a skylight, a billboard, puddles, pigeons that take off on a cue.

Props of `NYC`: `frame`, `time`, `focus`, `shadow`, `t0` (traffic start), `scare` (pigeons take off), `birds`.

## Interiors

`Lab` in `src/scenes/suitsSets.tsx` has a `rich` option: high windows with sky and light shafts, pale panelled walls
with a colour stripe and hazard band, a glossy tiled floor, a pipe run with a valve, a server rack with blinking
lights, shelves of glowing flasks, hanging lamps, floor cables. An interior needs a visible light source (a window, a
lamp) and a few saturated props, or it reads as a grey box.

## Mistakes already made

- Decorative dark ellipses on the ground read as blob shadows. Keep stains faint.
- Flat dark panels on machines read as black screens. Use slats or grilles.
- A sign lit only by a side sun goes unreadable. Give sign faces their own unlit texture.
- In 9:16 the view is narrow. Dressing far off to the side is never on screen; keep it near the centre line or far
  away, and keep the camera's path clear of geometry.

## Closed on every side (the owner, December 20, 2026: "The roofs are standing on nothing")

- Before a set piece is used, look at it from the front, the back and both ends (`blender/pompeii/look.py ... roofs`): a
  roof has two slopes, a ridge, gable walls up to it and something under the eaves.
- Daylight in Blender: a blue sky with white clouds (the Poly Haven sky already on disk), one hard warm sun, a soft cool fill
  from the other side at about a fifth of it, no haze volume in a street. Ash and smoke by day are brown-grey, never black.
- Hot ash is GREY; only its cracks glow. Lit warm all over it reads as flesh.
