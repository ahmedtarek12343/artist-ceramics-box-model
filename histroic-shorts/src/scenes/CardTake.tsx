import React from "react";
import { interpolate, useCurrentFrame } from "remotion";
import { Pose } from "../characters/Figure";
import { Hero, HeroProps, HeroWho, heroJoints } from "../characters/Hero";
import { CineStage } from "../comic3d/CineStage";
import L from "../data/cardtake.layout.json";

// Cards for a Blender set (blender/cards): a take is drawn here twice, `pass` "color" (the cards alone on black, no lens
// effects) and "matte" (their mask in white); scripts/card_cut.py joins the two into cut-outs that stand in the set.
// The camera never moves and looks square on: the picture is a flat drawing, Blender's camera does the filming.
// Cards that touch each other are drawn together in ONE take (one cut-out), so the contact is solved here, on the cards.
const ease = (f: number, a: number, b: number) => interpolate(f, [a, b], [0, 1], { extrapolateLeft: "clamp", extrapolateRight: "clamp", easing: (t) => t * t * (3 - 2 * t) });
const mix = (a: number, b: number, t: number) => a + (b - a) * t;
type Pt = [number, number];
/** The arm angles [upper, fore] that put the hand of an arm (shoulder `sh`, bone lengths `l1`, `l2`) on `to`; `bend` 1 or -1 picks the elbow's side. */
const armTo = (sh: Pt, l1: number, l2: number, to: Pt, bend = 1): [number, number] => {
  const dx = to[0] - sh[0];
  const dy = to[1] - sh[1];
  const d = Math.min(l1 + l2 - 1e-3, Math.max(Math.abs(l1 - l2) + 1e-3, Math.hypot(dx, dy)));
  const base = Math.atan2(dx, -dy); // 0 hangs straight down, 90 degrees points to +x
  const a = Math.acos((l1 * l1 + d * d - l2 * l2) / (2 * l1 * d)) * bend;
  const el: Pt = [sh[0] + Math.sin(base + a) * l1, sh[1] - Math.cos(base + a) * l1];
  return [((base + a) * 180) / Math.PI, (Math.atan2(to[0] - el[0], -(to[1] - el[1])) * 180) / Math.PI];
};
const dist = (a: Pt, b: Pt) => Math.hypot(a[0] - b[0], a[1] - b[1]);

const Move: React.FC<{ f: number }> = ({ f }) => {
  // he hears something behind him, turns his head to it, sets his feet and brings the fist up
  const look = ease(f, 4, 16);
  const set = ease(f, 14, 30);
  const fist = ease(f, 22, 40);
  const pose: Partial<Pose> = {
    turn: mix(34, 22, set),
    headTurn: mix(34, -6, look) + 10 * set,
    lean: mix(0, 4, set),
    legR: [mix(9, 18, set), mix(1, 4, set)],
    legL: [mix(-9, -14, set), mix(-1, -4, set)],
    armR: [mix(16, 64, fist), mix(20, 150, fist)],
    fingR: { c: mix(0.35, 1, fist), s: 0.1, t: mix(0.4, 0, fist) },
    armL: [mix(-14, -24, set), mix(-16, -44, set)],
    fingL: { c: mix(0.35, 1, set), s: 0.1, t: 0.2 },
  };
  return <Hero who="sentry2" shadow={false} glow={0} frame={f} fps={30} pose={pose} mood={set > 0.5 ? "angry" : "neutral"} expr={fist > 0.6 ? "grit" : look > 0.3 && set < 0.5 ? "suspicious" : undefined} wind={0.25 + 0.45 * set} />;
};

