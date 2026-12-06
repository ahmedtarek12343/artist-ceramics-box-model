import { interpolate, random, spring } from "remotion";

/** Characters and effects animate on twos: sample at this frame. Camera uses the raw frame. */
export const onTwos = (frame: number, step = 2) => Math.floor(frame / step) * step;
/** Line boil changes every 3 frames. */
export const boilStep = (frame: number) => Math.floor(frame / 3);
/** Paper grain re-seeds every 2 frames. */
export const grainStep = (frame: number) => Math.floor(frame / 2);

/** Seeded random in [-1, 1]. */
export const srand = (seed: string | number) => random(seed) * 2 - 1;

export const SNAPPY = { damping: 12, stiffness: 120, mass: 0.8 };
export const CALM = { damping: 20, stiffness: 120, mass: 0.8 };
export const LOOSE = { damping: 9, stiffness: 60, mass: 1 };

/** Spring from 0 to 1 starting at `start` (overshoots and settles with the default config). */
export const spr = (frame: number, fps: number, start: number, config = SNAPPY) =>
  spring({ frame: frame - start, fps, config });

/**
 * Pose-to-pose gesture curve: anticipation (dips negative) -> spring to 1 with overshoot ->
 * HOLD -> settle back to 0. Multiply joint angles by the result.
 */
export const gesture = (
  frame: number,
  fps: number,
  start: number,
  opts: { anticipation?: number; hold?: number; settle?: boolean; dip?: number } = {},
) => {
  const { anticipation = 4, hold = 10, settle = true, dip = 0.18 } = opts;
  const f = frame - start;
  if (f <= 0) return 0;
  const ant = -dip * Math.sin((Math.min(f, anticipation) / anticipation) * (Math.PI / 2));
  const up = spring({ frame: f - anticipation, fps, config: SNAPPY });
  let v = ant + (1 - ant) * up;
  if (settle) {
    const down = spring({ frame: f - anticipation - 10 - hold, fps, config: CALM });
    v *= 1 - down;
  }
  return v;
};

/** Squash & stretch pop (volume preserving). Returns [scaleX, scaleY]. */
export const squashPop = (frame: number, fps: number, start: number, amount = 0.15): [number, number] => {
  const f = frame - start;
  if (f < 0) return [1, 1];
  const s = spring({ frame: f, fps, config: { damping: 7, stiffness: 180, mass: 0.6 } });
  const sy = 1 - amount + amount * s + (f < 3 ? -amount * 0.4 : 0);
  return [1 / sy, sy];
};

/** Decaying camera shake in pixels, seeded and deterministic. */
export const shake = (frame: number, start: number, opts: { amp?: number; dur?: number; seed?: string } = {}) => {
  const { amp = 10, dur = 10, seed = "shake" } = opts;
  const f = frame - start;
  if (f < 0 || f >= dur) return [0, 0] as [number, number];
  const k = amp * (1 - f / dur) ** 1.6;
  return [srand(`${seed}-x-${f}`) * k, srand(`${seed}-y-${f}`) * k] as [number, number];
};

export const addShake = (...s: [number, number][]) =>
  s.reduce<[number, number]>((a, b) => [a[0] + b[0], a[1] + b[1]], [0, 0]);

/** Punch-in: 1 -> 1+amount over ~6 frames with a spring, hold, then ease out. */
export const punchIn = (frame: number, fps: number, start: number, amount = 0.14, hold = 14) => {
  const up = spring({ frame: frame - start, fps, config: { damping: 14, stiffness: 200, mass: 0.6 } });
  const out = interpolate(frame - start - 6 - hold, [0, 12], [0, 1], { extrapolateLeft: "clamp", extrapolateRight: "clamp" });
  return 1 + amount * up * (1 - out * out * (3 - 2 * out));
};

export const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
export const clamp01 = (t: number) => Math.max(0, Math.min(1, t));
export const smooth01 = (t: number) => {
  const c = clamp01(t);
  return c * c * (3 - 2 * c);
};
