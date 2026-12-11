import { makeShort } from "../../engine/Short";
import { WorldBase } from "../../engine/worldbase";
import { SHOTS, camAt, dofAt, layersAt, TOTAL } from "./story";
import { build, props } from "./scene";
import { stage } from "./cast";

export const SPHINX_FRAMES = TOTAL;
export const Sphinx = makeShort({
  look: "real", total: TOTAL, shots: SHOTS, layersAt, dofAt,
  makeWorld: () => new WorldBase({ look: "real", shots: SHOTS, camAt, build, props, stage, env: { hdri: "kloofendal_43d_clear_puresky", light: 1.4, bg: 1.0 } }),
});
