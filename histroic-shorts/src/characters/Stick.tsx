import React from "react";
import { InkShape, Ribbon } from "../comic3d/InkShape";
import { INK, RED_ACCENT } from "../comic3d/palette";
import { ellipse, Pt } from "../comic3d/shapes";

export type StickEyes = "neutral" | "angry" | "wide" | "happy" | "shut" | "sly";
export type StickMouth = "flat" | "smile" | "open" | "frown" | "grit";
export type StickHat = "none" | "straw" | "cap" | "bonnet";

export type StickProps = {
  position?: [number, number, number];
  /** 1 = about 2.9 units tall (the same height as the Figure rig). */
  scale?: number;
  facing?: 1 | -1;
  skin?: string;
  /** Tunic colour. */
  top?: string;
  /** Boot colour. */
  boots?: string;
  /** The scarf every Histroic stick character wears (the one accent colour). */
  scarf?: string | false;
  hat?: StickHat;
  hatColor?: string;
  hair?: string | false;
  /** A moustache in this colour. */
  stache?: string;
  /** Lifts the hat off the head: [x, y, degrees]. */
  hatLift?: [number, number, number];
  /** Silhouette: every part in this one colour. */
  mono?: string;
  /** With `mono`: the hat keeps its own colours. */
  monoKeepHat?: boolean;
  /** Brass buttons down the tunic. */
  buttons?: boolean;
  eyes?: StickEyes;
  mouth?: StickMouth;
  /** Where the face looks, -1..1 each way. */
  look?: [number, number];
  /** Body lean in degrees, positive toward +x. */
  lean?: number;
  /** Head tilt in degrees. */
  tilt?: number;
  /** Arm: [angle from straight down in degrees (positive = outward/up on its own side), bend -1..1]. */
  armR?: [number, number];
  armL?: [number, number];
  legR?: [number, number];
  legL?: [number, number];
  /** Squash and stretch: 1 = normal, >1 taller. */
  stretch?: number;
  boil?: number;
  name?: string;
};

const rot = ([x, y]: Pt, deg: number): Pt => {
  const a = (deg * Math.PI) / 180;
  return [x * Math.cos(a) - y * Math.sin(a), x * Math.sin(a) + y * Math.cos(a)];
};
const add = (a: Pt, b: Pt): Pt => [a[0] + b[0], a[1] + b[1]];
/** A squircle: the head is a soft rounded square, a little wider at the top. */
const squircle = (rx: number, ry: number, n = 72): Pt[] =>
  Array.from({ length: n }, (_, i) => {
    const a = (i / n) * Math.PI * 2;
    const c = Math.cos(a);
    const s = Math.sin(a);
    const e = 2 / 3.4;
    const x = Math.sign(c) * Math.abs(c) ** e * rx;
    const y = Math.sign(s) * Math.abs(s) ** e * ry;
    return [x * (1 + 0.07 * (y / ry)), y] as Pt;
  });
/** A bendy "noodle" limb from a to b: one smooth curve, no elbow corner. */
const noodle = (a: Pt, b: Pt, bend: number, n = 12): Pt[] => {
  const mx = (a[0] + b[0]) / 2;
  const my = (a[1] + b[1]) / 2;
  const dx = b[0] - a[0];
  const dy = b[1] - a[1];
  const c: Pt = [mx - dy * bend * 0.55, my + dx * bend * 0.55];
  return Array.from({ length: n + 1 }, (_, i) => {
    const t = i / n;
    return [
      (1 - t) ** 2 * a[0] + 2 * (1 - t) * t * c[0] + t * t * b[0],
      (1 - t) ** 2 * a[1] + 2 * (1 - t) * t * c[1] + t * t * b[1],
    ] as Pt;
  });
};

const LINE = 0.05;
const HATKEYS = new Set(["brim", "crown", "band", "cap", "peak", "bonnet"]);
const ARM = 0.82;
const LEG = 0.98;

