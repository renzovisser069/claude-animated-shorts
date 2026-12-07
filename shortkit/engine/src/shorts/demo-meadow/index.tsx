import { makeShort } from "../../engine/Short";
import { WorldBase } from "../../engine/worldbase";
import { SHOTS, camAt, dofAt, layersAt, TOTAL } from "./story";
import { build, props } from "./scene";
import { stage } from "./cast";
import script from "./script.json";

export const DEMO_FRAMES = TOTAL;
export const DemoMeadow = makeShort({
  look: script.look as "real", total: TOTAL, shots: SHOTS, layersAt, dofAt,
  makeWorld: () => new WorldBase({ look: script.look as "real", shots: SHOTS, camAt, build, props, stage }),
});
