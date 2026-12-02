import React from "react";
import { Composition } from "remotion";
import "./comic3d/overlays/fonts";
import { Hook, HOOK_FRAMES } from "./scenes/Hook";

export const Root: React.FC = () => (
  <>
    {/* Step 1: the hook as a style test. */}
    <Composition id="HookTest" component={Hook} durationInFrames={HOOK_FRAMES} fps={30} width={1080} height={1920} />
  </>
);
