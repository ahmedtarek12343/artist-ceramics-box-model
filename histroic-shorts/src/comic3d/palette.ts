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
