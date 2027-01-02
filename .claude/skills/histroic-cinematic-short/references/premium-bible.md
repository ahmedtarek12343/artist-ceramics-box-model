# Premium Blender animation bible (the owner's guide, December 21, 2026)

Sent with: "lets practise with the look and the 3d and camera and stuff cause i want a change", "follow this for the doom video and
lets see make a 5 sec test or something and images so i see the models". It is the look from the Doom Short on, in the owner's own words below.

What changes against the films before it (Drake, Pompeii, Hal):
- No ink outlines and no flat toon bands: sculpted models (`blender/looktest/sculpt.py`, painted by `mats.py`), Principled materials, AgX, real key, fill and rim light.
- No tube limbs or egg heads ("Avoid ... Roblox aesthetics, primitive-shaped humans"): a new character is sculpted, then hung on the same rig.
- 24 to 85 mm lenses by shot size, one rig for the camera (`blender/doom/cam.py`): every move has a start, an end, a target and an easing.

What stays, because the owner said so before and this guide does not take it back: no white flashes ("Light-flash transitions" only as light that has
a source in the story), no whooshes, one place is one take, contact is real, nothing phases, no gore, captions off faces, a new palette for every film.

## The owner again, the same evening, after Drake preview v2

"i want a new look for our next video i want cinematic scenes with better lighting and 3D and i want the models to change i dont like them
now i want them lighter but to also like look better than this and most importantly our storytelling and transitions and stuff we need to
make those so much better as well". And: "keep in ur freaking head that this a toy models that we made from scratch and we can do whatever
we want with them cause we made them and they are fan made".

- **Lighter**, read as lighter to build and render: the first test models (`blender/looktest/cast.py`) had 313,000 and 510,000 points each.
  `sculpt.mesh(keep=0.14)` now thins every piece to about a seventh of its faces and carries the paint over; Doom has 106,000, and a
  full-size frame of him on his set takes 7 to 9 seconds at 32 samples. If they meant lighter in colour, they have not said so yet: ask.
- **The cast is ours**: fan-made toy models built from scratch. Build the character the video is about (Doom is Doom), never a stand-in
  with another name, and change them as asked.
- **Doom** (`blender/doom/cast_doom.py`): an iron mask with eye slots, a grille and rivets, real eyes behind it on empties (they act: lids,
  look), a green hood, cowl, cape and a STRAIGHT tunic to the knee (a flared short one read as a dress), gold clasps, plate arms and legs.
  The head is sculpted at its plain size and made 1.22 times bigger from the neck (`big`). The cape hangs BEHIND the arms.
  Still rigid: the cape, the tunic's skirt and the hood do not bend yet; they must before he walks or raises an arm high.
- **His set** (`blender/doom/castle.py`): Castle Doom's open terrace in snow at nightfall. Blue-violet stone, crimson cloth, amber fire;
  green is his alone. The moon stands in the arch over a low throne, but its LIGHT comes from the side and steeper (`LIGHT`): through the
  arch the throne's shadow fell on whoever stood on the carpet, and from straight behind the back wall shaded the whole terrace.
  A warm spot stands in for the near brazier and is gathered on him, so the walls stay cool behind him. A flame's base colour is black, or
  its own lamp lights it white. Far fires cast no shadows ("Shadow buffer full").
- Look pictures: `blender -b -P blender/doom/pics.py -- out/doom/look1 100 "" 32`, then `python blender/doom/graded.py out/doom/look1`
  (Blender's Python has no PIL, so the film's grade goes on afterwards).
- Storytelling and transitions: every change of place is planned as a shot list first (section 12, step 2) with its transition named, before
  anything is built.

## The owner on the look pictures (December 21, 2026): yes to the look, then the hook as a test

"it looks cool ngl we can test with it continue with the script first 5 seconds test focus on the models animations they need to be
flawless and also the camera moves". So the look stays, and what is judged next is the acting and the camera.

The hook test (`blender/doom/hook.py`, "Thanos said no to Doctor Doom in Secret Wars, and Doom finished him in one move."):

- **One place, one take, four framings**, every beat from a cue: over Doom's shoulder at Thanos saying no; along the two of them and up
  over Thanos's shoulder onto Doom's mask (he looks UP at the taller man: from in front, Thanos stands in the way, and from the side the
  hood hides the mask); out to the side for both, the hand going up; down to where Thanos will land, so he comes down at the lens and
  Doom is revealed behind him. The camera is `blender/doom/cam.py` (`F` framings, `Whip`): it lands, holds, travels.
- **Thanos** (`cast_doom.thanos`): 2.5 m against Doom's 2.0, twice as wide, purple with a chin in ridges, a gold helmet with a crest, a gold
  breastplate with shoulders, gauntlets and boots over dark blue. His brows are their own pieces, his lids close, his jaw opens (`jaw`).
- **Contact is solved, not posed**: the spot on Thanos's breastplate is found on the model (a ray), an empty there rides his trunk, Doom's
  forearm has an IK constraint to it, and the wrist's bend is the one that keeps every knuckle and fingertip just off the metal on every
  frame the hand is there (`WRIST`). The arm's own pose must already point at the spot, or the hand drops through him when the IK lets go.
- **A man who goes down like a tree** turns over his heels faster and faster; the floor is found under him frame by frame (`lowest`) and
  lifts him exactly as much as his back would sink. His arms go slack and trail: thrown forward, they read as a punch at Doom.
- **Doom never draws his arm back**: his forearm goes through his own cape. The hand goes up beside his head, elbow out, and comes down.
  His tunic's skirt bends with his thighs (`rig.skin`), his cape hangs between chest and hips (`drape`).
- **The check that found all of that**: `hook.py ... "" 0-156/2` measures every second frame (bodies through bodies, hands through their own
  body, Thanos through the floor). It must print `CLASH total: 0 frames`. Reading the picture sheet did not show one of these faults.
- A gesture has to be IN the framing: Thanos's hand cut the air outside the picture until the framing was aimed between his face and his hand.

## The owner on hook test v1 (December 22, 2026)

"doom eyes are weird also i want them to glow and shouldnt doom be wearing white for this or idk also can u send script i wanna revise".

- **His eyes are light.** The whole eyeball glows (`cast_doom.doom(glow=...)`), and his lids are plain black that takes no light, so
  narrowing his eyes is a slit of light closing in the mask. Painted lids caught the fire and read as an orange lump over half the eye.
- **Secret Wars is God Emperor Doom: white.** `cast_doom.doom(white_=True)`: the same costume in white cloth with a gold belt. A character
  wears what he wore in the story the line is about; check the comic's costume before the model is built, do not wait to be asked.
- They revise the script themselves when they ask for it: send it in one copyable block and build nothing past the hook until it is back.

## Hook test v3: the five faults of v2, fixed on the owner's "fix them" (December 22, 2026)

- **White cloth by a fire washes out**: the cloth is painted light grey (`doom-white`), which the light makes white. Turn the paint down, not the key light: Thanos needs it.
- **A close-up is acted, or it is a still**: Doom is not even looking at Thanos; at the "no" his head comes round and his chin goes up,
  his eyes narrow, and his open hand rises into the picture with its light on the mask. The camera pushes in the whole time.
- **A side view of two people is square to them and far enough for the bigger one** (a 20 mm lens at 3.35 m for a man of 2.5 m): both
  whole, the hand in the gap between them. From nearer, or from one man's side, his back fills the frame. The man who is hit pulls his
  near arm back, so it does not hide where the hand lands.
