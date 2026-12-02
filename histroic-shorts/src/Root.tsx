import React from "react";
import { Composition } from "remotion";
import "./comic3d/overlays/fonts";
import { HOOK_FRAMES, SentryVsDoom, TOTAL_FRAMES } from "./scenes/SentryVsDoom";
import { Thumbnail } from "./scenes/Thumbnail";

export const Root: React.FC = () => (
  <>
    {/* The full Short. */}
    <Composition id="SentryVsDoom" component={SentryVsDoom} durationInFrames={TOTAL_FRAMES} fps={30} width={1080} height={1920} />
    {/* Still thumbnail (change the text with --props='{"text":"..."}'). */}
    <Composition id="Thumbnail" component={Thumbnail} durationInFrames={30} fps={30} width={1080} height={1920} defaultProps={{ text: "0 PUNCHES" }} />
    {/* Just the hook, as a quick style test. */}
    <Composition id="HookTest" component={SentryVsDoom} durationInFrames={HOOK_FRAMES} fps={30} width={1080} height={1920} />
  </>
);
