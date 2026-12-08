import { makeShort } from "../../engine/Short";
import { WorldBase } from "../../engine/worldbase";
import { SHOTS, camAt, dofAt, layersAt, TOTAL } from "./story";
import { build, props } from "./scene";
import { stage } from "./cast";

export const PHOTO_FRAMES = TOTAL;
export const PhotoDemo = makeShort({
  look: "real", total: TOTAL, shots: SHOTS, layersAt, dofAt,
  makeWorld: () => new WorldBase({ look: "real", shots: SHOTS, camAt, build, props, stage, env: { hdri: "farm_field_puresky", light: 2.2, bg: 1.0 } }),
});