- **His power is a green light in his palm** (a point light with no shadow, in front of the palm on the other man's side): it is what
  makes a small hand read at phone size, and it lights what it comes near. Low before the hit: it is a light, never a flash.
- **A fall you can watch**: it starts while the hand is still on him and takes over a second (`** 1.6`, not `** 2.2`).
- **Cloth swings** (`cast_doom.sway` + the `CLOTH` loop in `hook.py`): two shape keys carry the free edge sideways and back; a point of
  that edge is followed on a spring, and how far it trails is the key's value, with a little of the wind the snow falls on. Forward is
  capped (that way are his legs).


## The owner on the people's first look (December 22, 2026): a body is built like a person

On the look sheet of Sue, Johnny, Cyclops and Strange, with a picture of a plain artist's figure (kept in
`histroic-shorts/out/ref/body-structure-ref.png`): "i wan the strucutre like that bro cause what u made looks weird", then, on the
chests: "males have boobs dawg". What was weird: a head a sixth of the height, no neck, a trunk like a slab with square shoulders,
arms and legs that were plain tubes, a doll's joint at the waist, the hips and the knees. So, for every person who is not in armour
(`blender/doom/people.py`, `Person.body`):

- **Proportions off the figure, not off a cartoon**: about seven heads tall (`heads=7.2`; the figure is nearly eight, ours keep a
  slightly bigger head for the face), legs half the height (`hip=0.53`), a neck you can see between the chin and the shoulders
  (`lift`), elbows at the waist, wrists at the crotch, fingertips at mid thigh.
- **A trunk from cross-sections** (`loft`, the rows `MAN` and `WOMAN`): hips as wide as the chest, the waist a sixth narrower,
  the shoulders with the arms on half as wide again as the waist, and the shoulder line sloping down from the neck.
- **One piece from the neck to the boots**, skinned to the bones (`bind`: chest, spine, hips, thighs, shins, bends that keep their
  thickness): no seams at the waist, the hips or the knees. An arm is one piece from the shoulder to the glove. At the shoulder the
  trunk ends in a ball on the joint and the arm starts with a slightly bigger one on the same joint, so the outline holds in any pose.
- **Limbs taper**: a biceps, a forearm that thins to the wrist, a thigh with its inside filled so the legs meet at the top, a calf,
  an ankle. The same thickness on both sides of every joint.
- **A man's chest is flat.** No rounds on it at all: two soft mounds on a man read as breasts however small they are. Only a woman's
  body gets them.
- What is worn over the suit and must bend (trunks) is a thin shell of the same body, bound the same way; a colour edge painted on
  a thinned mesh comes out ragged, so paint only where a belt hides the edge.
- **The hips are smooth** (the owner, the same day, with a picture of them in `histroic-shorts/out/ref/hips-ref.png`: "make this part
  smooth as well it looks weird"): nothing stands out in front, the trunk runs into the thighs through one wide round (a blend of
  7 cm, with the hips and the tops of the thighs made that much narrower first), and the legs part under a smooth arch.
- **The hips are narrower than the chest** (the owner, on the smooth hips: "the are big bro the hips"). Measured on the finished
  body, as half widths on a figure of 1.80 m: chest 0.17, waist 0.145, hips 0.16 on a man; 0.135, 0.115, 0.16 on a woman. They had
  come out at 0.19 because a round blend adds a centimetre and a half to every side it joins: measure the mesh, never trust the
  numbers the clay was given. The seat stays close to the back too.
- A kneecap and the point of the elbow are there, small. Hair is one swept shape with fine comb lines, never a row of fat locks.
- **A new body is bent before it is shown** (`look_people.py ... bend`: a stride, one knee down, an arm out with the waist turned, a
  bow): a skin that looks right standing can pinch at the hip or the knee.
- Doom and Thanos are armour and stay as they were.

## The rest of the Doom Short: five takes, and what building them taught (December 22, 2026)

The owner said yes to the four people ("Yes, build scenes"), so the film after the hook was built as a whole low-quality preview.
How it is put together, so the next Short starts from it:

- **One script per take, one place per take**, each with its shot list as its first comment: `blender/doom/hook.py` (kept as the
  owner saw it) with `take_hook_out.py` for its last frames, then `take_planet.py`, `take_family.py`, `take_wall.py`, `take_end.py`.
  What they share is in `dcommon.py`: the cues, faces (`looks`), cloth that swings (`cloth`), a pose between two poses (`mix`), a body
  lifted or tipped (`shift`, `tilt`), fire (`fire_on`, `burn`), a body that comes apart (`dissolve`), the terrace turning from night to
  day and back (`daylight`), the close-up of the mask (`mask_cam`), and the end of every take (`finish`: the measured check, check
  stills, the saved take). `scripts/doom_comp.py` joins them; the sound is `scripts/videos/doomfeats.py` and `script/doomfeats-sfx.json`.
- **Every change of place is named, and is a move of the camera in both takes.** Each take runs four frames past its ends
  (`dcommon.JOIN`) and the composer mixes the two over those frames. The joins: up into the night sky and down out of the dark onto
  the two Earths; in to Doom's mask in space and back from the same mask on his terrace (`dcommon.MASK`: the same size, the same
  pose, only the world changes), twice; off along the day sky and out of the same sky onto the wall.
- **The loop is read from the first take, never rebuilt by eye.** The last take's last frame takes its camera, lens, focus and the
  fire light's aim from the saved hook (`out/doom/test3/hook.blend`, frame 0) and Doom's pose from `hook.py`'s own frame-0 numbers.
  The end is the hook's first picture with nobody standing there.
- **Light that is too strong goes white.** Under AgX a fire, a beam or a glow with an emission much over 1 loses its colour: flames
  are 1.15 with deep colours, a beam under 1, a body's own glow about 0.5. A lamp in an open hand of 13 to 25 watts is enough: 30 and
  over turns a white costume green. The sun on the terrace is 4.2: at 5.5 the white hood went blank in the close-up.
- **`kit.sky` has two skies**: one for the light and one, with the clouds, for the camera. Whatever changes the sky (day and night)
  has to change both, or the light turns to day under a night sky.
- **A hand comes down onto a hand.** The spot a wrist is brought to is found by measuring (the clash check, moved out until nothing
  passes through), and the spot itself is keyed to come in from above and leave upward. Brought in straight, the glove went through
  the palm on the way.
- **A wall is a backdrop.** Thirty metres behind a fight and bright orange, the Shield read as a brick house with a face. It stands
  75 metres off, 54 high, a duller colour than anybody in front of it, on a solid back (no sky between the slabs), and its face is a
  heavy brow over two blue eyes.
- **A last picture with nobody in it is a still.** The first ending held the hook's framing for two seconds of empty sky. The camera
  stays close on him while the day goes (the sun's light off, the moon up, the fires catching, his head right and left) and goes round
  to the hook's framing only for the last half second.
- **The music** was a stand-in in preview v1 ("The Builder", which Pompeii has). From v2 it is "Black Vortex" (Kevin MacLeod,
  incompetech.com, CC BY 4.0), cut so that the track's one big entry, which comes after a stretch of almost nothing, is the hand on
  Thanos's chest and, again, the sun.

## The owner on Doom preview v1 (December 22, 2026)

"Make the camera movements smoother and the fire on the human torch is bad we need like make fire surround him and remove these 🔥
looking things", "the laster from cyclops could be way better it's a flat cylinder no glow no nothing", "thr way doom block shield
could be better glow and his hand movement is weird when blocking he put his hand down", "starnge eyes and face stayed when he got
vaporized". And, on the list of things I had sent along as still wrong (the stand-in music, a caption over the mask, a wall like
brickwork, flames like leaves, a sun like a moon, Cyclops at the edge of the frame): "Fix those as well".

- **What I know is wrong gets fixed before the preview goes out** (my reading of "Fix those as well"): a list of known faults under a
  preview is work not done. Only what cannot be fixed without the owner (a new recording, a choice that is theirs) is left on the list.
