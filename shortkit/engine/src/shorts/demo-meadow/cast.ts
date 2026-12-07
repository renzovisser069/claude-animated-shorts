// The demo's cast: our own kid farmer (LEAD_KID) by the tree. Proud on "farmer", then the gust: terrified, holding on.
import { Stage, CamInfo, beginStage, guy } from "../../engine/cards";
import { LEAD_KID } from "../../engine/outfits";
import { SHOTS, C, L, KID } from "./story";

export const stage = (id: number, t: number, f: number, cam: CamInfo): Stage => {
  const out: Stage = { places: [], fx: [] }, s = SHOTS[id - 1];
  beginStage(s.light, cam.sun);
  const gust = f >= L(1);
  guy(out, cam, t, 1, LEAD_KID, "kid", KID[0], 0, KID[2], 0.2, -1,
    gust ? { mode: "stand", expr: "terrified", prop: "fists", headTilt: 6 * Math.sin(t * 16) } : { mode: "stand", expr: f >= C("farmer") ? "proud" : "neutral" },
    { lean: gust ? -0.08 : 0, hop: gust ? 0.08 * Math.abs(Math.sin(t * 11)) : 0 });
  return out;
};
