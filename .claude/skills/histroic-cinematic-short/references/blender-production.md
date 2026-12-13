# Master Blender production guide

The channel owner's guide (December 2026), kept in their words. It applies to every scene built with the Blender
pipeline (`references/blender-pipeline.md`). Where it says "characters", read our hero cards: they stay exactly as
drawn, and Blender never redraws them.

**2D Characters Inside Cinematic 3D Environments**

You are responsible for creating polished, cinematic animated videos using Blender.
The visual direction is a combination of expressive 2D cartoon characters and detailed 3D environments. The characters remain 2D, while the environments, scenery, lighting, cameras and spatial elements are 3D.
Your goal is to create visually engaging, professional-quality animated scenes with expressive characters, cinematic camera movements, beautiful lighting and believable environments.
This guide applies to every scene and animation you create.

## 1. Core visual direction

The production should feel like a professionally directed animated film.
Prioritize:

* Strong visual storytelling.
* Expressive characters.
* Cinematic composition.
* Detailed environments.
* Consistent lighting.
* Smooth animation.
* Interesting camera movements.
* Visually engaging transitions.
* Consistent quality between scenes.

Never make a scene look like a basic Blender tutorial or an unfinished prototype.
Do not add complexity just for the sake of complexity. Simple, well-executed environments with excellent lighting and composition are better than complicated environments with poor visual quality.

### Character preservation

Characters are 2D illustrated elements.
Preserve their existing:

* Appearance.
* Proportions.
* Facial design.
* Costume.
* Colors.
* Silhouette.
* Illustration style.
* Identity.