- **Camera moves are longer and have no corners.** `cam.STRETCH` starts every move four frames sooner and lands it four later (out
  of the holds, never out of a take's first and last framing, which belong to the joins), and `cam.SMOOTH` averages the baked path
  over three frames each side, so a move does not start or stop on one frame. `dcommon.py` sets both. Preview v1's moves were ten to
  fourteen frames; none is under eighteen now. The story beats keep their fast push; it is the travel that slows.
- **Fire is all round the body that burns** (`dcommon.ablaze`): three skins of flame over his own skin, each pushed further out and
  further up in ragged tongues by a pattern that climbs (one `fire-drift` point for the whole film), each there only in patches, yellow
  where it is thick and red where it thins, fading at its edge (`fire_mat`). Tongue-shaped models stuck on a body read as the 🔥 sign.
  The Phoenix's wings keep their shapes but are made of the same ragged light.
- **A thing made of light is never one plain shape.** The beam is a hot heart, a red body whose pattern runs along it toward the man it
  hits, and a glow with no edge round both (`dcommon.halo`: bright through the middle, nothing at the rim), with a flare on the visor
  and a burst and a splash where it lands. The shield is a bowl (a flat disc seen from the side is a line), with a hot middle where the
  beam lands, rings that run outward to a bright rim, spokes, and a soft green light round the hand that holds it.
- **A hand that blocks goes UP to what it blocks, and stays up.** In v1 Doom bowed and his arm sank to his belt while the beam was on
  it. Now the hand meets the beam at the height of his face, the beam folds his elbow, he holds it there through every step back,
  pushes it out straight, shuts his hand on it where it is, and keeps the fist up. He looks at the man he is fighting over his hand.
- **Whoever vanishes takes every piece with him.** A character's eyes, lids and brows hang on empties of their own and are not in
  `rig.parts`; `dcommon.bits(ch)` is every mesh of him by name. Anything that changes a whole body (`dissolve`, `burn`) goes through it.
- **A giant made of rock is sculpted, not laid in courses.** The Thing as the wall is one skin of plates of every shape (each point of
  it knows its plate and how far it is from the next: a flat top, a slope, a dark crack), each plate its own orange, with his face
  pushed out of it: a brow, two sockets, a nose, cheeks, a wide shut mouth (`take_wall.py`). Rows of blocks are brickwork.
- **A sun is yellow and has a glow.** A white disc in a dark sky is a moon. An emission of 7 goes white; 2.2 and two soft orange
  shells round it stay a sun.
- **A close-up that carries words is aimed under the face** (`dcommon.MASK`: a 48 mm lens, aimed 7 cm under the mask): the mask sits
  high and the caption falls on the cloth under his chin.

---

PREMIUM BLENDER ANIMATION PRODUCTION BIBLE
Cinematic 3D Shorts — Visual Quality, Camera Language, Animation & Performance
You are creating visually captivating, cinematic 3D animated videos for YouTube Shorts.
Your goal is to create scenes that look like carefully directed animated-film sequences, with beautiful environments, expressive characters, sophisticated lighting, excellent camera movement and seamless transitions.
The viewer should immediately feel that the video looks different from generic AI-generated animations.
The objective is:
MAXIMUM VISUAL QUALITY AND CINEMATIC IMPACT WITH MINIMUM RENDERING COST.
This is not a photorealism project. It is a stylized 3D animation production with deliberate artistic direction.
1. VISUAL IDENTITY
Maintain a consistent visual identity across all videos.
The style must combine:

* Premium stylized 3D characters.
* Attractive, simplified geometry.
* Detailed but optimized environments.
* Cinematic composition.
* Beautiful lighting and shading.
* Smooth character animation.
* Sophisticated camera movement.
* Seamless visual transitions.
* Consistent color grading.

Avoid generic AI-looking models, Roblox aesthetics, primitive-shaped humans, excessively plastic materials and flat environments.
Characters and environments must look like they belong to the same animated universe.
2. CHARACTER QUALITY
Characters must have:

* Attractive stylized proportions.
* Recognizable silhouettes.
* Expressive facial features.
* Properly constructed eyes and eyebrows.
* Natural-looking clothing.
* Consistent body proportions.
* Clean geometry and shading.
* Reusable rigs.

Use simplified geometry intelligently.
Prioritize facial expressions, hands, silhouettes and visible clothing details.
Avoid unnecessary geometry on hidden body parts.
Characters must interact naturally with their surroundings. No intersecting bodies, floating feet, broken limbs or objects passing through characters.
3. ENVIRONMENT DESIGN
Never create empty, lifeless environments.
Every scene must have intentional environmental design.
Use three depth layers:
FOREGROUND:

* Rocks, pillars, vegetation, furniture, walls, debris and other framing objects.

MIDGROUND:

* Main characters and important action.

BACKGROUND:

* Buildings, mountains, architecture, sky, distant environments and atmosphere.

Use modular assets and reusable environment kits.
Add:

* Beveled edges.
* Controlled material variation.
* Interesting silhouettes.
* Ground details.
* Environmental storytelling.
* Appropriate architecture.
* Strategic decorative elements.

Use geometry nodes, linked duplicates and instancing when useful.
Don't model details that are invisible from the final camera.
4. CINEMATIC CAMERA SYSTEM
Camera work is a major part of the production quality.
Treat the camera as a professional cinematographer would.
Create reusable camera rigs and movement presets.
SUPPORTED CAMERA TECHNIQUES:
A. Dolly-in:
Gradually approach the subject to increase emotional intensity.
B. Fast push-in:
Use for shocks, reveals, sudden realizations and dramatic moments.
C. Tracking:
Follow moving characters with stable framing and natural movement.
D. Orbit:
Reveal characters, important objects or environmental scale.
E. Crane:
Move vertically to establish geography or reveal important details.
F. Whip pan:
Use for energetic transitions and rapid changes in action.
G. Dolly-out:
Reveal scale, danger, isolation or unexpected surroundings.
H. Parallax:
Use foreground and background movement to create depth.
I. Low-angle:
Use for powerful characters, threats and dramatic scale.
J. High-angle:
Use for vulnerability, destruction and environmental scale.
K. Over-the-shoulder:
Use for conversations and character interactions.
L. Extreme close-up:
Use for facial expressions and important details.
CAMERA RULES:

* Every camera movement must have a purpose.
* Use smooth Bezier curves and deliberate easing.
* Avoid mechanical constant-speed movement unless intentional.
* Maintain correct subject framing.
* Avoid unnecessary camera rotations.
* Use foreground elements to enhance depth.
* Avoid excessive camera shake.
* Don't use the same camera angle for every shot.
* Avoid constant zooming.
* Allow static compositions when appropriate.
* Maintain continuity between shots.
* Never sacrifice action readability for camera movement.

Use appropriate focal lengths:

* 24–35mm for wide cinematic shots.
* 35–50mm for medium shots.
* 50–85mm for close-ups.

Use focal lengths creatively without introducing excessive distortion.
5. CAMERA MOVEMENT CONSISTENCY
Create a reusable camera-control system.
Use:

* Empty objects as camera targets.
* Parent camera rigs where appropriate.
* Follow Path constraints when useful.
* Bezier curves for controlled movement.
* Separate controls for camera position and rotation.
* Dedicated camera animation channels.

For every shot, establish:

1. Starting camera position.
2. Ending camera position.
3. Target subject.
4. Movement duration.
5. Movement direction.
6. Easing behavior.
7. Focal length.
8. Camera composition.

Camera movement should feel intentional and controlled.
Avoid generating unrelated camera keyframes independently without considering the entire movement.
6. CINEMATIC TRANSITIONS
Transitions must connect shots visually.
Use the following techniques:

* Whip-pan transitions.
* Match cuts.
* Foreground occlusion wipes.
* Motion-matched cuts.
* Push-through transitions.
* Shape-based transitions.
* Smoke and dust transitions.
* Light-flash transitions.
* Camera-movement transitions.

Examples:
A character passes close to the camera, temporarily covering the frame. Cut to another location while the frame is occluded.
A character raises their hand. Cut to another shot with a matching hand movement.
A camera pushes toward an object. The next shot begins with a similar camera movement in another environment.
A fast whip pan ends in a new scene with matching directional motion.
Avoid generic transitions between every scene.
Use clean cuts when they produce better pacing.
Transitions must not introduce distracting visual effects.
7. LIGHTING AND SHADING
Lighting must create depth, atmosphere and visual separation.
Establish reusable lighting setups:
DAYLIGHT:

* Large soft key light.
* Natural ambient illumination.
* Controlled shadows.
* Subtle fill light.

SUNSET:

* Warm orange directional lighting.
* Long shadows.
* Cool ambient fill.
* Strong environmental atmosphere.

NIGHT:

* Deep blue ambient illumination.
* Warm practical lights.
* Character rim lighting.
* Carefully controlled contrast.

DISASTER:

* Strong directional lighting.
* Fire-colored illumination.
* Smoke and atmospheric depth.
* Flickering light sources.
* Strong silhouettes.

DRAMATIC INTERIOR:

* Focused key lighting.
* Darker background.
* Soft fill.
* Practical light sources.
* Controlled depth of field.

Use Principled BSDF materials as the standard.
Avoid excessive metallic reflections, plastic skin and completely flat materials.
Use:

* Roughness variation.
* Appropriate specular response.
* Beveled geometry.
* Subtle material variation.
* Proper normal handling.
* Consistent material palettes.

Use AgX color management as a starting point.
Don't overexpose highlights or crush shadows.
Characters must remain readable even in dramatic lighting.
8. ATMOSPHERE AND CINEMATIC EFFECTS
Use environmental effects selectively.
Examples:

* Dust particles.
* Smoke.
* Embers.
* Ash.
* Rain.
* Light rays.
* Wind-driven environmental elements.
* Subtle environmental movement.

Use efficient particle systems, instanced objects, textured planes and simple animated effects where possible.
Avoid expensive simulations unless they are essential to the story.
Volumetrics must be used selectively.
Use compositing for subtle finishing effects:

* Gentle glare.
* Color correction.
* Contrast adjustment.
* Subtle vignette.
* Controlled atmospheric effects.

Never use effects to compensate for poor composition.
9. CHARACTER ANIMATION
Animation must feel alive.
Implement:

* Breathing.
* Blinking.
* Eye tracking.
* Head movement.
* Natural weight shifts.
* Hand gestures.
* Facial reactions.
* Anticipation.
* Follow-through.
* Secondary animation.
* Proper foot contact.

Walking and running must have proper weight transfer.
Interactions must be physically understandable.
For impacts, show anticipation, contact and reaction.
For emotional moments, use facial expressions and subtle body language.
Avoid robotic movement, sliding feet, stiff arms and constant idle loops.
10. SHORT-FORM CINEMATOGRAPHY
All scenes must be designed for vertical 9:16 viewing.
The first second must contain a visually compelling hook.
Examples:

* An unexpected reveal.
* An extreme close-up.
* A large-scale environmental event.
* An immediate character action.
* A dramatic camera reveal.

Maintain visual variation throughout the video.
Introduce meaningful changes in:

* Shot size.
* Camera angle.
* Character action.
* Environment.
* Lighting.
* Composition.
* Visual effects.

Do not let the video become a sequence of static talking characters.
Use close-ups for emotion, wide shots for scale and medium shots for interactions.
Keep the main action readable on a phone.
11. BLENDER PERFORMANCE
Use Blender Eevee as the default renderer.
Starting targets:

* Resolution: 1080x1920.
* Frame rate: 30 FPS.
* Render samples: 16–32.
* Efficient shadow settings.
* Limited texture sizes.
* Reusable meshes.
* Instanced environment assets.
* Minimal volumetric effects.
* Minimal unnecessary transparency.
* Optimized lighting.

Use Cycles only when there is a compelling visual reason.
Use low-resolution previews during development.
Render representative frames before committing to a complete animation.
Profile render times and optimize the actual bottleneck.
Don't sacrifice visual quality unnecessarily. Optimize intelligently.
12. PRODUCTION WORKFLOW
Before creating a video, follow this workflow.
STEP 1 — STORY ANALYSIS
Understand the narration and identify the important visual moments.
STEP 2 — SHOT PLANNING
Create a shot list containing:

* Shot number.
* Duration.
* Environment.
* Characters.
* Main action.
* Camera angle.
* Camera movement.
* Lighting setup.
* Transition into the next shot.

STEP 3 — VISUAL DESIGN
Establish the visual direction and color palette.
STEP 4 — ASSET CREATION
Reuse existing characters, rigs, materials and environment assets.
Create only what is missing.
STEP 5 — BLOCKING
Establish character positions and camera composition using simple geometry.
STEP 6 — ANIMATION
Implement character actions and camera movement.
STEP 7 — LIGHTING
Create the lighting setup and atmospheric effects.
STEP 8 — PREVIEW
Render low-cost previews and inspect representative frames.
STEP 9 — OPTIMIZATION
Fix clipping, bad geometry, animation issues, lighting problems and expensive scene elements.
STEP 10 — FINAL RENDER
Render the final animation using consistent settings.
STEP 11 — EDITING
Use deliberate cuts, transitions, sound effects and music synchronization.
13. QUALITY CONTROL
Before approving any scene, check:
VISUAL:

* Does the scene look professionally composed?
* Is the environment visually interesting?
* Are characters visually appealing?
* Does lighting create depth?
* Is the subject clearly separated from the background?

CAMERA:

* Is movement smooth?
* Is the camera movement intentional?
* Is the subject properly framed?
* Does the composition work vertically?

ANIMATION:

* Does movement have weight?
* Are characters expressive?
* Is the action readable?
* Are there intersections or foot-sliding issues?

TRANSITIONS:

* Does the next shot feel connected?
* Is the transition appropriate for the action?
* Does it maintain visual continuity?

PERFORMANCE:

* Is the scene unnecessarily complicated?
* Can expensive effects be replaced?
* Are assets being reused?
* Is the render time justified by the visual improvement?

14. MOST IMPORTANT RULE
NEVER CONFUSE COMPLEXITY WITH QUALITY.
A simple scene with excellent cinematography, beautiful lighting, expressive animation and intentional composition is better than a complicated scene with poor camera work.
Every shot should feel like a carefully directed frame from a high-quality animated production.
Your goal is to make viewers stop scrolling because the visual quality, camera movement and storytelling immediately capture their attention.
Prioritize:

1. Visual impact.
2. Cinematography.
3. Character appeal.
4. Lighting and atmosphere.
5. Animation quality.
6. Transitions.
7. Rendering efficiency.

Always aim for the best possible visual result within a practical rendering budget.

## The owner on Doom preview v2 (December 22, 2026)

"Look at transitions and camera it's good" (the Short 9pCM3pCuo48), "our camera movements and transitions are so harsh
also our hook could be better and when he beat cyclops it was too fast I couldn't comprehend what happened also
camera moves could be better". What that reference does, and what we took from it, is in
`camera-and-transitions.md`, "Glide, and change the picture on a shape". In this film:

- The hook (`hook.py`): opens wide and already pushing in on Thanos; round to Doom's mask from the front, over
  Thanos's shoulder (a profile showed a hood, not a face); out to the two of them; in on the hand; he falls at us;
  up over the fire bowl to the moon.
- The joins (`marks.py`, one place for every take, the composer and the sound): moon to Earth, mask to mask, sun to
  the Thing's eye, mask to mask. Whatever stands in front of a disc a join is made on (an arch, a fire bowl, a
  finial) is cleared by moving the camera, and checked on a still.
