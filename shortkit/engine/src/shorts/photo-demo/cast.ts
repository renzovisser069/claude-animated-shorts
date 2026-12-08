import { Stage, CamInfo, beginStage, guy } from "../../engine/cards";
import { SKINS } from "../../engine/toon";
import { SHOTS, C, GI } from "./story";
const SOLDIER = { jacket: "#6b6b45", pants: "#5c5a3f", boots: "#3a2a1e", hat: "cap", cap: "#575a38", belt: "#8a7a50", skin: SKINS[1] };
export const stage = (id: number, t: number, f: number, cam: CamInfo): Stage => {
  const out: Stage = { places: [], fx: [] }, s = SHOTS[id - 1];
  beginStage(s.light, cam.sun);
  guy(out, cam, t, 1, SOLDIER, "gi", GI[0], 0, GI[2], cam.pos.x - GI[0], cam.pos.z - GI[2], { mode: "stand", expr: f >= C("farmer") ? "proud" : "neutral" });
  return out;
};
