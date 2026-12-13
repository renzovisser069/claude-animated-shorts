// Every short registers here once (id = script.json "comp").
import React from "react";
import { Composition } from "remotion";
import { DemoMeadow, DEMO_FRAMES } from "./shorts/demo-meadow";
import { GhostArmy, GHOST_FRAMES } from "./shorts/ghost-army";
import { PhotoDemo, PHOTO_FRAMES } from "./shorts/photo-demo";
import { EasterIsland, EASTER_FRAMES } from "./shorts/easter-island";
import { Sphinx, SPHINX_FRAMES } from "./shorts/sphinx";
import { Molasses, MOLASSES_FRAMES } from "./shorts/molasses";
export const Root: React.FC = () => (
  <>
    <Composition id="DemoMeadow" component={DemoMeadow} durationInFrames={DEMO_FRAMES} fps={30} width={1080} height={1920} />
    <Composition id="GhostArmy" component={GhostArmy} durationInFrames={GHOST_FRAMES} fps={30} width={1080} height={1920} />
    <Composition id="PhotoDemo" component={PhotoDemo} durationInFrames={PHOTO_FRAMES} fps={30} width={1080} height={1920} />
    <Composition id="EasterIsland" component={EasterIsland} durationInFrames={EASTER_FRAMES} fps={30} width={1080} height={1920} />
    <Composition id="Molasses" component={Molasses} durationInFrames={MOLASSES_FRAMES} fps={30} width={1080} height={1920} />
    <Composition id="Sphinx" component={Sphinx} durationInFrames={SPHINX_FRAMES} fps={30} width={1080} height={1920} />
  </>
);
