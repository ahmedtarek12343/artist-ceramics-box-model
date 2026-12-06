import React from "react";
import { random } from "remotion";
import { Flare } from "../comic3d/CineStage";
import { InkShape, Ribbon } from "../comic3d/InkShape";
import { Pt, starburst } from "../comic3d/shapes";

// Drawn fight effects for the hero cards: every one sits in the card plane (x right, y up) at a point in the world,
// takes the frame it is sampled on (pass the on-twos frame so it crackles like the characters) and is seeded.

type V3 = [number, number, number];
const TAU = Math.PI * 2;
const clamp01 = (t: number) => Math.max(0, Math.min(1, t));

export type ImpactProps = {
  frame: number;
  start: number;
  at: V3;
  size?: number;
  /** The burst's outer colour, the hot layer inside it, the core. */
  color?: string;
  hot?: string;
  core?: string;
  life?: number;
  /** How many streaks fly out, how many sparks fall away. */
  rays?: number;
  sparks?: number;
  /** A shock ring that runs out past the burst. */
  ring?: boolean;
  /** Squash the burst along y (a hit on the ground). */
  squashY?: number;
};

/** A blow landing: a three-layer burst that pops and crackles, streaks thrown out from it, sparks that arc away and fall. */
export const Impact: React.FC<ImpactProps> = ({ frame, start, at, size = 1, color = "#FFC81E", hot = "#FF7A1E", core = "#FFFFFF", life = 14, rays = 14, sparks = 12, ring = false, squashY = 1 }) => {
  const f = frame - start;
  if (f < 0 || f > life + 8) return null;
  const q = f / life;
  const e = 1 - (1 - Math.min(1, q)) ** 2.4;
  const pop = (1 - 0.5 * Math.exp(-f / 1.4)) * (1 - clamp01((q - 0.55) / 0.45) ** 2);
  const k = Math.max(0.001, pop * size);
  const sd = `imp-${start}`;
  return (
    <group position={at}>
      {q < 1 ? (
        <group scale={[k, k * squashY, 1]}>
          <InkShape pts={starburst(0, 0, 0.72, 1.5, 13, `${sd}-a-${frame}`)} fill={color} ink={0.07} seed={`${sd}-a`} />
          <InkShape pts={starburst(0, 0, 0.5, 1.08, 11, `${sd}-b-${frame}`)} fill={hot} ink={0} z={0.006} />
          <InkShape pts={starburst(0, 0, 0.34, 0.78, 9, `${sd}-c-${frame}`)} fill={core} ink={0} z={0.012} />
        </group>
      ) : null}
      {/* streaks thrown outward: each has its own angle, length and start, and thins as it goes */}
      {q < 1
        ? Array.from({ length: rays }, (_, i) => {
            const r = (n: string) => random(`${sd}-r${n}-${i}`);
            const a = ((i + 0.6 * (r("a") - 0.5)) / rays) * TAU;
            const r0 = size * (1.25 + (2.2 + 2.4 * r("v")) * e);
            const len = size * (0.7 + 1.5 * r("l")) * (1 - 0.55 * q);
            const w = size * (0.05 + 0.07 * r("w")) * (1 - q) ** 0.8;
            const c = Math.cos(a);
            const s = Math.sin(a) * squashY;
            return <Ribbon key={`r${i}`} pts={[[c * r0, s * r0], [c * (r0 + len * 0.6), s * (r0 + len * 0.6)], [c * (r0 + len), s * (r0 + len)]]} width={(t) => w * (0.25 + 0.75 * Math.sin(Math.PI * Math.min(1, t * 1.6)) ** 0.7)} color={i % 3 === 0 ? color : core} z={-0.004} seed={`${sd}-ray${i}`} />;
          })
        : null}
      {/* sparks: short hot dashes on arcs, falling */}
      {Array.from({ length: sparks }, (_, i) => {
        const r = (n: string) => random(`${sd}-s${n}-${i}`);
        const t = f / (life + 8);
        if (t >= 1) return null;
        const a = r("a") * TAU;
        const v = size * (2.4 + 3.6 * r("v"));
        const pos = (tt: number): Pt => [Math.cos(a) * v * (1 - (1 - tt) ** 2), Math.sin(a) * v * (1 - (1 - tt) ** 2) * squashY - size * 2.4 * tt * tt];
        const p1 = pos(t);
        const p0 = pos(Math.max(0, t - 0.09));
        const w = size * (0.045 + 0.05 * r("w")) * (1 - t);
        return <Ribbon key={`s${i}`} pts={[p0, p1]} width={(tt) => w * (0.3 + 0.7 * tt)} color={i % 2 ? hot : color} z={0.02} seed={`${sd}-sp${i}`} />;
      })}
      {ring && q < 1 ? (
        <>
          <Ribbon pts={Array.from({ length: 40 }, (_, i) => [Math.cos((i / 40) * TAU) * size * (1.3 + 3.4 * e), Math.sin((i / 40) * TAU) * size * (1.3 + 3.4 * e) * squashY] as Pt)} closed width={size * 0.26 * (1 - q) ** 1.4 + 0.01} color={core} z={-0.008} seed={`${sd}-ring`} />
          <Ribbon pts={Array.from({ length: 34 }, (_, i) => [Math.cos((i / 34) * TAU) * size * (1.0 + 2.5 * e), Math.sin((i / 34) * TAU) * size * (1.0 + 2.5 * e) * squashY] as Pt)} closed width={size * 0.12 * (1 - q) ** 1.4 + 0.006} color={color} z={-0.007} seed={`${sd}-ring2`} />
        </>
      ) : null}
    </group>
  );
};