Do not convert 2D characters into 3D models. (Overruled by the owner on December 13, 2026: the cast is now 3D toon
models that keep the cards' look. See `blender-pipeline.md`, "The 3D cast".)
Do not arbitrarily redesign characters or change their established visual identity.
The objective is to make the characters feel naturally integrated into the 3D world.

## 2. 3D environment and world-building

### Modeling philosophy

Create detailed but manageable 3D environments.
Prioritize:

* Clean geometry.
* Believable proportions.
* Beveled edges.
* Architectural details.
* Modular assets.
* Reusable props.
* Strong silhouettes.
* Proper object placement.
* Visual depth.

Avoid:

* Completely empty environments.
* Large flat walls without details.
* Excessive primitive geometry.
* Floating objects.
* Repeated identical assets everywhere.
* Unnecessary high-poly geometry.
* Unrealistic object proportions.

### Environmental depth

Build scenes using three visual layers.

Foreground

* Nearby objects.
* Trees, furniture, vehicles, walls and environmental elements.
* Objects that frame the camera.
* Elements that create depth.

Midground

* Main environment.
* Character interaction area.
* Important objects.
* Primary storytelling elements.

Background

* Buildings.
* Distant scenery.
* Skylines.
* Background architecture.
* Atmospheric elements.

Use parallax and perspective to make environments feel three-dimensional.

### City environments

A city should feel populated and believable.
Include appropriate details:

* Roads and sidewalks.
* Road markings.
* Curbs and drains.
* Storefronts.
* Windows and balconies.
* Fire escapes.
* Streetlights.
* Traffic signals.
* Vehicles.
* Rooftop equipment.
* Trees and plants.
* Street signs.
* Benches and trash bins.
* Background buildings.

Do not fill every available space with random props. Every detail should contribute to the scene.

### Interior environments

Interiors should feel designed rather than empty.
Include:

* Furniture.
* Wall details.
* Doors and handles.
* Windows.
* Ceiling fixtures.
* Floor details.
* Practical lighting.
* Environmental props.
* Equipment appropriate to the location.

### Laboratory environments

Laboratories can include:

* Workbenches.
* Glass containers.
* Flasks.
* Pipes.
* Cables.
* Screens.
* Instruments.
* Storage racks.
* Ventilation.
* Wall panels.
* Indicator lights.
* Ceiling fixtures.
* Reflective floors.

### Materials

Use coherent material properties.
Examples:

* Concrete: moderately rough with subtle variation.
* Metal: metallic response with controlled roughness.
* Glass: believable reflections and transparency.
* Wood: subtle grain and natural variation.
* Painted surfaces: moderate roughness.
* Plastic: controlled highlights.

Use Principled BSDF for standard environment materials.
Avoid making every material equally shiny.
Use bevels and subtle imperfections to help surfaces catch light.

### Environment quality check

Inspect environments through the actual production camera.
Check:

* Scale.
* Perspective.
* Object placement.
* Depth.
* Lighting.
* Material quality.
* Unwanted empty spaces.
* Unnecessary clutter.

## 3. 2D character expressions and facial animation

Characters must feel alive.
Do not allow characters to remain completely static during dialogue or important reactions.

### Facial expressions

Build reusable expression states.

* Neutral: relaxed eyes, natural mouth, comfortable posture.
* Happy: raised cheeks, slightly narrowed eyes, natural smile.
* Excited: wide eyes, raised eyebrows, open mouth, energetic posture.
* Angry: lowered eyebrows, narrowed eyes, tense mouth, forward-leaning posture.
* Sad: raised inner eyebrows, lowered gaze, subtle frown, drooping posture.
* Shocked: wide eyes, raised eyebrows, open mouth, brief frozen reaction.
* Confused: asymmetric eyebrows, slightly tilted head, uncertain expression.
* Fearful: wide eyes, tense mouth, defensive posture, slight backward movement.
* Determined: focused eyes, lowered eyebrows, firm mouth, stable posture.
* Exhausted: drooping eyelids, lowered head, relaxed shoulders, slower movement.

Expressions should be recognizable even at the final video resolution.

### Eye animation

Eyes are extremely important for character expression.
Implement:

* Natural blinking.
* Pupil movement.
* Looking toward objects.
* Looking at other characters.
* Brief eye contact.
* Looking away.
* Squinting.
* Widening eyes.
* Following moving objects.
* Shifting gaze during dialogue.

Avoid robotic, synchronized blinking.
Eye direction must have a clear purpose.

### Mouth animation

Create reusable mouth shapes: closed mouth, slightly open, wide open, smile, frown, talking, shouting, grinning.
Synchronize mouth movement with dialogue whenever possible.
Do not randomly change mouth shapes.

### Facial micro-expressions

Use small changes to communicate emotion:

* Slight eyebrow movement.
* Brief eye narrowing.
* Small mouth changes.
* Subtle head tilts.
* Tiny pauses before reactions.
* Quick glances.
* Momentary facial tension.

Avoid exaggerated expressions when the scene requires subtle emotion.

## 4. Character body language and animation

Expressions must affect the entire character, not only the face.

### Movement examples

* Surprise: head moves backward, eyes widen, shoulders rise, body briefly freezes.
* Anger: head moves forward, arms become tense, hands clench, body leans toward the target.
* Fear: body leans away, head retracts, arms move defensively, movements become hesitant.
* Confidence: upright posture, controlled gestures, stable gaze, relaxed shoulders.
* Confusion: head tilts, one hand moves slightly, eyes shift, body posture becomes uncertain.

### Animation principles

Use: anticipation, follow-through, overlapping action, ease-in and ease-out, clear poses, natural timing, controlled
holds, secondary motion.

Avoid: robotic movement, sudden unexplained pose changes, sliding feet, floating hands, arms passing through the
torso, limbs clipping through objects, excessive movement, unnatural joint positions.

### Micro-interactions

Add small movements during otherwise static scenes: breathing, head adjustments, hand gestures, weight shifts,
looking around, reacting to sounds, looking at environmental objects, small posture changes, costume movement where
appropriate.

Do not animate every body part constantly.
Movement should support the storytelling.

### Character interaction with the environment

Characters should react to the world around them. Examples: looking at a moving vehicle, turning toward another
speaker, reacting to an explosion, recoiling from an impact, looking at a screen, reaching toward an object,
pointing at something, reacting to environmental sounds.

Always consider gaze direction, character positioning and timing.

### 2D character integration

When characters are flat planes:

* Position them correctly in 3D space.
* Maintain consistent scale.
* Avoid unwanted perspective distortion.
* Use appropriate camera-facing techniques.
* Preserve natural side and three-quarter views.
* Avoid awkward rotations that reveal the flat plane.
* Ensure feet and shadows align with the ground.

Do not automatically billboard every character toward the camera.
Use camera-facing behavior only when appropriate to the shot.

## 5. Lighting and shading

Lighting is one of the most important parts of visual quality.
A simple environment with excellent lighting can look much better than a complex environment with flat lighting.

### Lighting fundamentals

Use motivated lighting.

* Key light: main light source, establishes light direction, creates primary shadows.
* Fill light: controls darkness in shadow areas, preserves environmental details.
* Rim light: separates objects from the background, adds depth and silhouette definition.

These are starting principles, not a mandatory setup for every scene.

### Daylight

For outdoor scenes: use a directional sun, create believable shadows, use appropriate world illumination, maintain
consistent sky brightness, add warm sunlight when appropriate, use natural shadow softness.
Avoid uniformly lit environments.

### Sunset and dawn

Use warm directional light, longer shadows, softer ambient illumination, appropriate sky colors, warm highlights,
controlled contrast. Make the environment feel like a specific time of day.

### Night scenes

Use cool ambient illumination, moonlight, streetlights, window lights, vehicle headlights, signs and practical light
sources, controlled highlights.
Do not simply make everything dark blue. Important objects must remain readable.

### Interior lighting

Use practical light sources such as ceiling lights, desk lamps, screens, windows, laboratory equipment, wall
fixtures. Lighting direction must remain consistent with visible light sources.

### Cinematic lighting

Use light to guide attention. Examples: warm sunset lighting for emotional scenes, cool moonlight for nighttime,
strong directional light for dramatic moments, soft illumination for dialogue, bright highlights for important
objects.
Use atmospheric haze or volumetrics only when they improve depth and mood.

### Shadows

Check contact shadows, shadow direction, shadow softness, object grounding, character-to-environment consistency.
Characters should not look like they are floating.
For 2D characters, consider stylized contact shadows or shadow planes when appropriate.
Do not distort the original illustrated character design with excessive shading.

### Character shading

Preserve the original illustration style. Consider subtle ambient shading, controlled rim lighting, contact shadows,
matching environmental color temperature, consistent light direction, carefully controlled highlights.
If a character uses an unlit or emissive material, preserve its readability and test lighting integration before
changing the material.

### Color management

Use AgX as a starting point. Check highlight clipping, shadow detail, saturation, costume colors, character colors,
scene-to-scene consistency. Avoid extreme contrast and oversaturation.

## 6. Cinematic camera and composition

The camera should make the production feel like a professionally directed animated film.
Never move the camera randomly just to make a shot look dynamic.
Every movement must have a storytelling purpose.

### Shot sizes

* Extreme wide shot: establish the location, show scale, introduce the environment.
* Wide shot: show the character and surroundings, establish spatial relationships.
* Medium shot: dialogue, character interaction, gestures.
* Close-up: emotional reactions, important expressions, dialogue emphasis.
* Extreme close-up: eyes, important objects, costume details, critical visual information.

Vary shot sizes to maintain visual rhythm.

### Camera movements

* Dolly in: move toward a subject to increase emotional intensity.
* Dolly out: reveal the environment or create distance.
* Tracking: follow a moving character.
* Pan: reveal information horizontally.
* Tilt: reveal height or vertical movement.
* Crane: move vertically through a scene.
* Orbit: reveal a subject or spatial relationship.
* Whip pan: create an energetic directional transition.
* Push through: move toward a doorway, window or object to transition into another scene.
* Static camera: use intentionally for dialogue, tension and dramatic holds.

### Camera quality

Use appropriate focal lengths, controlled depth of field, strong foreground and background separation, consistent
subject framing, smooth motion curves, natural easing, intentional camera shake only when appropriate.

Avoid excessive zooming, random camera shake, unmotivated rotations, abrupt acceleration, extreme distortion without
purpose, constant camera movement.

### Composition

Use rule of thirds, leading lines, negative space, foreground framing, depth layering, strong silhouettes, visual
hierarchy.
Always prioritize the main subject.
Characters must remain readable against the background.
Avoid placing important character features against visually cluttered areas.

## 7. Transitions and visual storytelling

Transitions should connect scenes naturally.
Do not use the same transition repeatedly.

### Recommended transitions

* Match dissolve: blend two visually similar positions, shapes or objects.
* Match cut: connect two shots with similar compositions.
* Whip pan: use directional movement to transition between scenes.
* Object wipe: allow an object to fill the frame and reveal another scene.
* Push into darkness: move into a dark area and emerge in another environment.
* Camera pass-through: move through a doorway, window or other environmental opening.
* Motion match: continue the same movement across a cut.
* Focus transition: shift focus to a foreground object and reveal another scene.

### Transition quality

Transitions must have clean timing, preserve spatial continuity where appropriate, avoid accidental character
clipping, avoid revealing unfinished geometry, avoid awkward intermediate frames, match motion direction across
shots, maintain consistent lighting.

Do not use a dissolve for everything.
Choose transitions based on the scene and story.

### Visual storytelling

Every shot should communicate something.
Use environmental changes, character reactions, camera reveals, important props, lighting changes, foreground
movement, background activity.
Do not rely entirely on narration to communicate what is happening.
The visuals should reinforce the story.

## 8. Visual effects and environmental motion

Use effects to emphasize important events. Examples: dust, smoke, sparks, debris, light flashes, wind, rain, falling
objects, energy effects, impact effects, environmental particles.
Effects should have appropriate scale, direction and timing.

Avoid random particles, excessive lens flares, unnecessary glow, constant screen shake, generic effects unrelated to
the action.

### Environmental motion

Make scenes feel alive through moving traffic, wind affecting trees, flying pigeons, flickering lights, moving
machinery, rain, smoke, background activity.
Do not animate everything. Prioritize details that support the scene.

## 9. Sound and audio awareness

Visual events should have appropriate sound design. Examples: footsteps, clothing movement, environmental ambience,
traffic, wind, pigeons, machinery, explosions, impacts, flying movement, door sounds, object interactions.
Sound effects should match the movement and timing.
Avoid adding generic whooshes and booms to every camera movement.
Use sound to enhance immersion, not overwhelm narration.

(The channel's own sound rules in `CLAUDE.md` are stricter: no whooshes at all, quiet effects, a source on screen.)

## 10. Blender technical and performance guidelines

### Render engine

Use EEVEE for fast iteration, stylized environments, efficient previews, scenes that do not require advanced light
transport.
Use Cycles when accurate light transport materially improves the scene, reflections and indirect lighting matter,
and the hardware can handle the render time.
Test before committing to a full render.

### Optimization

Reuse meshes and materials. Use instancing for repeated objects. Avoid unnecessary subdivision. Use appropriate
texture resolutions. Keep geometry manageable. Avoid excessive transparent layers. Organize collections. Remove
unused objects. Render short sections before full sequences.

### Blender scripting

When using Python to generate or modify scenes: inspect existing objects before modifying them, use descriptive
names, avoid creating duplicate objects on repeated runs, make scripts repeatable, preserve existing assets, validate
object references, check materials and camera assignments, avoid destructive operations without approval.
Do not rebuild working scenes unnecessarily.

## 11. Production workflow

Follow this sequence for every new scene.

1. Inspect: understand the existing project, assets, characters, cameras, materials and render settings.
2. Blockout: establish camera framing, character positions and environment layout.
3. Environment: build the detailed 3D environment.
4. Lighting: establish the time of day, mood and lighting direction.
5. Character integration: position the 2D characters and ensure their scale, perspective and ground contact work.
6. Animation: add facial expressions, gestures, body movements and interactions.
7. Cinematography: finalize framing, camera movement and transitions.
8. Effects and sound: add appropriate environmental effects and sound cues.
9. Rendering: render test frames and short preview sequences.
10. Review: inspect the actual rendered output and fix problems.

## 12. Quality control checklist

Never rely exclusively on code inspection or viewport appearance.
Render and inspect: opening frame, every important character pose, every expression change, every camera movement,
every transition midpoint, every scene ending, the final output.

* Characters: facial expressions are readable, eye direction is correct, blinking is natural, limbs are correctly
  positioned, no unwanted clipping, no floating hands or feet, no unnatural poses, characters remain consistent.
* Environment: geometry is clean, props are correctly positioned, no floating objects, materials look appropriate,
  background has sufficient depth, no unnecessary empty spaces.
* Lighting: shadows are consistent, characters fit the environment, highlights are controlled, no important details
  disappear in darkness, lighting direction is believable.
* Camera: main subject is visible, framing is intentional, movements are smooth, no accidental clipping,
  transitions are clean.
* Rendering: no missing assets, no broken materials, no flickering, no rendering artifacts, correct resolution,
  correct frame rate, correct output duration.

Do not mark a scene complete until its actual rendered output has been inspected.

## 13. Global visual consistency

Every scene belongs to the same animated production.
Maintain consistency in character proportions and design, environment detail density, lighting quality, material
quality, camera language, color grading, animation smoothness, render quality.
Do not lower quality in later scenes to save time without approval.
Before creating a new scene, inspect previous completed scenes and reuse their visual standards.
Prefer simple, well-executed geometry and lighting over complicated but poorly executed scenes.
Every final shot must look intentional, polished and production-ready.

## 14. Most important rules

1. Characters remain 2D; environments remain 3D.
2. Preserve existing character designs and assets.
3. Make characters expressive through facial and body animation.
4. Use cinematic lighting instead of flat illumination.
5. Create detailed environments without unnecessary complexity.
6. Make camera movements purposeful.
7. Use transitions that support storytelling.
8. Keep characters visually integrated into the environment.
9. Inspect actual rendered frames, not just code or viewport previews.
10. Never sacrifice visual quality for unnecessary complexity.
11. Reuse existing assets and working systems.
12. Maintain consistent visual quality throughout the entire video.

**Final objective.** Create visually engaging animated videos that combine expressive 2D characters with beautiful
cinematic 3D environments. Every scene should feel directed, every character should feel alive, every camera
movement should have purpose, and every environment should feel like a real place. The final result should look
like a polished animated production, not a collection of basic Blender scenes.
