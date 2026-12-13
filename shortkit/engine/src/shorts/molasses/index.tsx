import { makeShort } from "../../engine/Short";
import { WorldBase } from "../../engine/worldbase";
import { GRADE_LOOKS } from "../../engine/grade";
import { SHOTS, camAt, dofAt, layersAt, TOTAL } from "./story";
import { build, props } from "./scene";
import { stage } from "./cast";

export const MOLASSES_FRAMES = TOTAL;
export const Molasses = makeShort({
  look: "real", total: TOTAL, shots: SHOTS, layersAt, dofAt,
  ao: { radius: 1.6, intensity: 2.2, falloff: 1.2 },
  gradeAt: (id) => { const l = SHOTS[id - 1].look; return l ? GRADE_LOOKS[l] : undefined; },
  makeWorld: () => new WorldBase({ look: "real", shots: SHOTS, camAt, build, props, stage,
    env: { hdri: "kloofendal_48d_partly_cloudy_puresky", light: 1.3, bg: 1.0, rot: 0.6, haze: { color: "#c3ccd6", density: 0.0055 } } }),
});
