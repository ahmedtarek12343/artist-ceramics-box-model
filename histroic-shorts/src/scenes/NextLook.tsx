import React from "react";
import { Fing, Pose } from "../characters/Figure";
import { HeroExpr } from "../characters/faceHero";
import { FaceMood } from "../characters/face";
import { Hero, heroJoints, HeroWho } from "../characters/Hero";
import { armAt, Pt, shoulder } from "../characters/motion";
import { CineStage } from "../comic3d/CineStage";

// The first picture of an idea, as a still, before any script: two of our heroes, and one hand of the first ON the second. Everything is a prop,
// so a pose is changed without a new bundle (scripts/next_look.py draws the passes and puts a background behind them).
type Man = { who: HeroWho; at: Pt; rot?: number; face?: 1 | -1; pose?: Partial<Pose>; hands?: { armR?: Pt; armL?: Pt }; fingR?: Fing; fingL?: Fing; mood?: FaceMood; expr?: HeroExpr; gaze?: Pt; blink?: number; brow?: number; talk?: number; wind?: number };
type Props = { pass?: "color" | "matte"; only?: 0 | 1; span?: number; men?: Man[]; /** the spot on the second one's head the first one's fist lands on (head units) */ spot?: Pt };

const turnBy = ([x, y]: Pt, deg: number): Pt => {
  const a = (deg * Math.PI) / 180;
  return [x * Math.cos(a) - y * Math.sin(a), x * Math.sin(a) + y * Math.cos(a)];
};
/** `at` is where the middle of a man's HEAD is in the picture: his place follows from it. */
const placed = (m: Man) => {
  const { hands, ...rest } = m;
  const h = heroJoints(m.who, {}).h;
  let pose: Partial<Pose> = { turn: 0, headTurn: 0, lean: 0, head: 0, legR: [7, 1], legL: [-7, -1], ...m.pose };
  for (const k of ["armR", "armL"] as const) {
    const p = hands?.[k];
    if (p) pose = { ...pose, ...armAt(m.who, pose, k, ((s) => [s[0] + p[0] * h, s[1] + p[1] * h] as Pt)(shoulder(m.who, pose, k))) };
  }
  const f = m.face ?? 1;
  const c = heroJoints(m.who, pose).head(0, 0.2);
  const o = turnBy([c[0] * f, c[1]], m.rot ?? 0);
  return { ...rest, pose, f, o: [m.at[0] - o[0], m.at[1] - o[1]] as Pt };
};

export const NextLook: React.FC<Props> = ({ pass, only, span = 2.6, men = [], spot = [0.12, 0.02] }) => {
  const [a0, b] = men.map(placed);
  if (!a0) return null;
  let a = a0;
  if (b) {
    const j = heroJoints(b.who, b.pose).head(spot[0], spot[1]);
    const w = turnBy([j[0] * b.f, j[1]], b.rot ?? 0);
    const l = turnBy([b.o[0] + w[0] - a.o[0], b.o[1] + w[1] - a.o[1]], -(a.rot ?? 0)); // that spot, in the first one's own space
    a = { ...a, pose: { ...a.pose, ...armAt(a.who, a.pose, "armR", [l[0] * a.f, l[1]]), armRFront: true } };
  }
  const fov = 12;
  return (
    <CineStage camera={{ position: [0, 0, span / 2 / Math.tan((fov * Math.PI) / 360)], lookAt: [0, 0, 0], fov }} {...(pass ? { sky: "#000000", exposure: 1, bloom: 0, vignette: 0, grain: 0, matte: pass === "matte" } : { sky: "#59627A" })}>
      <hemisphereLight args={["#FFFFFF", "#B8B0C0", 1.3]} />
      <directionalLight position={[-4, 8, 9]} intensity={2.2} color="#FFF4E0" />
      {[a, b].map((m, i) =>
        m && (only === undefined || only === i) ? (
          <group key={i} position={[m.o[0], m.o[1], i ? -0.6 : 0]} rotation={[0, 0, ((m.rot ?? 0) * Math.PI) / 180]}>
            <Hero who={m.who} facing={m.f} shadow={false} glow={0} fps={30} pose={{ ...m.pose, fingR: m.fingR, fingL: m.fingL }} mood={m.mood} expr={m.expr} gaze={m.gaze ?? [0, 0]} blink={m.blink ?? 0} brow={m.brow} talk={m.talk} wind={m.wind ?? 0} />
          </group>
        ) : null,
      )}
    </CineStage>
  );
};