- The end of the fight (`take_wall.py`): Doom shoves the shield up the beam, it bursts on Cyclops, his fire goes out,
  Doom's hand shuts, Cyclops's knees go, he goes over and lies with his arms out past his head (arms pointing at the
  ground made a push-up), Doom's fist comes down and he looks at him. One framing from the shove until he is down.
  The next join waits for it (`J_DE` is fourteen frames after the word "even").
- `take_end.py` reads the hook's first picture from `<out>/a/hook0.json`, which `hook.py` writes: change the hook's
  opening and the loop still closes. Build take A first.

## The owner's reference for 3D, sets, light and acting: the Segment Zero Shorts (December 22, 2026)

The owner: "look at 3d here and stuff its so flawless and good study these vid frame by frame we need only the 3d and
scenes and shading lighting and stuff also models animations and facials and expressions". The channel is
youtube.com/@segmentzero/shorts. Studied: RJ-2NNzBU-8 (a street, a truck, steel posts; day) and W12PoSk7B4U (a rail
yard in winter; sunset, night, dawn), whole films at one frame every one and a half to three seconds, big frames of
nine shots each, and three stretches at fifteen frames a second. We take the METHODS below. Never its characters
(theirs are flat drawn cards; ours stay our own 3D people), its stories, its props' designs or its lettering.