export type HeatBeamProps = {
  frame: number;
  from: Pt;
  to: Pt;
  z?: number;
  width?: number;
  /** The beam's edge, body, and white-hot core. */
  edge?: string;
  color?: string;
  hot?: string;
  core?: string;
  /** true once the beam has reached what it is burning: the splash at the far end. */
  hitting?: boolean;
  seed?: string;
  /** Size of the flash at the eye it leaves from; small keeps the face readable. */
  eye?: number;
  /** Size of the splash where it lands. */
  splash?: number;
};

/** Heat vision: a drawn beam with a dark edge, a body that ripples, a white core, slugs of light running down it and a splash where it lands. */
export const HeatBeam: React.FC<HeatBeamProps> = ({ frame, from, to, z = 0.12, width = 0.2, edge = "#7A0812", color = "#FF2A1A", hot = "#FF8A3A", core = "#FFF3E0", hitting = true, seed = "beam", eye = 1, splash = 1 }) => {
  const dx = to[0] - from[0];
  const dy = to[1] - from[1];
  const L = Math.hypot(dx, dy);
  if (L < 0.05) return null;
  const d: Pt = [dx / L, dy / L];
  const n: Pt = [-d[1], d[0]];
  const N = 26;
  const two = Math.floor(frame / 2);
  const wob = (i: number) => (i === 0 || i === N ? 0 : (random(`${seed}-w-${i}-${two}`) - 0.5) * width * 0.16);
  const line: Pt[] = Array.from({ length: N + 1 }, (_, i) => {
    const t = i / N;
    const o = wob(i);
    return [from[0] + dx * t + n[0] * o, from[1] + dy * t + n[1] * o] as Pt;
  });
  // narrow at the eye, full a little way out, ripples running toward the target
  const body = (k: number) => (t: number) => width * k * (0.3 + 0.7 * Math.min(1, t * 7)) * (1 + 0.16 * Math.sin(t * L * 9 - frame * 1.4));
  const at = (t: number, o = 0): Pt => [from[0] + dx * t + n[0] * o, from[1] + dy * t + n[1] * o];
  return (
    <group>
      <Ribbon pts={line} width={body(1.5)} color={edge} z={z - 0.004} seed={`${seed}-e`} />
      <Ribbon pts={line} width={body(1.0)} color={color} z={z} seed={`${seed}-b`} />
      <Ribbon pts={line} width={body(0.58)} color={hot} z={z + 0.004} seed={`${seed}-h`} />
      <Ribbon pts={line} width={body(0.26)} color={core} z={z + 0.008} seed={`${seed}-c`} />
      {/* slugs of light running down the beam */}
      {[0, 1, 2, 3].map((i) => {
        const t = (frame * 0.085 + i / 4) % 1;
        const half = Math.min(0.5, 0.22 / L) * (1 + 0.5 * (i % 2));
        const a = Math.max(0.02, t - half);
        const b = Math.min(0.98, t + half);
        if (b - a < 0.01) return null;
        return <Ribbon key={i} pts={[at(a), at((a + b) / 2), at(b)]} width={(tt) => width * 0.62 * Math.sin(Math.PI * tt) ** 0.6} color={core} z={z + 0.012} seed={`${seed}-p${i}`} />;
      })}
      {/* licks of flame off the edge */}
      {Array.from({ length: 7 }, (_, i) => {
        const r = (k: string) => random(`${seed}-l${k}-${i}-${two}`);
        const t = 0.1 + 0.85 * r("t");
        const s = r("s") > 0.5 ? 1 : -1;
        const base = at(t, s * width * 0.45);
        const tip = at(t - 0.06 - 0.05 * r("b"), s * width * (0.9 + 0.7 * r("h")));
        return <Ribbon key={`l${i}`} pts={[base, tip]} width={(tt) => width * 0.3 * (1 - tt) + 0.004} color={i % 2 ? hot : color} z={z + 0.002} seed={`${seed}-lk${i}`} />;
      })}
      {[0.15, 0.4, 0.65, 0.9].map((t) => (
        <Flare key={t} at={[at(t)[0], at(t)[1], z + 0.05]} size={width * 5} color={color} power={2} k={0.16} />
      ))}
      <Flare at={[from[0], from[1], z + 0.06]} size={width * 4 * eye} color={color} power={3} k={0.6 * Math.min(1, eye + 0.2)} />
      <group position={[from[0], from[1], z + 0.014]} scale={width * 1.5 * eye}>
        <InkShape pts={starburst(0, 0, 0.5, 1.2, 8, `${seed}-eye-${two}`)} fill={core} ink={0} seed={`${seed}-eye`} />
      </group>
      {hitting ? (
        <>
          <group position={[to[0], to[1], z + 0.016]} scale={width * 4.2 * splash}>
            <InkShape pts={starburst(0, 0, 0.6, 1.4, 11, `${seed}-hit-${two}`)} fill={color} ink={0.03} inkColor={edge} seed={`${seed}-hit`} />
            <InkShape pts={starburst(0, 0, 0.4, 0.95, 9, `${seed}-hit2-${two}`)} fill={hot} ink={0} z={0.004} />
            <InkShape pts={starburst(0, 0, 0.22, 0.6, 8, `${seed}-hit3-${two}`)} fill={core} ink={0} z={0.008} />
          </group>
          {/* sparks spraying back off the target, away from the beam */}
          {Array.from({ length: 12 }, (_, i) => {
            const r = (k: string) => random(`${seed}-k${k}-${i}-${two}`);
            const ang = Math.atan2(-d[1], -d[0]) + (r("a") - 0.5) * 3.6;
            const r0 = width * (2.6 + 2 * r("o"));
            const len = width * (2.5 + 7 * r("l"));
            const c = Math.cos(ang);
            const s = Math.sin(ang);
            return <Ribbon key={`k${i}`} pts={[[to[0] + c * r0, to[1] + s * r0], [to[0] + c * (r0 + len), to[1] + s * (r0 + len) - width * 1.2 * r("g")]]} width={(tt) => width * 0.34 * (1 - tt) + 0.004} color={i % 3 === 0 ? core : hot} z={z + 0.02} seed={`${seed}-sk${i}`} />;
          })}
          <Flare at={[to[0], to[1], z + 0.08]} size={width * (7 + 2 * Math.sin(frame * 1.9)) * splash} color={color} power={3} k={0.5} />
        </>
      ) : null}
    </group>
  );
};

