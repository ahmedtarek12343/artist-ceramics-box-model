import { loadFont } from "@remotion/fonts";
import { staticFile } from "remotion";

/** Bold hand-lettered comic font (Bangers, OFL). Shipped in public/fonts so renders never need the network. */
export const COMIC_FONT = "Bangers";

loadFont({ family: COMIC_FONT, url: staticFile("fonts/bangers.woff2"), weight: "400" }).catch((e) => console.error("font", e));
