// Every short registers here once (id = script.json "comp").
import React from "react";
import { Composition } from "remotion";
import { DemoMeadow, DEMO_FRAMES } from "./shorts/demo-meadow";
export const Root: React.FC = () => (
  <>
    <Composition id="DemoMeadow" component={DemoMeadow} durationInFrames={DEMO_FRAMES} fps={30} width={1080} height={1920} />
  </>
);
