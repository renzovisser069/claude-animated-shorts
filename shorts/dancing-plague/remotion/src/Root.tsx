import React from "react";
import { Composition } from "remotion";
import { EmuShort, EMU_FRAMES } from "./videos/emu/Bridge";
import { PlagueShort, PLAGUE_FRAMES } from "./videos/plague/Plague";
export const Root: React.FC = () => (
  <>
    <Composition id="EmuShort" component={EmuShort} durationInFrames={EMU_FRAMES} fps={30} width={1080} height={1920} />
    <Composition id="PlagueShort" component={PlagueShort} durationInFrames={PLAGUE_FRAMES} fps={30} width={1080} height={1920} />
  </>
);
