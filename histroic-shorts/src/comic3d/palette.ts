/** One consistent red accent across every Histroic video. */
export const RED_ACCENT = "#E8262B";
export const INK = "#0B0A12";

export type ComicPalette = {
  sky: string;
  skyGlow: string;
  cloud: string;
  far: string; // distant mountains
  stone: string;
  stoneDark: string;
  roof: string;
  window: string;
  moon: string;
  shadow: string; // blob shadows
  dot: string; // halftone dot ink
  flash: string; // lightning flash tint
  heroA: string; // story colour 1 (Sentry gold)
  heroB: string; // story colour 2 (Doom green)
  accent: string; // always RED_ACCENT
  paper: string; // caption / bubble fill
};

/** Palette for "Could the Sentry defeat Doctor Doom?" - stormy night over a castle. */
export const sentryDoomPalette: ComicPalette = {
  sky: "#1B1440",
  skyGlow: "#3A2A7A",
  cloud: "#120D2C",
  far: "#241A52",
  stone: "#6E6A9A",
  stoneDark: "#4A4674",
  roof: "#1F6E5A",
  window: "#B6FF5C",
  moon: "#F3F0C8",
  shadow: "#2C2850",
  dot: "#0B0A1E",
  flash: "#FFD84A",
  heroA: "#FFC81E",
  heroB: "#2FA24A",
  accent: RED_ACCENT,
  paper: "#FFF8E6",
};

/** Palette for the Spider-Man videos: a bright sunset over New York (no near-black screens). */
export const spideyPalette: ComicPalette = {
  sky: "#4B36B8",
  skyGlow: "#FF9A4D",
  cloud: "#FF6FA0",
  far: "#5A48C4",
  stone: "#9C8FD6",
  stoneDark: "#6F62B8",
  roof: "#2FB8A0",
  window: "#FFE46A",
  moon: "#FFE9A8",
  shadow: "#4A3F96",
  dot: "#1B1450",
  flash: "#FFE46A",
  heroA: "#E0252B",
  heroB: "#2FA24A",
  accent: RED_ACCENT,
  paper: "#FFF8E6",
};

/** A brighter take on the castle for "in the comics" scenes (blue evening instead of near-black). */
export const comicCastlePalette: ComicPalette = { ...sentryDoomPalette, sky: "#3046B8", skyGlow: "#8A6CF0", cloud: "#5A46C8", far: "#4A3EB0", stone: "#B0A4E6", stoneDark: "#8478C8", moon: "#FFF3C0", shadow: "#5A4FB0", dot: "#1B1450" };

/** Blend two hex colours (t = 0 gives a, t = 1 gives b). */
export const mixHex = (a: string, b: string, t: number) => {
  const pa = [1, 3, 5].map((i) => parseInt(a.slice(i, i + 2), 16));
  const pb = [1, 3, 5].map((i) => parseInt(b.slice(i, i + 2), 16));
  return "#" + pa.map((v, i) => Math.round(v + (pb[i] - v) * t).toString(16).padStart(2, "0")).join("");
};