/** Speed streaks behind something that moves fast: the head of the trail is `at`, it streams back along `angle` (radians, the way it came from). */
export const Trail: React.FC<{ frame: number; at: Pt; angle: number; length: number; colors: string[]; spread?: number; k?: number; z?: number; seed?: string }> = ({ frame, at, angle, length, colors, spread = 0.9, k = 1, z = -0.05, seed = "trail" }) => {
  if (k < 0.03 || length < 0.05) return null;
  const d: Pt = [Math.cos(angle), Math.sin(angle)];
  const n: Pt = [-d[1], d[0]];
  const count = colors.length * 3;
  return (
    <group>
      {Array.from({ length: count }, (_, i) => {
        const r = (s: string) => random(`${seed}-${s}-${i}-${frame}`);
        const o = ((i + 0.5) / count - 0.5) * spread + (r("o") - 0.5) * 0.08;
        const len = length * (0.45 + 0.55 * r("l"));
        const lead = 0.25 * r("h");
        const a: Pt = [at[0] + n[0] * o + d[0] * lead, at[1] + n[1] * o + d[1] * lead];
        const b: Pt = [a[0] + d[0] * len, a[1] + d[1] * len];
        const w = (0.09 + 0.13 * r("w")) * k;
        return <Ribbon key={i} pts={[a, [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2], b]} width={(t) => w * (1 - t) ** 0.7 + 0.004} color={colors[i % colors.length]} z={z - i * 0.0015} seed={`${seed}-t${i}`} />;
      })}
    </group>
  );
};

