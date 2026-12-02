import React from "react";
import { Composition } from "remotion";
import "./comic3d/overlays/fonts";
import { HOOK_FRAMES, SentryVsDoom, TOTAL_FRAMES } from "./scenes/SentryVsDoom";
import { Thumbnail } from "./scenes/Thumbnail";
import { SpideyTest } from "./scenes/SpideyTest";
import { SpideyDoomsday, SPIDEY_TOTAL_FRAMES } from "./scenes/SpideyDoomsday";
import { SpideyThumbnail } from "./scenes/SpideyThumbnail";

export const Root: React.FC = () => (
  <>
    {/* The full Short. */}
    <Composition id="SentryVsDoom" component={SentryVsDoom} durationInFrames={TOTAL_FRAMES} fps={30} width={1080} height={1920} />
    {/* "Could Spider-Man appear in Avengers: Doomsday?" */}
    <Composition id="SpideyDoomsday" component={SpideyDoomsday} durationInFrames={SPIDEY_TOTAL_FRAMES} fps={30} width={1080} height={1920} />
    <Composition id="SpideyThumbnail" component={SpideyThumbnail} durationInFrames={30} fps={30} width={1080} height={1920} defaultProps={{ text: "3 CLUES", symbiote: 0 }} />
    {/* Still thumbnail (change the text with --props='{"text":"..."}'). */}
    <Composition id="Thumbnail" component={Thumbnail} durationInFrames={30} fps={30} width={1080} height={1920} defaultProps={{ text: "0 PUNCHES" }} />
    {/* Look test for the Spider-Man card and rooftop set. */}
    <Composition id="SpideyTest" component={SpideyTest} durationInFrames={30} fps={30} width={1080} height={1920} defaultProps={{ close: false, symbiote: 0, avengers: false }} />
    {/* Just the hook, as a quick style test. */}
    <Composition id="HookTest" component={SentryVsDoom} durationInFrames={HOOK_FRAMES} fps={30} width={1080} height={1920} />
  </>
);