const Pair: React.FC<{ f: number }> = ({ f }) => {
  // the Sentry has Doom by the chest, one-handed; Doom is pushed back on his heels with a hand on that wrist
  const xS = -0.78;
  const xD = 0.7;
  const doomPose: Partial<Pose> = { lean: -9, legR: [16, 6], legL: [-4, -12] };
  const D = heroJoints("doom", doomPose);
  const chest: Pt = [xD - D.chest[0] - 0.08, D.chest[1] + 0.02]; // Doom faces -x: his joints mirror
  const base: Partial<Pose> = { turn: 26, lean: 7, legR: [20, 4], legL: [-16, -4] };
  const S0 = heroJoints("sentry2", base);
  const armR = armTo([xS + S0.armR.sh[0], S0.armR.sh[1]], dist(S0.armR.sh, S0.armR.el), dist(S0.armR.el, S0.armR.ha) + 0.1, chest, -1);
  const S1 = heroJoints("sentry2", { ...base, armR });
  // (his forearm, not his wrist: the wrist is at Doom's own shoulder, and an arm cannot fold onto its own shoulder)
  const wrist: Pt = [xS + mix(S1.armR.el[0], S1.armR.ha[0], 0.4), mix(S1.armR.el[1], S1.armR.ha[1], 0.4) - 0.03];
  // Doom's near arm (mirrored, so solve it in his own unmirrored space) comes up onto the Sentry's wrist
  const dArm = armTo(D.armR.sh, dist(D.armR.sh, D.armR.el), dist(D.armR.el, D.armR.ha) + 0.06, [xD - wrist[0], wrist[1]], -1);
  return (
    <>
      <Hero who="doom" position={[xD, 0, 0]} facing={-1} shadow={false} frame={f} fps={30} pose={{ ...doomPose, armR: dArm, fingR: { c: 0.8, s: 0.1, t: 0.6 }, armRFront: true, armL: [-30, -60] }} mood="wide" head={-8} />
      <Hero who="sentry2" position={[xS, 0, 0.06]} shadow={false} glow={0} frame={f} fps={30} pose={{ ...base, armR, fingR: { c: 0.75, s: 0.1, t: 0.7 }, armRFront: true, armL: [-26, -70], fingL: { c: 1, t: 0 } }} mood="angry" expr="grit" gaze={[1.2, 0]} wind={0.3} />
    </>
  );
};

/** One character standing ready, three-quarter, for a look still on a new set (the take is named after him). */
const Stand: React.FC<{ f: number; who: HeroWho; look?: Partial<HeroProps> }> = ({ f, who, look }) => (
  <Hero who={who} shadow={false} glow={0} frame={f} fps={30} blink={0} item wind={who === "scarlet" ? 0.3 : 0.6} mood="angry" gaze={[1, 0]}
    pose={{ turn: 26, headTurn: 8, lean: 4, legR: [17, 4], legL: [-13, -4], armR: [24, 118], fingR: { c: 1, t: 0 }, armL: [-24, -46], fingL: who === "s2099" ? { c: 0.25, s: 0.5, t: 0.5 } : { c: 0.8, t: 0.2 }, toeR: 30, toeL: -10 }} {...look} />
);

export const CardTake: React.FC<{ pass?: "color" | "matte"; take?: "move" | "pair" | "stand"; who?: HeroWho; look?: Partial<HeroProps> }> = ({ pass, take = "move", who = "sentry2", look }) => {
  const f = useCurrentFrame();
  const fov = 12;
  const dist0 = L.span / 2 / Math.tan((fov * Math.PI) / 360);
  return (
    <CineStage camera={{ position: [0, L.centerY, dist0], lookAt: [0, L.centerY, 0], fov }} {...(pass ? { sky: "#000000", exposure: 1, bloom: 0, vignette: 0, grain: 0, matte: pass === "matte" } : { sky: "#59627A" })}>
      <hemisphereLight args={["#FFFFFF", "#B8B0C0", 1.3]} />
      <directionalLight position={[-4, 8, 9]} intensity={2.2} color="#FFF4E0" />
      {take === "pair" ? <Pair f={f} /> : take === "stand" ? <Stand f={f} who={who} look={look} /> : <Move f={f} />}
    </CineStage>
  );
};
