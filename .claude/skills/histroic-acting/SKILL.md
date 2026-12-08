---
name: histroic-acting
description: The channel owner's animation and acting rules for Histroic Shorts. Animate the EXISTING 2D hero cards inside the 3D sets (never redesign them) so they move and react like cartoon actors, with gaze, anticipation, follow-through, flinches, hand contact and idle life. Use whenever building or revising any scene with characters, or when the user says the characters look stiff, frozen, like cut-outs, or asks for better animation, acting, reactions, walking, fights or interactions.
---

# Histroic acting: animate the existing characters

The characters are finished designs. **Never redesign, remodel, recolour or replace them, and never turn them into
3D humanoids.** The job is movement and acting only: body language, faces, eyes, hands, walks, action, object and
character interactions, transitions, timing.

The bar: every character feels like a professionally animated 2D cartoon actor living in the 3D world, never a still
picture sliding around. A simple action done beautifully beats a complex one done badly.

## Non-negotiable rules
1. No design changes, no remodelling, no 3D conversion.
2. No frozen faces: blinks at varied intervals, eyes on what matters, brows acting.
3. No rigid puppets: anticipation before every big move, follow-through and settle after, overlapping body parts.
4. Not every action on the same timing: sharp for impacts and reactions, eased for relaxed moves, holds so poses read.
5. Walks and runs fit the mood (normal, fast, run, sneak, angry, tired, confident, nervous); never one generic cycle.
6. Hands never motionless during expressive acting; props never pass through hands; the grip stays on the prop.
7. No sliding or floating feet, no teleporting into a pose (falls show cause, loss of balance, impact, recovery).
8. No instant stops after big moves.
9. Every character reacts to relevant events (a flash, a sound, another character, a moving object).
10. Characters who interact acknowledge each other (eye contact, a glance, a touch, a reaction to the reaction).
11. Inspect the rendered frames, not just the keys. Fix the animation itself, never hide a defect with the camera.

## Principles to apply on every action
- **Anticipation:** knees bend before a jump, the arm goes back before a punch or throw, the body leans before a run,
  eyes lead a turn, the eyes find an object before the hand reaches for it.
- **Overlap in a turn or a look:** eyes first, then head, shoulders, torso, arms settle last.
- **Follow-through:** arms and hands carry a little past the pose and settle; capes and hair lag.
- **Squash and stretch:** subtle, on impacts, landings and big energy, keeping the character's proportions.
- **Easing:** eased in and out for ordinary moves; sharp timing for sudden reactions and hits; holds and pauses so
  expressions and key poses register.
- **Secondary action and micro-expressions:** a quick brow raise on noticing something, a squint when suspicious, a
  small smile after success, a blink after a surprise, a downward glance when embarrassed. Subtle and on purpose.
- **Idle life always on:** breathing, small weight shifts and head tilts, blinks, small gaze shifts; sitting
  characters adjust and glance too. Never distracting, always supporting the main action.

## Recipes
- **Gesture:** prepare, start, main action, peak pose (hold 8-12 frames), follow-through, relax.
- **Pick up:** look at it, reach, place the hand, contact, grip, lift, adjust posture for its weight.
- **Put down:** move toward the surface, align, contact, release, hand away.
- **Touch a person (hand on a shoulder):** look at them, reach over (the hand comes in from above, never sweeping
  across their body), set it down, a small press on contact, settle; the other one looks up, reacts, leans in.
- **Sit:** position, bend the legs, lower, contact the seat, settle.
- **Punch / throw:** anticipation, body preparation, weight transfer, arm acceleration, contact, follow-through, recovery.
- **Hit reaction:** torso, head, arms and legs react together, a brief impact pose, then recovery (never just slide back).
- **Jump:** anticipation, compression, take-off, air, landing anticipation, impact (squash), recovery.
- **Fall:** a cause, the centre of weight shifts, arms react, gravity (accelerating, not eased), impact, buckle, settle.

## How to do it in this codebase (histroic-shorts)
`Hero` (src/characters/Hero.tsx) already gives every card breathing, blinks, eye darts and head tilts, also when a
`pose` is passed. On top of that it takes acting props:
- `gaze: [x, y]` (about -2..2, x right / y up, mirrored automatically for `facing={-1}`) replaces the random eye darts
  with a target; small darts stay around it.
- `blink: 0..1` adds a blink or a squeeze on top of the idle blinks.
- `brow: -1..1` knits or lifts the brows for micro-expressions.

Helpers in src/scenes/SurviveDoomsday.tsx (copy them into new scenes):
- `lookAt(eye, target)` gives the gaze from a card's eye point to any world point; `eyeOf(who, at, pose)` finds the eye.
- `gz([[frame, gaze], ...])`: eyes jump to each new target in a few frames (eyes lead; key the head a few frames later).
- `blinkAt(...frames)`, `squeeze(frame, n)` (eyes shut on an impact), `bump(frame, up, down)` (rise fast, settle slow:
  flinches, brow flicks, recoils).
- `keyed(F, [[frame, pose, ease], ...])` with eases `io`, `out`, `in`, `snap`, `back`; add an anticipation key before
  and a follow-through key after every big pose. Keep keys in increasing frame order.
- `reachArm(who, pose, "armL" | "armR", target)` is a two-bone IK that puts a wrist on a point (hands on shoulders,
  on props). `man(..., { sq })` squashes a card from its feet (landings, flinches).
- `Doom` takes `head` (a tilt at the neck); its eye glows follow it.

## Workflow per shot
1. Understand the action, the intention and the emotion.
2. Key poses first, then the main action with real timing and spacing.
3. Face: eyes, brows, mouth and gaze, coordinated with the action.
4. Secondary motion, follow-through, micro-interactions.
5. Object and character contact (hand placement, grip, no intersections).
6. Smooth the transitions (no snapping, no limbs changing without a visible path).
7. Render check stills around pose changes, contacts, impacts, turns and transitions; look for jitter, clipping,
   snapping, a hand crossing a body. Then the full low-quality preview, then notes, then the final render.