/**
 * The Histroic stick character: a soft square head in the person's own skin colour, a bell-shaped tunic,
 * bendy noodle limbs with mitten hands and chunky boots, and a scarf in the channel's accent colour.
 * A flat card: draw it inside a lit 3D set and let it cast a real shadow.
 */
export const Stick: React.FC<StickProps> = ({
  position = [0, 0, 0],
  scale = 1,
  facing = 1,
  skin = "#E9B48A",
  top = "#3F7FD0",
  boots = "#5A4632",
  scarf = RED_ACCENT,
  hat = "none",
  hatColor = "#E8C56A",
  hair = "#1A1412",
  stache,
  hatLift = [0, 0, 0],
  mono,
  monoKeepHat = false,
  buttons = false,
  eyes = "neutral",
  mouth = "flat",
  look = [0, 0],
  lean = 0,
  tilt = 0,
  armR = [14, 0.25],
  armL = [14, 0.25],
  legR = [6, 0],
  legL = [6, 0],
  stretch = 1,
  boil = 0,
  name = "stick",
}) => {
  const hip: Pt = [0, LEG * 0.97];
  const up = (p: Pt): Pt => add(hip, rot(p, -lean));
  const shR = up([0.25, 0.86]);
  const shL = up([-0.25, 0.86]);
  const neck = up([0, 0.98]);
  const headC = add(neck, rot([0, 0.47], -lean - tilt));
  const HT = -lean - tilt;
  const H = (pts: Pt[]) => pts.map((p) => add(headC, rot(p, HT)));
  const hand = (sh: Pt, [ang]: [number, number], side: number): Pt =>
    add(sh, rot([0, -ARM], side * ang - lean * 0.4));
  const hR = hand(shR, armR, 1);
  const hL = hand(shL, armL, -1);
  const fR: Pt = add([0.15, hip[1]], rot([0, -LEG], legR[0]));
  const fL: Pt = add([-0.15, hip[1]], rot([0, -LEG], -legL[0]));
  const ground = Math.min(fR[1], fL[1]);
  let z = 0;
  const L = () => (z += 0.004);
  const ink = (pts: Pt[], fill: string, key: string, line = LINE) => (
    <InkShape
      key={key}
      pts={pts}
      fill={mono && !(monoKeepHat && HATKEYS.has(key)) ? mono : fill}
      ink={line}
      boil={boil}
      boilAmp={0.008}
      z={L()}
      seed={`${name}-${key}`}
    />
  );
  const line = (
    pts: Pt[],
    w: number | ((t: number) => number),
    key: string,
    color = INK,
  ) => (
    <Ribbon
      key={key}
      pts={pts}
      width={w}
      color={color}
      boil={boil}
      boilAmp={0.006}
      z={L()}
      seed={`${name}-${key}`}
    />
  );
  const limb = (a: Pt, b: Pt, bend: number, key: string, w = 0.085) => [
    line(noodle(a, b, bend), w, key),
    ink(ellipse(a[0], a[1], w / 2, w / 2, 8), INK, `${key}c`, 0),
  ];
  const mitt = (p: Pt, key: string) =>
    ink(ellipse(p[0], p[1], 0.105, 0.105, 16), skin, key, 0.04);
  const boot = (p: Pt, side: number, key: string) =>
    ink(
      [
        [p[0] - 0.09 * side, p[1] + 0.13],
        [p[0] + 0.07 * side, p[1] + 0.13],
        [p[0] + 0.25 * side, p[1] + 0.04],
        [p[0] + 0.27 * side, p[1] - 0.05],
        [p[0] - 0.1 * side, p[1] - 0.05],
      ],
      boots,
      key,
      0.04,
    );

  const [lx, ly] = [look[0] * 0.05, look[1] * 0.04];
  const eyeAt = (s: number): Pt => [s * 0.17 + lx, 0.03 + ly];
  // drawn by a function so its layers are numbered after the head's (layer order = call order)
  const drawFace = () => {
    const face: React.ReactNode[] = [];
    for (const s of [-1, 1]) {
      const [ex, ey] = eyeAt(s);
      if (eyes === "shut" || eyes === "happy")
        face.push(
          line(
            H(
              noodle(
                [ex - 0.07, ey],
                [ex + 0.07, ey],
                eyes === "happy" ? -0.5 : 0.35,
                6,
              ),
            ),
            0.035,
            `e${s}`,
          ),
        );
      else {
        const ry = eyes === "wide" ? 0.105 : eyes === "sly" ? 0.05 : 0.085;
        face.push(
          ink(
            H(ellipse(ex, ey, eyes === "wide" ? 0.07 : 0.058, ry, 14)),
            INK,
            `e${s}`,
            0,
          ),
        );
        face.push(
          ink(
            H(ellipse(ex + 0.02, ey + ry * 0.42, 0.02, 0.022, 8)),
            "#FFFFFF",
            `g${s}`,
            0,
          ),
        );
        if (eyes === "sly")
          face.push(
            ink(
              H([
                [ex - 0.09, ey + 0.035],
                [ex + 0.09, ey + 0.035],
                [ex + 0.09, ey + 0.12],
                [ex - 0.09, ey + 0.12],
              ]),
              skin,
              `lid${s}`,
              0,
            ),
            line(
              H([
                [ex - 0.09, ey + 0.035],
                [ex + 0.09, ey + 0.035],
              ]),
              0.03,
              `ll${s}`,
            ),
          );
      }
      // brows: thick little strokes, the main way this character acts
      const by = ey + (eyes === "wide" ? 0.2 : 0.155);
      const slope =
        eyes === "angry"
          ? -0.07
          : eyes === "wide"
            ? 0.03
            : eyes === "sly"
              ? -0.02
              : 0;
      face.push(
        line(
          H(
            [
              [ex - 0.08, by - slope * s * -1],
              [ex + 0.08, by + slope * s * -1],
            ].map(
              ([x, y], i) =>
                [x, by + (i === (s > 0 ? 0 : 1) ? slope : -slope)] as Pt,
            ),
          ),
          0.04,
          `b${s}`,
        ),
      );
    }
    const my = -0.18 + ly;
    if (mouth === "open")
      face.push(ink(H(ellipse(lx, my, 0.07, 0.06, 12)), "#3A1418", "mo", 0.03));
    else if (mouth === "grit")
      face.push(
        ink(
          H([
            [lx - 0.1, my + 0.035],
            [lx + 0.1, my + 0.035],
            [lx + 0.1, my - 0.035],
            [lx - 0.1, my - 0.035],
          ]),
          "#FFFFFF",
          "mg",
          0.028,
        ),
      );
    else
      face.push(
        line(
          H(
            noodle(
              [lx - 0.09, my],
              [lx + 0.09, my],
              mouth === "smile" ? -0.45 : mouth === "frown" ? 0.45 : 0,
              6,
            ),
          ),
          0.035,
          "m",
        ),
      );

    if (stache) face.push(ink(H([[lx - 0.2, my + 0.02], [lx - 0.1, my + 0.1], [lx, my + 0.07], [lx + 0.1, my + 0.1], [lx + 0.2, my + 0.02], [lx + 0.1, my + 0.035], [lx, my + 0.01], [lx - 0.1, my + 0.035]]), stache, "stache", 0.025));
    return face;
  };
  const drawHat = () => {
    const hatNodes: React.ReactNode[] = [];
    if (hair)
      hatNodes.push(
        ink(
          H([
            [-0.43, 0.14],
            [-0.44, 0.3],
            [-0.32, 0.41],
            [0, 0.44],
            [0.32, 0.41],
            [0.44, 0.3],
            [0.43, 0.14],
            [0.3, 0.27],
            [0, 0.31],
            [-0.3, 0.27],
          ]),
          hair,
          "hair",
          0.035,
        ),
      );
    const HH = (pts: Pt[]) => H(pts.map((q) => add(rot(q, hatLift[2]), [hatLift[0], hatLift[1]])));
    if (hat === "straw") {
      hatNodes.push(
        ink(HH(ellipse(0, 0.33, 0.72, 0.1, 22)), hatColor, "brim", 0.045),
      );
      hatNodes.push(
        ink(
          HH([
            [-0.34, 0.33],
            [-0.31, 0.62],
            [-0.2, 0.7],
            [0.2, 0.7],
            [0.31, 0.62],
            [0.34, 0.33],
          ]),
          hatColor,
          "crown",
          0.045,
        ),
      );
      hatNodes.push(
        ink(
          HH([
            [-0.34, 0.345],
            [-0.33, 0.45],
            [0.33, 0.45],
            [0.34, 0.345],
          ]),
          "#2A2338",
          "band",
          0.025,
        ),
      );
    } else if (hat === "cap") {
      hatNodes.push(
        ink(
          HH([
            [-0.42, 0.26],
            [-0.36, 0.5],
            [0, 0.58],
            [0.36, 0.5],
            [0.42, 0.26],
          ]),
          hatColor,
          "cap",
          0.045,
        ),
      );
      hatNodes.push(
        ink(
          HH([
            [0.05, 0.26],
            [0.62, 0.22],
            [0.6, 0.3],
            [0.05, 0.34],
          ]),
          "#17131C",
          "peak",
          0.035,
        ),
      );
    } else if (hat === "bonnet") {
      hatNodes.push(
        ink(
          HH([
            [-0.5, -0.05],
            [-0.5, 0.3],
            [-0.3, 0.52],
            [0, 0.58],
            [0.3, 0.52],
            [0.5, 0.3],
            [0.5, -0.05],
            [0.4, 0.2],
            [0, 0.34],
            [-0.4, 0.2],
          ]),
          hatColor,
          "bonnet",
          0.045,
        ),
      );
    }

    return hatNodes;
  };
  const tunic: Pt[] = [
    up([-0.27, 0.9]),
    up([-0.2, 0.99]),
    up([0.2, 0.99]),
    up([0.27, 0.9]),
    up([0.4, 0.08]),
    up([0.3, -0.04]),
    up([-0.3, -0.04]),
    up([-0.4, 0.08]),
  ];
  return (
    <group position={position} scale={[scale * facing, scale * stretch, scale]}>
      <group position={[0, -ground + 0.05, 0]}>
        {limb(shL, hL, -armL[1], "aL")}
        {mitt(hL, "hL")}
        {limb([-0.15, hip[1]], fL, -legL[1], "lL", 0.095)}
        {limb([0.15, hip[1]], fR, legR[1], "lR", 0.095)}
        {boot(fL, -1, "bL")}
        {boot(fR, 1, "bR")}
        {ink(tunic, top, "tunic")}
        {buttons
          ? [0.72, 0.52, 0.32].map((y, i) =>
              ink(
                ellipse(...up([0, y]), 0.035, 0.035, 8),
                "#F2C24A",
                `bt${i}`,
                0.018,
              ),
            )
          : null}
        {scarf
          ? [
              ink(
                [
                  up([-0.26, 0.86]),
                  up([-0.2, 1.02]),
                  up([0.2, 1.02]),
                  up([0.26, 0.86]),
                  up([0, 0.78]),
                ],
                scarf,
                "scarf",
                0.04,
              ),
              ink(
                [
                  up([0.1, 0.84]),
                  up([0.22, 0.86]),
                  up([0.3, 0.52]),
                  up([0.14, 0.56]),
                ],
                scarf,
                "tail",
                0.04,
              ),
            ]
          : null}
        {ink(H(squircle(0.46, 0.43)), skin, "head")}
        {drawFace()}
        {drawHat()}
        {limb(shR, hR, armR[1], "aR")}
        {mitt(hR, "hR")}
      </group>
    </group>
  );
};