/** Two forces locked together: shock arcs peeling off sideways from the point of contact, one after another. `angle` is the line the forces meet along (radians). */
export const PressureArcs: React.FC<{ frame: number; at: V3; angle: number; size?: number; color?: string; period?: number }> = ({ frame, at, angle, size = 1, color = "#FFFFFF", period = 8 }) => (
  <group position={at}>
    {[1, -1].flatMap((s) =>
      [0, 1].map((i) => {
        const ph = (((frame + i * (period / 2)) % period) + period) % period / period;
        const mid = angle + (s * Math.PI) / 2;
        const R = size * (0.6 + 2.0 * ph);
        const span = 0.62 - 0.2 * ph;
        const pts: Pt[] = Array.from({ length: 13 }, (_, j) => {
          const a = mid + (j / 12 - 0.5) * 2 * span;
          return [Math.cos(a) * R, Math.sin(a) * R] as Pt;
        });
        return <Ribbon key={`${s}${i}`} pts={pts} width={(t) => size * 0.24 * (1 - ph) ** 1.3 * Math.sin(Math.PI * t) ** 0.6 + 0.004} color={color} z={-0.02} seed={`parc${s}${i}`} />;
      }),
    )}
  </group>
);

/** A shard of light: a long thin diamond with a white middle, pointing along `angle`. */
export const Shard: React.FC<{ at: V3; angle: number; length: number; width: number; color: string; core?: string }> = ({ at, angle, length, width, color, core = "#FFFFFF" }) => (
  <group position={at} rotation={[0, 0, angle]}>
    <InkShape pts={[[-length * 0.5, 0], [-length * 0.05, width * 0.5], [length * 0.5, 0], [-length * 0.05, -width * 0.5]]} fill={color} ink={0} seed="shard" />
    <InkShape pts={[[-length * 0.3, 0], [-length * 0.03, width * 0.2], [length * 0.3, 0], [-length * 0.03, -width * 0.2]]} fill={core} ink={0} z={0.004} seed="shardc" />
  </group>
);
