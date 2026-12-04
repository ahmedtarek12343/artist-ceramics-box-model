import React from "react";
import { mixHex } from "../comic3d/palette";
import { ellipse, Pt } from "../comic3d/shapes";
import { FaceMood } from "./face";
import { FigureCtx } from "./Figure";

// A head in profile, facing +x, drawn over the rig's own side-view skull (head space: x forward, y up from the neck).
// Used when a character has to face another character: a fight, an aimed blast.

export type SideHair = "none" | "crop" | "long" | "slick";
export type SideOpts = {
  skin: string;
  brow: string;
  iris?: string;
  sclera?: string;
  /** Lip colour: draws fuller lips. */
  lips?: string;
  mood?: FaceMood;
  blink?: number;
  /** false = a visor or goggles cover the eye. */
  eye?: boolean;
  woman?: boolean;
  beard?: "short" | "goatee" | "none";
  beardColor?: string;
  hair?: SideHair;
  hairColor?: string;
  /** How far the loose ends of long hair trail behind (0 hangs, 1 streams back). */
  swing?: number;
  ear?: boolean;
  scar?: boolean;
};

const shade = (c: string, k = 0.3) => mixHex(c, "#3A0A28", k);

export const drawFaceSide = (c: FigureCtx, o: SideOpts): React.ReactNode[] => {
  const mood = o.mood ?? "neutral";
  const out: React.ReactNode[] = [];
  const H = c.H;
  // shade under the cheekbone and along the jaw, a strip of light on the forehead and nose
  out.push(c.detail(H([[-0.02, 0.2], [0.05, 0.16], [0.11, 0.075], [0.168, 0.045], [0.13, 0.008], [0.055, 0.012], [0.0, 0.06], [-0.04, 0.12]]), shade(o.skin, 0.22), "sf-jawsh", 0, 2));
  out.push(c.detail(H([[0.2, 0.2], [0.24, 0.186], [0.212, 0.166], [0.196, 0.172]]), shade(o.skin, 0.2), "sf-nosesh", 0, 1));
  out.push(c.stroke(H([[0.165, 0.4], [0.178, 0.33]]), 0.012, "sf-brhi", mixHex(o.skin, "#FFFFFF", 0.35)));

  const bc = o.beardColor ?? o.brow;
  if (o.beard === "short") {
    out.push(c.detail(H([[-0.012, 0.215], [0.022, 0.21], [0.04, 0.15], [0.085, 0.105], [0.14, 0.1], [0.17, 0.085], [0.204, 0.09], [0.2, 0.045], [0.178, 0.01], [0.125, -0.012], [0.055, -0.004], [0.01, 0.05], [-0.02, 0.13]]), bc, "sf-beard", 0.012, 1));
    out.push(c.detail(H([[0.06, 0.02], [0.125, -0.008], [0.178, 0.014], [0.14, 0.04], [0.08, 0.05]]), shade(bc, 0.3), "sf-beardsh", 0, 1));
  }
  if (o.beard === "goatee") out.push(c.detail(H([[0.148, 0.088], [0.204, 0.09], [0.2, 0.045], [0.178, 0.012], [0.135, 0.006], [0.14, 0.05]]), bc, "sf-goatee", 0.01, 1));
  if (o.beard === "short" || o.beard === "goatee") out.push(c.detail(H([[0.148, 0.134], [0.2, 0.152], [0.219, 0.13], [0.165, 0.112]]), bc, "sf-stache", 0, 1));

  // hair
  const hc = o.hairColor ?? o.brow;
  const sg = Math.max(-0.4, Math.min(1, o.swing ?? 0));
  const sw = (pts: Pt[]): Pt[] => pts.map(([x, y]) => [x - sg * Math.max(0, 0.16 - y) * 0.75, y + Math.abs(sg) * Math.max(0, 0.16 - y) * 0.42] as Pt);
  if (o.hair === "crop") {
    out.push(c.detail(H([[-0.005, 0.2], [-0.05, 0.16], [-0.13, 0.11], [-0.185, 0.19], [-0.195, 0.31], [-0.145, 0.435], [-0.035, 0.5], [0.075, 0.485], [0.155, 0.425], [0.187, 0.335], [0.15, 0.35], [0.09, 0.335], [0.035, 0.3], [0.01, 0.25]]), hc, "sf-hair", 0.016, 2));
    out.push(c.detail(H([[-0.13, 0.12], [-0.182, 0.19], [-0.19, 0.31], [-0.15, 0.42], [-0.12, 0.3], [-0.1, 0.18]]), shade(hc, 0.35), "sf-hairsh", 0, 2));
    out.push(c.stroke(H([[-0.09, 0.44], [-0.01, 0.475], [0.08, 0.455]]), 0.012, "sf-hairhi", mixHex(hc, "#FFFFFF", 0.45)));
  } else if (o.hair === "long") {
    out.push(c.detail(H(sw([[0.03, 0.3], [0.0, 0.2], [-0.02, 0.08], [-0.035, -0.06], [-0.09, -0.2], [-0.2, -0.2], [-0.245, -0.02], [-0.24, 0.2], [-0.21, 0.34], [-0.15, 0.45], [-0.035, 0.51], [0.08, 0.495], [0.16, 0.43], [0.19, 0.34], [0.14, 0.37], [0.08, 0.36]])), hc, "sf-hair", 0.016, 2));
    out.push(c.detail(H(sw([[-0.14, 0.3], [-0.2, 0.2], [-0.215, -0.02], [-0.18, -0.17], [-0.1, -0.17], [-0.13, 0.0], [-0.12, 0.16]])), shade(hc, 0.3), "sf-hairsh", 0, 2));
    out.push(c.stroke(H([[-0.1, 0.45], [-0.01, 0.485], [0.08, 0.465]]), 0.012, "sf-hairhi", mixHex(hc, "#FFFFFF", 0.5)));
  } else if (o.hair === "slick") {
    out.push(c.detail(H(sw([[0.185, 0.33], [0.16, 0.43], [0.08, 0.5], [-0.04, 0.515], [-0.16, 0.45], [-0.23, 0.33], [-0.27, 0.1], [-0.3, -0.12], [-0.26, -0.3], [-0.17, -0.24], [-0.14, -0.05], [-0.1, 0.1], [-0.04, 0.2], [0.0, 0.29], [0.07, 0.34], [0.13, 0.33]])), hc, "sf-hair", 0.016, 2));
    out.push(c.detail(H(sw([[-0.16, 0.36], [-0.225, 0.2], [-0.26, -0.05], [-0.25, -0.26], [-0.19, -0.22], [-0.18, 0.0], [-0.14, 0.18]])), shade(hc, 0.32), "sf-hairsh", 0, 2));
    out.push(c.stroke(H([[-0.1, 0.455], [0.0, 0.485], [0.1, 0.45]]), 0.012, "sf-hairhi", mixHex(hc, "#FFFFFF", 0.45)));
  }
  if ((o.ear ?? true) && (o.hair === undefined || o.hair === "none" || o.hair === "crop")) {
    out.push(c.detail(H(ellipse(-0.02, 0.225, 0.03, 0.046, 10)), o.skin, "sf-ear", 0.012));
    out.push(c.stroke(H([[-0.03, 0.245], [-0.012, 0.228], [-0.025, 0.205]]), 0.008, "sf-earin", shade(o.skin, 0.45)));
  }

  // eye
  if (o.eye ?? true) {
    const k = (o.woman ? 1.18 : 1) * (mood === "wide" ? 1.2 : mood === "angry" ? 0.86 : 1);
    const open = 1 - 0.92 * (o.blink ?? 0);
    const e = (pts: Pt[]): Pt[] => pts.map(([x, y]) => [0.137 + (x - 0.137) * k, 0.252 + (y - 0.252) * k * open] as Pt);
    out.push(c.detail(H(e([[0.1, 0.25], [0.125, 0.272], [0.16, 0.272], [0.174, 0.25], [0.15, 0.235], [0.118, 0.236]])), o.sclera ?? "#FFFFFF", "sf-eye", 0.01, 1));
    out.push(c.detail(H(e(ellipse(0.155, 0.253, 0.014, 0.019, 10))), o.iris ?? "#3A2418", "sf-iris"));
    out.push(c.detail(H(e(ellipse(0.159, 0.253, 0.007, 0.01, 8))), "#14101A", "sf-pupil"));
    out.push(c.stroke(H(e(mood === "angry" ? [[0.095, 0.27], [0.13, 0.279], [0.178, 0.258]] : [[0.095, 0.256], [0.125, 0.279], [0.165, 0.278], [0.18, 0.262]])), o.woman ? 0.018 : 0.015, "sf-lid"));
    if (o.woman) out.push(c.stroke(H(e([[0.1, 0.262], [0.082, 0.275]])), 0.012, "sf-lash"));
  }
  const BROW: Record<FaceMood, Pt[]> = {
    neutral: [[0.08, 0.3], [0.13, 0.312], [0.184, 0.298]],
    smirk: [[0.08, 0.305], [0.13, 0.322], [0.184, 0.305]],
    angry: [[0.075, 0.326], [0.13, 0.31], [0.188, 0.276]],
    wide: [[0.085, 0.318], [0.13, 0.342], [0.182, 0.328]],
    sad: [[0.08, 0.298], [0.13, 0.32], [0.182, 0.326]],
  };
  if (o.eye ?? true) out.push(c.stroke(H(BROW[mood]), o.woman ? 0.016 : 0.026, "sf-brow", o.brow));
  if (o.scar) out.push(c.stroke(H([[0.15, 0.335], [0.166, 0.225]]), 0.008, "sf-scar", shade(o.skin, 0.5)));

  // nostril and mouth
  out.push(c.stroke(H([[0.2, 0.177], [0.223, 0.171]]), 0.009, "sf-nostril"));
  if (o.lips && mood !== "wide") out.push(c.detail(H([[0.172, 0.126], [0.209, 0.132], [0.217, 0.113], [0.206, 0.094], [0.174, 0.098], [0.165, 0.112]]), o.lips, "sf-lips", 0, 1));
  if (mood === "angry") {
    out.push(c.detail(H([[0.158, 0.125], [0.209, 0.129], [0.206, 0.097], [0.16, 0.093]]), "#FFFFFF", "sf-teeth", 0.012, 1));
    out.push(c.stroke(H([[0.16, 0.109], [0.207, 0.113]]), 0.007, "sf-teethl"));
  } else if (mood === "wide") {
    out.push(c.detail(H([[0.16, 0.127], [0.209, 0.134], [0.203, 0.08], [0.165, 0.074]]), "#5A1420", "sf-mouth", 0.012, 1));
    out.push(c.detail(H([[0.168, 0.124], [0.207, 0.13], [0.206, 0.118], [0.168, 0.113]]), "#FFFFFF", "sf-teeth"));
  } else {
    const M: Pt[] = mood === "smirk" ? [[0.15, 0.124], [0.18, 0.108], [0.208, 0.111]] : mood === "sad" ? [[0.152, 0.097], [0.182, 0.11], [0.208, 0.112]] : [[0.155, 0.11], [0.185, 0.108], [0.208, 0.113]];
    out.push(c.stroke(H(M), 0.013, "sf-mouth"));
  }
  return out;
};

/** A cowl in profile: over the top and back of the head and down the neck, open from the brow to the chin. */
export const cowlSide = (c: FigureCtx, color: string): React.ReactNode[] => [
  c.shape(c.H([[0.178, 0.318], [0.13, 0.3], [0.088, 0.262], [0.06, 0.18], [0.068, 0.08], [0.1, 0.02], [0.05, -0.04], [-0.1, -0.05], [-0.172, 0.1], [-0.192, 0.25], [-0.178, 0.38], [-0.122, 0.472], [-0.02, 0.516], [0.08, 0.5], [0.156, 0.44], [0.187, 0.36]]), color, "sc-cowl", { smoothing: 1 }),
  c.detail(c.H([[-0.1, -0.04], [-0.17, 0.1], [-0.188, 0.25], [-0.174, 0.38], [-0.12, 0.465], [-0.07, 0.49], [-0.115, 0.36], [-0.11, 0.2], [-0.05, 0.02]]), shade(color, 0.42), "sc-cowlsh", 0, 2),
  c.detail(c.H([[0.02, 0.45], [0.09, 0.47], [0.13, 0.43], [0.06, 0.42]]), mixHex(color, "#FFFFFF", 0.35), "sc-cowlhi", 0, 1),
];