The world:

- Nothing is one flat colour. Painted metal has rivets, panel lines, scuffs on its edges and dirt low down. Stone and
  paving have joints. Brick has mortar. Wood has grain. Glass reflects the street. Brass and steel have a hard bright
  highlight. Snow lies on the TOP of everything it could lie on.
- A set is dressed until no part of the frame is empty: shelves of jars, signs, awnings, a chalk board, lamps, a
  drain, a bench, footprints. Small hardware everywhere (bolts, brackets, pipes, cables, handles).
- Two or three strong local colours per place (green shop fronts, red brick, yellow posts; a red engine, a green
  engine, white snow), and they stay the same in every shot of that place.
- What the words say is on a PROP the camera goes right up to: a gauge whose needle moves, a sign that can be read, a
  tank with its litres on a plate, a thermometer going down. One prop, big, sharp, the place soft behind it.
- What happened leaves marks: a broken pavement with its rubble, a cracked window, a crushed bumper, a dented post.

The light:

- ONE warm key from low down (a low sun, a sunset), so everything throws a long shadow with a hard edge across the
  ground and across the walls. The shadows are blue, never grey or black.
- Lamps that are in the picture are lit, warm, with a glow round the bulb, in every shot: street lamps, shop lamps,
  windows. They are what makes a dark corner readable.
- The time of day moves with the story (sunset, night, dawn) and the colour of the whole frame moves with it.
- Close shots are sharp on the subject and soft behind. A little darkening toward the corners.

The camera (only what bears on the 3D): low and close with a wide lens, often tilted a few degrees; the subject big;
the ground and its shadows always in the picture.

Acting and faces:

- The face changes at every beat, and inside a line: in one second and a quarter of the first film the man is angry,
  straining, startled, pleased. Brows do most of it (their angle and height), then the lids (half shut is smug or
  tired), then the mouth's shape. A cheek flush, a sweat drop, a frown line are added for one beat and taken off.
- A body has an attitude you can name from one frame: arms crossed and chin up, bent over a counter with one hand
  up, both fists on the hips, leaning back from a thing that scares him.
- An action is quick and has a result: the swing lands in under half a second, the rubble flies for a second after,
  and the face reacts while it is still flying.
- Hands hold real things (a pickaxe, a lollipop, a letter, a watch) and use them.

What this changes for us, from the next thing built: every set gets a surface pass (joints, wear on edges, dirt low,
snow or dust on tops), a dressing pass (hardware, small props, lit lamps and windows), one low warm key with long blue
shadows, and one hero prop per fact. Every face that is not a mask gets a brow, lid and mouth change on every line.
A look still of a set done this way is sent before a film is rebuilt on it.

## The owner on Doom preview v3 (December 22, 2026)

"I feel the hook is weak", "when he married Reed Richards' wife and she puts her hands up, they're not even connected
… make her just approach and not move her hands, just walk and do nothing", "when Johnny put his head down to bow, the
suit made a part of his skin appear on his neck or back", "the sounds are really weird … sometimes the music gets over
my voice, and the music is not even suitable for this clip, it's some playful music … something more serious",
"Cyclops … when he got on the ground, it was really so stiff and bad … it looks like he's doing a push-up", "make the
movements of his suit, the cape and the cowl, better and more smooth, and for all characters as well", and "fix the
ones that you said are still wrong". What each became:

- A hook in which two people stand and talk until the fourth second is weak, however the camera moves. Something is
  DONE to somebody inside the first second: Thanos's fist is already back on frame 0, it comes down at Doom's face on
  the word "no", and it stops dead on a shield a hand from the mask while Doom is not even looking (`hook.py`:
  the fist is the arm's IK to a spot found in front of the mask, the shield is `dcommon.ward`).
- A touch that cannot be made to read as a touch is cut. Two hands that hover near each other are worse than no
  gesture: she walks up, stands by him, and her hands stay down.
- A head's own neck ends ON the head's joint (`people.face_clay`, z 1.12), so its round end turns in place. Any lower
  and it swings out through the back of the collar when the head bows: a round patch of skin on his back. Bend every
  new body's head fully forward and back, and look at it from BEHIND, before it is shown.
- Nobody who is beaten ends face down with his arms under him: that is a push-up. He goes down on his BACK, away from
  what hit him: bent back by the hit, knees giving, over his heels faster and faster, the floor stops him, one knee
  stays a little up, and his arms land a beat after his back, out beside him (`take_wall.cyclops`).
- Cloth (`dcommon.cloth`, `cast_doom.sway`): a soft spring (it follows late and never snaps), a ripple that runs down
  it to the hem (two shapes a quarter of a wave apart, driven as cos and sin of one angle), more ripple while he moves
  or the wind blows, and every value averaged over the frames around it. Every cape, cowl and cloak uses the same.
- Music is judged by what the film is about, not by its energy: a tyrant gets something slow and dark. And it sits
  about twenty decibels under the voice while the voice speaks (`music_db=-17`; it was thirteen, and that "gets over
  my voice"). I cannot hear it, so a track is chosen by measurement and said so.
- What I list as "still wrong" under a preview is the first thing fixed in the next one.
- A punch is thrown with the trunk: the shoulder comes round and forward (`hook.py`, `tw`). Square to the other man,
  the line from the shoulder to his face runs through the puncher's own chest plate, and no elbow position saves it.
  And the fist comes BACK to its owner before the arm's IK lets go, or the freed hand swings on into the other man.
- A glow ball is for something small (a lantern). Round a fire it is a metre wide, the floor and people cut it, and it
  reads as an orange disc behind somebody's head (`castle.dress`).
- The graphics card has 4 GB and other sessions render on it. When a take dies with `VK_ERROR_DEVICE_LOST`, the card
  is full: the three frames saved before each death are BLACK. Resume from the last frame and scan every frame for
  black before composing (`blender/doom/render_safe.sh` does both, with `black.py`).

## The owner's references for places and for characters (December 24, 2026)

After the Doom Short's full render the owner sent six Shorts: "use these for env and 3D and lighting and stuff and use
this one for the models and characters". All six were taken apart frame by frame; the numbers are in
`histroic-shorts/style.md` ("Round two") and each film's own numbers in `out/ref/<id>/style.json`.

* **Places, 3D and light:** vg13G_cCLeI and RJ-2NNzBU-8 (two Segment Zero Shorts: a bus on a bridge at dusk, a snowy
  shop street), gCGnqixxNIA (a gold-rush town) and aP8I7gClBkw (a cinema in flat neon shapes). What they share, in
  numbers: a dark base with bright accents (mean lightness 31 to 47 of 100, 18% to 46% of the frame in deep shadow, 5% to
  10% in highlight), a warm light against a cool world (57% to 74% of the coloured pixels warm outdoors, 12% to 23% blue),
  red as the accent (about 15%), a vignette (corners 0.57 to 0.96 of the centre), and detail on every surface (edge
  density 7% to 19%). By eye: wet or snowy ground that mirrors the lamps, lamps that bloom, far things soft and hazed,
  no empty part of the frame. This agrees with "the Segment Zero Shorts" above and adds the numbers to aim at.
* **Models and characters:** fdsiVtIq0nE and OOpvjxjAWfc, which are OUR OWN earlier Shorts (the paper bag one, the
  channel's best, and Superman against the Sentry). Their people are flat 2D comic cards: a black outline round the whole
  figure (8 to 10 px at 1080 when the figure fills the frame), thinner lines inside (4 to 5 px), two or three flat tones
  a colour, a drawn face, and a shadow thrown on the 3D ground.
* **Confirmed by the owner the same day** (asked "flat 2D cards in a 3D world, or 3D people?", the answer was "2D cards
  in 3D"): the next look is the 2D hero cards (`histroic-hero-cards`) standing in a 3D world built and lit like the four
  place references. The sculpted 3D people of the Doom Short are set aside for what comes next; the body, cloth and
  contact rules above stay for any 3D figure that is still needed. A look still on a real set comes first, as always.
* Methods only: never those creators' characters, designs, lettering or stories.
* The same day the owner asked for a single frame "in C++" drawn to the style file and put beside a reference frame:
  `histroic-shorts/stylecpp/` holds those test frames. They are look tests, not part of the film pipeline.

The cards themselves (the owner, same day, with our Sentry card): "like that 2D but more details more depth more color",
toon shading that seems 3D, detailed hands, feet that point, hair that moves, and a character sheet (front, three-quarter,
six expressions and more) for every character. Built as `look.rich` and `sentry2`; see the last section of
`.claude/skills/histroic-hero-cards/SKILL.md`.

## 3D people in a set built for cards (the owner, December 25, 2026)

> WITHDRAWN the same day: "the 3D models would be a bad choice because they're hard to animate ... keep our looks and scenes like
> the 2d characters we had just improve their animations". The Spider-Man variants Short and the ones after it use the 2D hero cards
> (`histroic-cards-in-3d`, and "How a card moves" in the hero-cards skill). This section stays only in case 3D people are asked for again.

On Spider-Man variants preview v1, the first whole film of 2D cards in 3D sets: "lets keep the 3d ones like dr Doom with the same set
just 3d ones and simpler animations cause ur struggling with the 2D ones". So the people are sculpted 3D models again, the three sets
stay as they are, and the acting is simple. The cards stay the design each model is built from.

- The cast is `blender/spider/cast_spider.py` (`CAST[name]()`), built on `doom/people.py` `Person`. A look still of every model on its
  own set comes first: `blender/spider/look3d.py -- <street|lab|roof> <out> name,name,...`.
- Simple acting means: a stand, a walk, a turn of the head, ONE clear arm move a line, and a fall on the back. No grabs, no holds, no
  two people wrapped round each other. If a line needs a touch, it is one fist or one hand on one spot (IK, `scommon.reach`).
- A masked head has no mouth and no cheeks to speak of (`cast_spider.masked`); it acts with its lenses (`scommon.lens`), head and body.
- Web lines, an emblem and a stripe are painted from the vertex's REST position (`scommon.rest_attr`, `scommon.webbed`), so they stay
  on the suit when the body bends.
- Two people who change into each other on one spot (Peter into Noir, Miguel into 2099) share a skeleton and a pose; the change is a
  level that travels up the body with a lit edge (`scommon.sweep`, one of them with `inv`), never a pop.
- Trousers are one piece down to the ankle (`body(trousers=True)`): a boot under a trouser leg is a step under the knee.
- A coat or jacket is hung on the body (`ch.hung`) with its skirt on the skirt bones, no stand-up collar, no light edge on black cloth
  (it reads as a grey plastic outline).

### A face that looks like a person's (the owner, same day, on the first look of these models)

"tbh the faces are kinda weird bro can we rework a bit to make them like idk more natural ig or look better than this". What was
wrong: eyeballs open all round (a stare), brows a centimetre and a half above them, ball cheeks, a head as wide as a ball, lips
parted on the teeth. What a civilian's face is now (`cast_spider.civilian`, `people.face_clay(eye=, cheek=, slit=)`):

- The eye's opening is an almond, about half as high as it is wide, its outer corner a little higher; the upper lid rests on the top
  of the iris (`lid_open` below zero). A whole round iris with white above it is a scared face, kept for a scare.
- The brows sit close over the eyes (`brow_dz` about -0.024) and are thinner on a woman.
- The cheeks are flatter (`cheek=0.72`), the head a little narrower (`cast_spider.narrow`), the lips closed (`slit=0.0022`) with their
  own colour (`lip=0.65`).
- Skin has a warm crease colour and some light through it (`sss`), never one flat tone.
- Fangs, claws and anything a character gets later in the story are built hidden and shown by the take.

## Raising a set that is already liked (the owner on Spider-Man variants preview v3, December 26, 2026)

"look how perfect the 3D and stuff looks here" with three Shorts of @InsanityInteractions (wRo35xb_0LI, vdqSWMxR4Ww, uZ6Rlm10T18), then:
"3D look is great btw we could just enhance it more". So the places, their colours, the cards and every camera stay; what the set is
MADE of gets richer. Methods from those Shorts, never their characters or their designs:

- What their picture has: a real sky with clouds, one hard sun or lamp, far things pale and hazed so only the people and one or two
  props carry strong colour, surfaces that have been used (cracks, stains, wet patches, panel lines, bolts), and depth: near, middle
  and far all modelled, with small real machines in the middle.
- Ours are in `blender/spider/dress.py`: `brick` (every brick its own tone, soot running down, joints set back), `slabs` (paving with
  joints, cracks, stains and standing water that mirrors the sky), `worn` (paint gone on the edges of flat boards; on anything round
  give `scuff=0`, or it reads as rust), `towerface` and `towers` (each far building with its own window size, blinds, piers, steps,
  a tank or a mast on top), `fade` (what is far goes into the air's colour), `photo_sky`, `shop`, `awning`, `cloth`.
- A window with a room painted on it is the first thing to replace: build the room. Shelves full of things, a lamp that is on, a stand
  with the best things, dark thin glass in front (pale glass is milk over the whole room).
- A photographed sky put in as it is took the rooftop's colours away (grey mauve). `photo_sky` borrows only the SHAPES of the clouds from
  a day sky and paints them in the place's own colours.
  `lift=2.2` brings the big clouds, which stand high in the photograph, down to where the camera looks.
- A wet floor mirrors the lamps and the sun as white beans and holes: `specular_factor = 0` on the lamp whose disc is seen, and the sky's
  sun disc for the camera only. The wide glow of the sky gives the gleam.
  On a road the smooth top coat does the same: `Coat Roughness` 0.22 turns white dots that slide into long soft streaks.
- Far buildings are never the hero's colour: the towers behind the red Spider-Men went from red to violet.
- When night falls inside a shot the far haze must go down with the light (the `air` node of `fade`, in `cut.py`).
- EEVEE has no bevel and no pointiness node: worn edges come from the small faces of a bevelled box.
- Check: the same frame of the old film over the new still, every shot of the film (58 pairs), before anything is filmed.

## Built in front of you: three more references (the owner, December 26, 2026)

"I like the 3d a lot ... in these videos as well and as well as the ones I sent u before ... merge that and make character actual interact with
3D things and have the video be engaging so people stay". The three: -PO7V-VpNV8 (a digger that has to cross a highway, 60 s), Op2HxwxmfvA (a
river stopped with three rocks, 66 s), 2nU7GyV7rhU (a hole that becomes a dry dock, 70 s). Looked at one frame a second, not measured. Methods
only, never their designs.

- **One big thing, one job, and every fix breaks.** Rocks stop the river, it runs through the gaps, clay fills them, it runs over the top, the
  wall is washed out, a stone wall, it cracks at the foot. The viewer stays to see whether THIS one holds. Nothing is told that is not seen
  happening to the thing.
- The first frame is already the job (a rock in the air over the river; the digger over the road). The question is asked by five seconds.
- The world CHANGES on the word: water comes in, a wall goes up a course at a time, the ground is cut open to show what is under it, day goes to
  night with the camera held. Two of the three stay in one place for the whole film and only that place grows.
- Picture: open daylight and a deep blue sky with big clouds in two of them, one huge object with fine detail against plain ground, a tiny
  person or a car beside it for the size, water with foam and a see-through side, wet ground that mirrors lamps, a cutaway wall of earth.
- Not one of them has a character with a face doing the job. That is our place: the hero does it with his hands.

**A card that works on the set** (planned, not built yet; test it in one six-second shot before a film leans on it):
- The hand is in two pieces, the palm behind the thing and the fingers in front of it, and the thing between them is a real model that is
  parented to the hand's place frame by frame, so it moves only when he moves it.
- What he touches answers at once: it bends, dents, tips, cracks, throws snow or dust, and his shadow and its shadow meet.
- Weight is acted before it is seen: feet slide, the back bends, the thing does NOT move, then the tool gives way.
- `cut.py --clash` runs on the thing in his hands as well as on the set.

## Rock, trees, clouds, a mine: what the mountain's five sets taught (December 27, 2026)

`blender/mountain/mset.py`. The owner: "the scenes and 3D remeeber the references and the video i sent u revise them again".

- **Rock breaks along its own cells, never along a grid.** Any step taken from `noise.cell` comes out as little boxes, like a broken video. Lumps
  from noise, creases from the distance between voronoi cells with a slope of at least two faces of the mesh, smooth shading with real edges
  only at sharp turns (`rocky`).
- **Snow, moss and grass on a mountain are a colour laid by height and slope** and made ragged by noise in the material (`snowed`), never
  whole triangles of another material: those read as confetti.
- A pine is a trunk and five drooping skirts with a ragged star edge. Three plain cones is a toy.
- **A cloud is a sheet with its edge and its shade drawn by noise**, turned to the camera. Heaps of balls stay balls however many there are.
- Far mountains are a strip of ground that really rises to a crest, dark and bluish, faded by the air. A flat ridge with a pale colour is a curtain.
- What floats has an underside: stones half in it, roots and clods hanging off its edge, flat only where hands are.
- **The place goes on behind the people**: a gallery of timber frames to a lit end, one lantern on each frame. A black hole behind them is empty.
- What hands hold is marked by them: short cracks round each palm, the colour of deep rock, not black (black ones look like spiders).
- A lamp that follows the people lights the hill behind them in a wide shot: none where the picture is over ten metres high.
- **Somebody under a huge thing is filmed from well below** (25 degrees and more when the picture is wide), or its near edge hides him. And the camera
  is never higher than the underside, or it is inside the rock.
- Whatever bounces, bounces ON something you can name: the shield rings on the rock's lip, an iron tub, the floor.
- A weight on a man is a lunge that gets deeper: the feet go apart as he sinks, the front foot flat, the back knee down at the end
  (`under` in `MountainTakes.tsx`). Two knees folded the same way are broken legs.
- **Lightning is three things**: a core a finger wide, a blue glow that is nothing at its edge (added to what is behind it, `bolt_glow`), and short
  side branches. One tube with a strong lamp colour burns to a flat white worm.
- **A small lamp that hangs in the picture casts no shadow** (`use_shadow` False): its own cage shut its light in and left the tunnel black, and seven
  of them made a frame take 14 seconds instead of 4. Shadows belong to the key, the day and the floor's bounce.
- A wall far behind is a fine smooth grid (6 cm). On 15 cm squares with hard edges every square shows, like a broken video.
- When filming slows down, time one shot with each lamp's shadow off before guessing. The rest is usually another chat's render on the same card.

## Our two films beside the references (the owner, December 28, 2026)

"Study the 3D of these channels, the scenes, and how they are made, and look at our last video ... we needed our characters to have expressive faces and interactions and
motion ... move with motion blur", then, with the finished Spider-Man film: "Look how engaging and how the camera keeps moving. Look at the hook ... If you can enhance them
further, enhance them to make the 2D cards look better, to have better animations ... to wow the user ... If you want to add effects ... do it as well."

Looked at frame by frame: `b6GnuQfItbc` (a boulder split with water), `Qnj9fmrHQYo` (holes in a bridge), `v6CeIQoC_Po` (Segment Zero, the tank trap, 4.8M views), our Spider-Man
variants (49 s) and our Thor vs the Sentry v4 (29 s). Their people are flat ink cards too, simpler than ours, so the card is not what holds us back. Methods only, never their characters.

| | the references | Spider-Man variants | Thor vs the Sentry |
|---|---|---|---|
| a new picture about every | 1 to 3 s, the camera never stops | 1.0 s | 1.0 s |
| places and lights | 1 place, but 3 or 4 skies in it (noon, storm, night, autumn) | 3 places, 5 lights | 1 place, 1 light |
| people in a picture | 2 to 6, all doing something | 1 or 2 | 1 or 2, one of them on the floor for a third of the film |
| the ground | a third of the picture: grit, tyre marks, long shadows, tools lying about | dark, plain, wet | clean tiles |
| sky | saturated blue or a real storm, always something in it | violet dusk | black-green |

So the pace was already right. **The five things to do from the next film on:**

1. **The second person acts.** In the tank film the hammer lands at 0.25 s and the man beside him closes his eyes, the one behind flinches, at 2.4 s both go wide-eyed when it drops. In ours the
   listener stands. Every picture with two people has a cause AND a reaction, a few frames apart (3 to 6: eyes first, then the brows and mouth, then the body). Bystanders are cheap: one card, three faces.
2. **Faces are bigger than life and change inside the shot**, not only at the cut: one face when the shot starts, another when the thing happens. If three cells in a row of a sheet have the same
   face, change it. Use the 40 faces of `src/scenes/ActSheet.tsx` by name (`grin`, `side-eye`, `ooh`, `wince`, `smug`...), never `neutral` for more than half a second.
3. **The world answers.** A thing put down throws dust and the ground gives, a tool throws sparks, a car dips, papers move, a cap comes off. Something is thrown in every second or third shot, always from a
   contact, always small. This is where effects go: they come OUT of what somebody did.
4. **The light changes with the story in the same place.** One set, two or three skies (noon while it is free, a hard orange when the bill comes, night for the end) is cheaper than three sets and
   reads as three places.
5. **The ground and the front of the picture are dressed.** The lowest third has grit, marks, a long blue shadow and two or three things lying in it that belong to the story, and one of them near the lens. Bright,
   saturated, sunlit; the dark vignette of the Thor film hid half the set.

**Their motion, at ten frames a second:** a big move takes 4 to 6 frames with one or two smeared ones between two clear poses (the grate goes from over his head to the floor in 0.3 s), then both people
hold a clear pose and only small things move (an arm, the lids) while the camera goes on pushing. So: fast and blurred between poses, a pose held long enough to read, never a slow even slide from
one to the other.

**Their hook:** a blow in the first quarter of a second (sparks), a small friendly close picture, then at 2.5 s the camera pulls back and shows the big trouble behind them (the tank on the road). Ours
(the mask going to dust in his hands, the biggest picture on the biggest word) is as strong; keep doing that: something is DONE in frame 0, it gets bigger within a second, then the wide shot shows why it matters.

**What is watched this week (December 28, 2026):** "Superior Iron Man" edits made of film clips have 227K and 197K views in five and six days; the ones that tell or compare had 30K in two days
(against Superior Spider-Man) down to about 1K. In that search no title promised an animated telling of his story.

### A bright street (the first set built to that list, December 28, 2026)

`blender/ironman/iset.py`: the top of a San Francisco hill. What made it work, for the next set:

- **A street that falls away** shows its houses, its cars, the water and the far shore one above the other in a tall picture; a flat street hides everything behind the first car.
- **One house function, six paints, two tops**, each house standing a metre lower than the last: angled bays, hooded windows, brackets, a stair, a garage. Trim in one warm cream ties them together. The hero's colours (white, blue) are on none.
- **Three lights in one table** (`TIMES`): sun, key, fill, sky, fog, lamps and windows change together. The sun stands behind his shoulder and high enough to reach him over the houses (work it out: the ray from his feet must clear the first roof).
- **The bridge had to be pulled out of the haze** (less `fade`) and stand where the picture is empty, beside his head, never behind it.
- **The ground**: stones the size of a thumb, thin tar lines (thick ones read as a cartoon crack), painted bars, rails, and things of the story lying near the lens (the phone that says FREE, flyers, a cup).
- **In daylight the film's vignette goes down to a third** (`scripts/look_grade.py <in> <out> out 0.35`): the full one greyed the clouds.

## Detailed 3D heroes (the owner, January 2, 2027)

The owner sent "What Happens When Iron Man Has to Pee?" (7.6M in fifteen hours; its two men are detailed 3D models) and asked: "Do we change out models and stuff turn them 3D for better looks and detail ?", then "The 3D environment is good but I want the 3D models to looks better and move better like the video i sent u". On the story: "It doesn't have to be while he fighting dom juts as he swinging between buildinga". A session stopped the model part-way and pitched a hero of its own; the owner: "No I want spiderman".

So: the places stay as they are built now, and the heroes of new Shorts are detailed 3D models of the heroes themselves, made by us from scratch. Building a fan-made 3D Spider-Man is normal work here; it is never stopped and never swapped for a hero of our own. It is not the 3D cast of December 25 either (balls for heads, turned down as toys): the test is that a still of him alone, with no set, already looks like a finished figure.

**The model** (`blender/hero/`, all commands from `histroic-shorts`):

- `body.py` makes a bare man with MPFB (MakeHuman for Blender, its output is CC0; it lies in `C:/heroic-studio/blender_ext`, nothing was downloaded) on a Mixamo-named skeleton: `BLENDER_USER_EXTENSIONS="C:/heroic-studio/blender_ext" blender -b --factory-startup -P blender/hero/body.py -- "$PWD/assets/hero/body.blend"`.
- `suit.py` makes the suit ON that body (20 s): the mesh is made dense, and everything is sculpted into it or shaded by where a point lies on the body: red and blue fields with seams, raised web lines that run to the mask's middle, a knit of small scales on the blue, boots, a black spider on chest and back, steel shooters, and two big white lenses with a black rim. No mouth. `blender -b --factory-startup -P blender/hero/suit.py -- "$PWD/assets/hero/body.blend" "$PWD/assets/hero/spidey.blend"`. The result is 22 MB and is NOT in git: the script is.
- The lenses act with shape keys (wide, squint, angry, sad). In Blender 5.3 a new shape key comes switched ON: set every value to 0 after adding, or all of them are mixed and the lenses look like bow ties.
- A look at him alone: `blender -b --factory-startup assets/hero/spidey.blend -P blender/hero/look.py -- out.png front|q|back|face|chest|hand [percent] [mood]`.

**How he moves.** Three files, each with its own check.

- `path.py` (`python blender/hero/path.py` prints "path ok"): where his chest is, 30 times a second, from a real pendulum: a speed, a line length, where the line is fixed, when he lets go. Nothing is drawn by hand, so the arcs have weight by themselves. Its checks: never nearer than 3 m to a wall, never under 9 m, 20 to 40 frames in the air between two lines, no jump in the path. The line turns round a point INSIDE the street and is only drawn to the wall, or he curls into the wall.
- `act.py` (`python blender/hero/act.py` prints "act ok"): the pose. A hand is a PLACE, solved with two bones, the elbow's side named; a thigh is a direction, a knee and a foot one angle each; the spine is one bend shared by three bones; the head looks AT a point in the world. All channels are eased keys rounded by a gaussian; legs come two frames after the trunk, the head goes before the arm.
- `posechk.py` (needs Blender, prints "pose ok"): one pose is put on the rig and every joint is compared with Blender's. **Run it first when a pose looks wrong.** The MPFB rig comes with its bones in XYZ angles: turns keyed as quaternions were ignored without any error, and for an hour the arms hung beside the web. `swing.py` sets every bone to QUATERNION before it keys.
- `swing.py` is the shot (156 frames, five cameras): `blender -b --factory-startup assets/hero/spidey.blend -P blender/hero/swing.py -- <out folder> <percent> <samples> <0-155 | 0,18,27 | every6> [blur 0|1]`. Every story frame comes from the path's own cues (lowest point, letting go, the catch), never a typed number. It skips frames that are already there.

**What a swing needs to read** (each of these was wrong once):

- On a line the whole body hangs ALONG it (85% of the way from upright to the line), the holding arm nearly straight, the other arm trailing low, one knee up, the other leg long. Upright with both arms out is a man standing in the air.
- Between two lines he is loose: knees come up, the chest turns to the next wall, the eyes go there three frames before the arm.
- No T, ever. A free elbow hangs down; when he falls the hands come up in FRONT of him with bent elbows.
- A web is a tube drawn again for every frame (one shape a frame), so it bends and blurs; it is never thinner than three dots on the screen; it throws no shadow; a line he lets go springs back toward its wall; a line shot at nothing runs out, slows, goes limp and falls as a rope.
- The hand that shoots points along the line it shoots, and he looks where it goes.
- No wall in his colours. On red brick he was gone; the towers are sand, grey-blue and stone, so red and blue are only him.
- Cameras travel with him and turn round him. From behind, the lens lies low behind his back and is aimed ABOVE him, so that he is whole in the lower half and the place the line goes to is in the upper half. A camera aimed at the wall loses him out of the bottom of the picture.
- The joke pose is a still one: the line falls, he looks at his own wrist, then straight at us with the lenses wide, and only then drops, while the camera stays where it is so he leaves through the bottom edge.
- Motion blur: `shutter` 0.4, four steps. The scene takes about 2.6 GB on the graphics card at half size; the card has 4 GB, so look at `nvidia-smi` before a long run.

The street is `blender/hero/street.py` (`street.build()`): the last street of a city, towers with real windows, then low houses, lawns and trees to the horizon.
