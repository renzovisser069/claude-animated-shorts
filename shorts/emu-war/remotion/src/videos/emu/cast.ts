// The cast of the emu short as lit flat cards in the 3D world (same machinery as the bridge short): every frame each
// character asks for a drawing (key + draw call); the pool keeps one canvas per distinct drawing, so emus running in
// the same phase share canvases. People are 600 x 1000 design cards, emus / the kangaroo 800 x 1000, the crest 1000 x 1000.
// Cards are yaw-only billboards shaded by cardShade(); standing ones get a soft contact blob. Effects are unlit cards.
import * as THREE from "three";
import { Pen, bodyFront, bodySide, DIGGER, MAJOR, farmer, fxBurst, fxContact, fxShadow, fxPuff, fxStars, Outfit, Expr, FrontOpts, SideOpts, soldier } from "./toon";
import { emuSide, emuFront, kangaroo, crest, fxFly, fxCasing, fxSmoke, fxWheat, EmuExpr, EmuOpts } from "./emu";
import {
  FPS, SHOTS, V3, clamp01, smooth, GUN1, GUN_DAM, HOUSE, MOUND, CREST, PILE, TEN, TRUCK_PARK, ROAD_Z, truckArriveX, chaseX, homeX, bump,
  firing, JAM, HITS, SWAT,
} from "./story";
import { NOINK } from "./ink";
import { cardShade, blobMaterial, CARD_K } from "./cardshade";

// ---------------- canvas pool ----------------
type Entry = { cv: HTMLCanvasElement; tex: THREE.CanvasTexture; w: number; h: number };
export type Req = { key: string; w: number; h: number; k: number; draw: (p: Pen) => void; tex?: THREE.CanvasTexture };
const makeEntry = (w: number, h: number): Entry => {
  const cv = document.createElement("canvas");
  cv.width = w; cv.height = h;
  const tex = new THREE.CanvasTexture(cv);
  tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 8;
  return { cv, tex, w, h };
};
export class Pool {
  private live = new Map<string, Entry>();
  private free: Entry[] = [];
  private reqs: Req[] = [];
  req(key: string, w: number, h: number, k: number, draw: (p: Pen) => void) {
    const r: Req = { key: `${w}x${h}|${key}`, w, h, k, draw };
    this.reqs.push(r);
    return r;
  }
  flush() {
    const want = new Map<string, Req[]>();
    for (const r of this.reqs) { const l = want.get(r.key); if (l) l.push(r); else want.set(r.key, [r]); }
    for (const [key, e] of this.live) if (!want.has(key)) { this.live.delete(key); this.free.push(e); }
    for (const [key, rs] of want) {
      let e = this.live.get(key);
      if (!e) {
        const r = rs[0], i = this.free.findIndex((x) => x.w === r.w && x.h === r.h);
        e = i >= 0 ? this.free.splice(i, 1)[0] : makeEntry(r.w, r.h);
        const g = e.cv.getContext("2d")!;
        g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, e.w, e.h); g.setTransform(r.k, 0, 0, r.k, 0, 0);
        r.draw(new Pen(g));
        e.tex.needsUpdate = true;
        this.live.set(key, e);
      }
      for (const r of rs) r.tex = e.tex;
    }
    this.reqs = [];
    // keep the free list bounded (big emu crowds)
    if (this.free.length > 400) this.free.splice(0, this.free.length - 400);
  }
}

// ---------------- sprite meshes ----------------
const blank = (() => { const c = document.createElement("canvas"); c.width = c.height = 2; return new THREE.CanvasTexture(c); })();
export const SU = 0.00216; // metres per design unit: 1000 units = 2.16 m
const cardGeo = (w: number, h: number, sole = 975) => { const g = new THREE.PlaneGeometry(w * SU, h * SU); g.translate(0, (sole - h / 2) * SU, 0); return g; };
export const GEO = { body: cardGeo(600, 1000), emu: cardGeo(800, 1000), crest: cardGeo(1000, 1000, 1000) };
export type GeoName = keyof typeof GEO;
const CARD = new THREE.PlaneGeometry(1, 1);

export class Actor {
  mesh: THREE.Mesh; mat: THREE.MeshLambertMaterial; dmat: THREE.MeshDepthMaterial; r: Req | null = null;
  constructor(parent: THREE.Object3D, geo: THREE.BufferGeometry = GEO.body) {
    this.mat = cardShade(new THREE.MeshLambertMaterial({ map: blank, alphaTest: 0.5, side: THREE.DoubleSide }));
    this.mat.alphaToCoverage = false;
    this.dmat = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking, map: blank, alphaTest: 0.5, side: THREE.DoubleSide });
    this.mesh = new THREE.Mesh(geo, this.mat);
    this.mesh.customDepthMaterial = this.dmat;
    this.mesh.onBeforeRender = (r) => { const rt = r.getRenderTarget(); CARD_K.uPx.value = (rt ? rt.height : r.domElement.height) / 1920; };
    this.mesh.castShadow = false; this.mesh.receiveShadow = true; this.mesh.visible = false;
    this.mesh.rotation.order = "YXZ"; this.mesh.renderOrder = 1; this.mesh.layers.set(NOINK);
    parent.add(this.mesh);
  }
  bind() { const t = this.r?.tex; if (t) { this.mat.map = t; this.dmat.map = t; } }
}
export class Fx {
  mesh: THREE.Mesh; mat: THREE.MeshBasicMaterial; soft: THREE.MeshBasicMaterial; blob: THREE.MeshBasicMaterial; r: Req | null = null;
  constructor(parent: THREE.Object3D) {
    this.mat = new THREE.MeshBasicMaterial({ map: blank, alphaTest: 0.5, side: THREE.DoubleSide });
    this.mat.alphaToCoverage = false;
    this.soft = new THREE.MeshBasicMaterial({ map: blank, transparent: true, depthWrite: false, side: THREE.DoubleSide });
    this.blob = blobMaterial(blank);
    this.mesh = new THREE.Mesh(CARD, this.mat);
    this.mesh.visible = false; this.mesh.layers.set(NOINK);
    parent.add(this.mesh);
  }
  use(soft: boolean) { this.mesh.material = soft ? this.soft : this.mat; }
  bind() {
    const t = this.r?.tex;
    if (!t) return;
    if (this.r!.key.includes("|blob|")) {
      if (t.generateMipmaps) { t.generateMipmaps = false; t.minFilter = THREE.LinearFilter; t.needsUpdate = true; }
      this.blob.map = t; this.mesh.material = this.blob; this.mesh.renderOrder = 0.5;
    } else { this.mat.map = t; this.soft.map = t; this.mesh.renderOrder = 0; }
  }
}

// ---------------- placements ----------------
export type Place = {
  key: string; draw: (p: Pen) => void; x: number; y: number; z: number;
  scale?: number; mirror?: boolean; yaw?: number; geo?: GeoName; roll?: number; size?: [number, number, number];
};
export type FxPlace = { key: string; cw: number; ch: number; draw: (p: Pen) => void; x: number; y: number; z: number; w: number; h: number; flat?: boolean; rot?: number; soft?: boolean };
export type CamInfo = { pos: THREE.Vector3; right: THREE.Vector3; sun: THREE.Vector3 };
export type Stage = { places: Place[]; fx: FxPlace[] };

const hh = (i: number, s = 0) => { const v = Math.sin(i * 127.1 + s * 311.7) * 43758.5453; return v - Math.floor(v); };
const q = (v: number, n = 120) => Math.round(v * n) / n;
const tmp = new THREE.Vector3();
const SUN = new THREE.Vector3(0.5, 0.75, -0.4).normalize();
let LNAME: "day" | "golden" = "day";
const tier = (d: number): [number, number, number] =>
  d < 3.2 ? [1800, 3000, 3.0] : d < 6.5 ? [1080, 1800, 1.8] : d < 16 ? [480, 800, 0.8] : d < 45 ? [240, 400, 0.4] : [120, 200, 0.2];
const tierE = (d: number): [number, number, number] =>
  d < 3.2 ? [2000, 2500, 2.5] : d < 6.5 ? [1280, 1600, 1.6] : d < 16 ? [640, 800, 0.8] : d < 45 ? [320, 400, 0.4] : [160, 200, 0.2];
const light2D = (cam: CamInfo, mirror: boolean) => {
  const sx = SUN.dot(cam.right) * (mirror ? -1 : 1), sy = -SUN.y;
  return Math.round(Math.atan2(sy, sx) / (Math.PI / 4)) * (Math.PI / 4);
};
type View = { kind: "front" | "back" | "side"; mirror: boolean };
/** how a character facing (dx, dz) at (x, z) is seen from the lens */
const viewOf = (cam: CamInfo, x: number, z: number, dx: number, dz: number): View => {
  const tx = cam.pos.x - x, tz = cam.pos.z - z, tl = Math.hypot(tx, tz) || 1, dl = Math.hypot(dx, dz) || 1;
  const c = (tx * dx + tz * dz) / (tl * dl);
  return { kind: c > 0.55 ? "front" : c < -0.55 ? "back" : "side", mirror: (dx * cam.right.x + dz * cam.right.z) < 0 };
};

// ---------------- life ----------------
const LEAD = 2 / FPS;
const LID = [0.5, 1, 1, 0.5];
const lidAt = (t: number, i: number) => {
  const f = Math.round(t * FPS);
  let s = Math.round(-60 * hh(i, 9));
  for (let n = 0; s <= f && n < 400; n++) {
    const k = f - s;
    if (k >= 0 && k < 4) return LID[k];
    s += Math.round(15 + 54 * hh(i * 31 + n, 13));
  }
  return 0;
};
const fkey = (o: object) => JSON.stringify(o, (_k, v) => (typeof v === "number" ? q(v) : v));

// ---------------- people ----------------
type Who = { i: number; o: Outfit; okey: string };
const DIG = [0, 1, 2, 3].map((v) => ({ ...DIGGER, skin: ["#ffe2c2", "#f5c9a0", "#ecd0b6", "#c99067"][v], moustache: v === 1 ? "#4a3426" : undefined }));
const FARM = [0, 1, 2, 3].map((v) => farmer(v));
void soldier;
const person = (cam: CamInfo, who: Who, x: number, y: number, z: number, view: View, fo: FrontOpts, so: SideOpts, scale = 1): Place => {
  const d = cam.pos.distanceTo(tmp.set(x, y + 1.2, z)) / scale;
  const [w, h, k] = tier(d);
  const side = view.kind === "side", mirror = side && view.mirror, light = light2D(cam, mirror), seed = (who.i % 7) + 1;
  const f2: FrontOpts = { ...fo, light, seed, back: view.kind === "back" }, s2: SideOpts = { ...so, light, seed };
  const key = side ? `S|${who.okey}|${fkey(s2)}` : `F|${who.okey}|${fkey(f2)}`;
  return { key, x, y, z, scale, mirror, draw: (p) => (side ? bodySide(p, who.o, s2) : bodyFront(p, who.o, f2)), size: [w, h, k], geo: "body" };
};
const CONTACT: Record<"day" | "golden", [number, number, number]> = { day: [0.2, 0.21, 0.33], golden: [0.24, 0.2, 0.33] };
const TAIL: [number, number, number] = [0.42, 0.44, 0.62];
const toSrgb = (v: number) => { const c = clamp01(v); return c <= 0.0031308 ? 12.92 * c : 1.055 * c ** (1 / 2.4) - 0.055; };
const hexOf = (c: [number, number, number], k: number) => "#" + c.map((v) => Math.round(255 * toSrgb(1 - (1 - v) * k)).toString(16).padStart(2, "0")).join("");
const blob = (out: Stage, x: number, y: number, z: number, sc = 1, k = 1) => {
  const hl = Math.hypot(SUN.x, SUN.z) || 1, ox = -SUN.x / hl, oz = -SUN.z / hl, rot = Math.atan2(-ox, -oz);
  if (LNAME === "day") {
    const el = Math.asin(Math.min(0.99, Math.max(0.1, SUN.y)));
    const len = Math.min(2.4, Math.max(0.5, 1.6 / Math.tan(el))) * sc, h = len + 0.55 * sc, c = 0.3 * h;
    const tc = hexOf(TAIL, k);
    out.fx.push({ key: `blob|shadow|${tc}`, cw: 128, ch: 256, draw: (p) => fxShadow(p, tc), x: x + ox * c, y: y + 0.018, z: z + oz * c, w: 0.72 * sc, h, flat: true, rot });
  }
  const cc = hexOf(CONTACT[LNAME], k);
  out.fx.push({ key: `blob|contact|${cc}`, cw: 128, ch: 128, draw: (p) => fxContact(p, cc), x, y: y + 0.022, z, w: 0.52 * sc, h: 0.4 * sc, flat: true, rot });
};
/** a person standing / sitting facing (dx, dz) */
const guy = (out: Stage, cam: CamInfo, t: number, i: number, o: Outfit, okey: string, x: number, y: number, z: number, dx: number, dz: number,
  fo: FrontOpts, so: SideOpts = {}, shadow = true) => {
  const view = viewOf(cam, x, z, dx, dz);
  const blink = lidAt(t, i);
  out.places.push(person(cam, { i, o, okey }, x, y, z, view, { blink, ...fo }, { blink, mode: "stand", expr: fo.expr, ...so }));
  if (shadow) blob(out, x, y, z, fo.mode === "sit" ? 1.2 : 1);
};

// ---------------- emus ----------------
const emu = (out: Stage, cam: CamInfo, t: number, i: number, x: number, y: number, z: number, dx: number, dz: number, o: EmuOpts, shadow = true, scale = 1) => {
  const view = viewOf(cam, x, z, dx, dz), d = cam.pos.distanceTo(tmp.set(x, y + 1.2, z)) / scale;
  const [w, h, k] = tierE(d);
  const side = view.kind === "side", mirror = side && view.mirror, light = light2D(cam, mirror);
  const far = d > 45;
  const e: EmuOpts = { blink: far ? 0 : lidAt(t, i + 500), seed: i % 4, ...o, light, back: view.kind === "back",
    phase: o.phase !== undefined ? q(o.phase, far ? 8 : 16) : undefined };
  const key = `E${side ? "S" : "F"}|${fkey(e)}`;
  out.places.push({ key, x, y, z, scale, mirror, geo: "emu", size: [w, h, k], draw: (p) => (side ? emuSide(p, e) : emuFront(p, e)) });
  if (shadow && d < 60) blob(out, x, y, z, 1.25 * scale);
};
const runPh = (t: number, i: number, hz = 2.2) => ((t * hz + hh(i, 21)) % 1 + 1) % 1;
const peckAt = (t: number, i: number) => { const u = ((t * 0.6 + hh(i, 22)) % 1); return u < 0.55 ? smooth(u / 0.2) * (1 - smooth((u - 0.35) / 0.2)) : 0; };
const chewAt = (t: number, i: number) => (Math.floor(t * 7 + hh(i, 23) * 3) % 2);

// ---------------- the gun crew ----------------
const crew = (out: Stage, cam: CamInfo, t: number, f: number, base: V3, opts: { gunner?: Expr; loader?: Expr; major?: Expr; noMajor?: boolean } = {}) => {
  const [bx, , bz] = base;
  guy(out, cam, t, 1, DIG[0], "d0", bx - 0.25, 0, bz - 1.0, 0, 1, { mode: "sit", expr: opts.gunner ?? "stern" });
  guy(out, cam, t, 2, DIG[1], "d1", bx + 0.95, 0, bz - 0.75, 0, 1, { mode: "stand", expr: opts.loader ?? "neutral" });
  if (!opts.noMajor) guy(out, cam, t, 3, MAJOR, "maj", bx - 1.55, 0, bz - 1.7, 0.3, 1, { mode: "stand", expr: opts.major ?? "stern" });
  void f;
};
/** muzzle flash + casings when the gun at muzzle point m (facing dir d) fires */
const gunFx = (out: Stage, f: number, m: V3, side: V3) => {
  if (firing(f)) {
    for (const s of [0, 1]) out.fx.push({ key: `muzzle${s}`, cw: 500, ch: 500, draw: (p) => fxBurst(p, 0.15 + 0.2 * s, "#ffd36b", 8, 30, 200), x: m[0], y: m[1], z: m[2], w: 0.75 - 0.25 * s, h: 0.75 - 0.25 * s, rot: f * 0.7 });
  }
  for (let n = 0; n < 6; n++) {
    const f0 = f - n * 3;
    if (!firing(f0)) continue;
    const u = (f - f0) / 18;
    if (u >= 1) continue;
    out.fx.push({ key: "casing", cw: 120, ch: 60, draw: fxCasing, x: m[0] - 0.9 * side[0] + side[0] * 0.8 * u, y: m[1] + 0.05 + 0.9 * u - 1.6 * u * u, z: m[2] - 0.9 * side[2] - 0.6 + side[2] * 0.8 * u,
      w: 0.07, h: 0.035, rot: u * 12 });
  }
};

// ---------------- crowds ----------------
const flockStare = (out: Stage, cam: CamInfo, t: number, f: number) => {
  for (let i = 0; i < 34; i++) {
    const x = (hh(i, 1) - 0.5) * 16, z = 29.5 + (i >> 3) * 2.4 + hh(i, 2) * 1.6;
    if (i === 0) {
      emu(out, cam, t, 0, 0.1, 0, 27.6, 0, -1, { mode: "stand", expr: f >= 168 - 2 ? "smug" : "neutral", look: f < 150 ? 0 : 0 });
      continue;
    }
    const peck = i % 5 === 3;
    emu(out, cam, t, i, x, 0, z, peck ? (hh(i, 3) > 0.5 ? 1 : -1) : hh(i, 4) - 0.5, peck ? 0.2 : -1, peck ? { mode: "peck", peck: peckAt(t, i) } : { mode: "stand", expr: i % 3 ? "neutral" : "squint" });
  }
};
const flood = (out: Stage, cam: CamInfo, t: number) => {
  const t0 = 322 / FPS;
  for (let i = 0; i < 260; i++) {
    const x = (hh(i, 5) - 0.5) * 60, z0 = 116 + hh(i, 6) * 110, sp = 7 + hh(i, 7) * 3, z = z0 - sp * (t - t0);
    if (z < 100) continue;
    emu(out, cam, t, i, x, 0, z, 0, -1, { mode: "run", phase: runPh(t, i), expr: "neutral" }, true);
  }
};
const eating = (out: Stage, cam: CamInfo, t: number, f: number) => {
  const spots: [number, number, number][] = [[-1.2, 105.4, 1], [0.7, 106.6, -1], [2.0, 104.8, 1], [-0.3, 108.6, 1], [-2.6, 107.6, -1], [1.6, 110.2, -1], [3.6, 108.4, 1]];
  spots.forEach(([x, z, d], i) => emu(out, cam, t, i + 40, x, 0, z, d, 0.15, { mode: "peck", peck: peckAt(t * 1.6, i), expr: "chew", chew: chewAt(t, i) }));
  guy(out, cam, t, 7, FARM[0], "f0", -1.6, 0, 113.5, 0, -1, { mode: "stand", expr: f < 385 - 2 ? "neutral" : "shock" });
};
const distantHerd = (out: Stage, cam: CamInfo, t: number, z0: number, n: number) => {
  for (let i = 0; i < n; i++) {
    const x = (hh(i, 8) - 0.5) * 50, z = z0 + hh(i, 9) * 30, dir = hh(i, 10) > 0.5 ? 1 : -1;
    const walk = i % 3 === 0;
    emu(out, cam, t, i + 60, x + (walk ? dir * 0.9 * t : 0) - (walk ? dir * 0.9 * 20 : 0), 0, z, dir, 0, walk ? { mode: "walk", phase: runPh(t, i, 0.9) } : { mode: "peck", peck: peckAt(t, i) });
  }
};
/** the flock splits into groups that run off radially (shot 10) */
const split = (out: Stage, cam: CamInfo, t: number) => {
  const t0 = 690 / FPS, u = Math.max(0, t - t0);
  for (let i = 0; i < 150; i++) {
    const g = i % 7, ang = (g / 7) * Math.PI * 2 + 0.4, r0 = Math.sqrt(hh(i, 11)) * 9;
    const a0 = hh(i, 12) * Math.PI * 2, cx = 0 + Math.cos(a0) * r0, cz = 92 + Math.sin(a0) * r0;
    const sp = 8 + hh(i, 13) * 2, go = smooth(u / 0.4) * u;
    const dx = Math.cos(ang), dz = Math.sin(ang), spread = (hh(i, 14) - 0.5) * 2.5;
    const x = cx + dx * sp * go + -dz * spread * Math.min(1, u), z = cz + dz * sp * go + dx * spread * Math.min(1, u);
    emu(out, cam, t, i, x, 0, z, u > 0.05 ? dx : 0, u > 0.05 ? dz : -1, u > 0.05 ? { mode: "run", phase: runPh(t, i, 2.4) } : { mode: "stand", expr: "shock" }, true);
  }
};
const column = (out: Stage, cam: CamInfo, t: number) => {
  const [gx, , gz] = GUN_DAM;
  for (let i = 0; i < 150; i++) {
    const row = Math.floor(i / 3), x = gx + 1.2 + ((i % 3) - 1) * 1.5 + (hh(i, 15) - 0.5) * 0.8, z = gz + 13 + row * 1.9 + hh(i, 16) * 0.8 - 1.3 * (t - 783 / FPS);
    emu(out, cam, t, i, x, 0, z, 0, -1, { mode: "walk", phase: runPh(t, i, 1.1), expr: i % 4 ? "neutral" : "squint" });
  }
};
const chase = (out: Stage, cam: CamInfo, t: number, f: number) => {
  const tx = chaseX(f), t0 = 1006 / FPS;
  for (let i = 0; i < 26; i++) {
    const lane = i % 2 ? -19.5 + hh(i, 17) * 5 : -30.5 + hh(i, 17) * 2.5;
    const x = chaseX(1006) - 22 + hh(i, 18) * 26 + 12.5 * (t - t0);
    if (Math.abs(x - tx) > 60) continue;
    emu(out, cam, t, i, x, 0, lane, 1, 0, { mode: "run", phase: runPh(t, i, 2.6), expr: i % 3 ? "neutral" : "smug" });
  }
};
const roadside = (out: Stage, cam: CamInfo, t: number) => {
  const spots: [number, number][] = [[-24, -29.5], [-27.5, -30], [-31, -29.2], [-36, -30.5], [-42, -21.5], [-46, -20.5], [-50, -22], [-38, -20.8]];
  spots.forEach(([x, z], i) => emu(out, cam, t, i + 90, x, 0, z, -1, 0.1, { mode: "stand", expr: "smug" }));
};
const smugRow = (out: Stage, cam: CamInfo, t: number) => {
  const spots: [number, number][] = [[-5.1, 84.4], [-6.3, 85.8], [-3.9, 85.6], [-5.6, 87.6], [-4.3, 88.2], [-6.8, 88.4]];
  spots.forEach(([x, z], i) => {
    emu(out, cam, t, i + 100, x, 0, z, 0, -1, { mode: "stand", expr: chewAt(t, i) && i % 2 ? "chew" : "smug", chew: chewAt(t, i) });
  });
  out.fx.push({ key: "wheatsprig", cw: 200, ch: 120, draw: fxWheat, x: -4.92, y: 1.67, z: 84.2, w: 0.3, h: 0.18, rot: -0.2 });
};
const bunched = (out: Stage, cam: CamInfo, t: number) => {
  for (let i = 0; i < 90; i++) {
    const a = hh(i, 19) * Math.PI * 2, r = Math.sqrt(hh(i, 20)) * 4.2, x = Math.cos(a) * r, z = 39 + Math.sin(a) * r * 1.5;
    emu(out, cam, t, i, x, 0, z, (hh(i, 24) - 0.5) * 0.8, -1, { mode: "stand", expr: i % 4 ? "alert" : "neutral", look: Math.round((hh(i, 25) - 0.5) * 2) });
  }
};
const lookout = (out: Stage, cam: CamInfo, t: number) => {
  const [mx, , mz] = MOUND, look = Math.round(Math.sin(t * 1.1) * 1.4);
  emu(out, cam, t, 120, mx, 1.55, mz, look > 0 ? 1 : look < 0 ? -1 : 0, look ? 0 : -1, look ? { mode: "stand", tall: 1, expr: "alert" } : { mode: "stand", tall: 1, expr: "alert" }, false);
  for (let i = 0; i < 26; i++) {
    const a = 0.2 + hh(i, 26) * (Math.PI - 0.4), r = 3 + hh(i, 27) * 9, x = mx + Math.cos(a) * r, z = mz + 1 + Math.sin(a) * r;
    emu(out, cam, t, i + 121, x, 0, z, hh(i, 28) > 0.5 ? 1 : -1, 0.2, { mode: "peck", peck: peckAt(t, i), expr: "chew", chew: chewAt(t, i) });
  }
};

// ---------------- the stage, by shot ----------------
export type GunPose = { pos: V3; yaw: number; pitch?: number; recoil?: number };
export const stage = (id: number, t: number, f: number, cam: CamInfo): Stage => {
  const out: Stage = { places: [], fx: [] };
  LNAME = SHOTS[id - 1].light;
  SUN.copy(cam.sun).normalize();
  const [g1x, , g1z] = GUN1;
  switch (id) {
    case 1: case 2:
      crew(out, cam, t, f, GUN1, { gunner: "stern", loader: f > 110 ? "nervous" : "neutral" });
      flockStare(out, cam, t, f);
      break;
    case 3:
      for (let i = 0; i < 3; i++) guy(out, cam, t, 7 + i, FARM[i], `f${i}`, -4 + i * 1.4, 0, 70.4 + hh(i) * 0.5, 0, -1, { mode: "stand", expr: "smile_closed" });
      break;
    case 4:
      for (let i = 0; i < 3; i++) guy(out, cam, t, 7 + i, FARM[i], `f${i}`, -4 + i * 1.4, 0, 70.4 + hh(i) * 0.5, 0, -1,
        { mode: "stand", expr: (["smile_closed", "grin", "smile"] as Expr[])[i], wave: i === 2 && f > 300 ? q(Math.sin(t * 9), 30) : undefined });
      break;
    case 5: flood(out, cam, t); break;
    case 6: eating(out, cam, t, f); break;
    case 7: {
      const L: [Outfit, string, number, Expr][] = [[MAJOR, "maj", 4.1, f < 466 ? "stern" : "smile"], [DIG[0], "d0", 2.4, "neutral"], [DIG[1], "d1", 0.8, f < 497 ? "neutral" : "smile"]];
      L.forEach(([o, k, x], i) => guy(out, cam, t, 3 - i, o, k, x, 0, -29.4 + 0.15 * (i % 2), 0, -1, { mode: "stand", expr: L[i][3] }));
      break;
    }
    case 8: crew(out, cam, t, f, GUN1, { gunner: "neutral", loader: "nervous", major: "stern" }); distantHerd(out, cam, t, 108, 40); break;
    case 9:
      crew(out, cam, t, f, GUN1, { gunner: f < 664 - 2 ? "stern" : "grin", loader: f < 664 - 2 ? "neutral" : "laugh", noMajor: true });
      gunFx(out, f, [g1x, 0.48, g1z + 1.26], [1, 0, 0]);
      break;
    case 10: split(out, cam, t); break;
    case 11:
      crew(out, cam, t, f, GUN_DAM, { gunner: "stern", loader: "nervous", noMajor: true });
      column(out, cam, t);
      break;
    case 12:
      crew(out, cam, t, f, GUN_DAM, { gunner: f < JAM - 2 ? "grin" : f < 915 - 2 ? "shock" : "nervous", loader: f < JAM - 2 ? "neutral" : "shock", noMajor: true });
      gunFx(out, f, [GUN_DAM[0], 0.48, GUN_DAM[2] + 1.26], [1, 0, 0]);
      if (f >= JAM) { const u = clamp01((f - JAM) / 30); out.fx.push({ key: `smoke${q(u, 30)}`, cw: 300, ch: 300, draw: (p) => fxSmoke(p, q(u, 30)), x: GUN_DAM[0], y: 0.75, z: GUN_DAM[2] + 0.4, w: 0.9, h: 0.9, soft: true }); }
      break;
    case 13: {
      const k = (() => { let v = 1; for (const th of HITS) { const n = (t - th / FPS) * FPS; if (n >= -11 && n < -7) v = Math.min(v, 1 - smooth((n + 11) / 4)); else if (n >= -7 && n < 0) v = 0; } return v; })();
      guy(out, cam, t, 3, MAJOR, "maj", TRUCK_PARK + 0.35, 0, -26.8, 0, -1, { mode: "stand", expr: "stern", prop: ["hammer", q(k, 30)], facing: -1 });
      guy(out, cam, t, 1, DIG[0], "d0", TRUCK_PARK - 2.8, 0, -28.3, 0, -1, { mode: "stand", expr: f > 980 ? "grin" : "neutral" });
      for (const th of HITS) if (f >= th && f < th + 5) {
        const u = (f - th) / 5;
        out.fx.push({ key: `burst${q(u, 30)}`, cw: 500, ch: 500, draw: (p) => fxBurst(p, q(u, 30)), x: TRUCK_PARK - 0.6, y: 1.4, z: -25.9, w: 0.7, h: 0.7 });
      }
      break;
    }
    case 14: {
      const x = chaseX(f), b = bump(f);
      guy(out, cam, t, 1, DIG[0], "d0", x - 0.6, 1.12 + b[0], ROAD_Z + 0.85, 0, -1, { mode: "sit", expr: f < 1067 ? "stern" : f < 1092 ? "nervous" : "dazed" }, {}, false);
      guy(out, cam, t, 2, DIG[1], "d1", x - 1.9, 1.12 + b[0], ROAD_Z + 0.3, 0, -1, { mode: "sit", expr: "nervous" }, {}, false);
      chase(out, cam, t, f);
      gunFx(out, f, [x - 0.6, 1.58 + b[0], ROAD_Z - 1.27], [1, 0, 0]);
      for (let k = 0; k < 4; k++) { const u = ((t * 1.4 + k / 4) % 1); out.fx.push({ key: `puff${q(u, 30)}`, cw: 300, ch: 300, draw: (p) => fxPuff(p, q(u, 30)), x: x - 2.4 - u * 5, y: 0.2 + u * 0.6, z: ROAD_Z + (k % 2 ? 1 : -1) * 0.95, w: 1.2 + u * 2, h: 1.2 + u * 2, soft: true }); }
      break;
    }
    case 15: {
      const x = homeX(f), b = bump(f, 0.6);
      for (let i = 0; i < 3; i++) guy(out, cam, t, 1 + i, i === 2 ? MAJOR : DIG[i], i === 2 ? "maj" : `d${i}`, x + 0.4 + i * 0.7, 1.12 + b[0], ROAD_Z + (i - 1) * 0.5, 1, 0, { mode: "sit", expr: "neutral" }, {}, false);
      roadside(out, cam, t);
      break;
    }
    case 16: {
      const L: [Outfit, string, number][] = [[DIG[0], "d0", TRUCK_PARK - 1.0], [MAJOR, "maj", TRUCK_PARK + 0.4], [DIG[1], "d1", TRUCK_PARK + 1.8]];
      L.forEach(([o, k, x], i) => guy(out, cam, t, i + 1, o, k, x, 0, -29.1 + 0.2 * (i % 2), 0, -1, { mode: "stand", expr: (["relief", "smile_closed", "relief_open"] as Expr[])[i] }));
      break;
    }
    case 17: smugRow(out, cam, t); break;
    case 18: crew(out, cam, t, f, GUN1, { gunner: "grin", loader: "grin", noMajor: true }); bunched(out, cam, t); break;
    case 19: {
      const [hx, , hz] = HOUSE, sw = (() => { const n = f - SWAT; return n < -10 ? 0 : n < -4 ? smooth((n + 10) / 6) * -0.2 : n < 0 ? -0.2 + 1.2 * smooth((n + 4) / 4) : n < 16 ? 1 : 1 - smooth((n - 16) / 10); })();
      const raised = f < SWAT - 24 ? 0 : smooth((f - (SWAT - 24)) / 10);
      const k = f < SWAT - 10 ? 1 - raised : clamp01(sw);
      const expr: Expr = f < 1475 ? "neutral" : f < SWAT - 10 ? "stern" : f < SWAT + 12 ? "shock" : f < 1563 ? "nervous" : "stern";
      guy(out, cam, t, 8, FARM[1], "f1", hx, 0.45, hz - 4.3, 0, -1, { mode: "stand", expr, prop: ["pan", q(k, 30)], look: f > 1563 ? -1 : 0 });
      // the fly: buzzing loops by his head, gone on the swing, then sitting on his hat
      let fp: V3;
      if (f < SWAT) fp = [hx + 0.35 + 0.28 * Math.sin(t * 5.1), 2.0 + 0.16 * Math.sin(t * 7.3), hz - 4.6 + 0.1 * Math.cos(t * 4)];
      else if (f < 1563) { const u = smooth((f - SWAT) / 20); fp = [hx + 0.35 - 0.9 * u, 2.0 + 0.4 * u, hz - 4.6]; }
      else fp = [hx - 0.05, 2.46, hz - 4.5];
      out.fx.push({ key: `fly${Math.floor(f / 2) % 3}`, cw: 200, ch: 200, draw: (p) => fxFly(p, (Math.floor(f / 2) % 3) / 3), x: fp[0], y: fp[1], z: fp[2], w: 0.22, h: 0.22 });
      if (f >= SWAT && f < SWAT + 6) { const u = (f - SWAT) / 6; out.fx.push({ key: `puff${q(u, 30)}`, cw: 300, ch: 300, draw: (p) => fxPuff(p, q(u, 30)), x: hx + 0.4, y: 1.95, z: hz - 4.7, w: 0.6, h: 0.6, soft: true }); }
      break;
    }
    case 20: lookout(out, cam, t); break;
    case 21:
      crew(out, cam, t, f, GUN1, { gunner: "stern", loader: "neutral", major: f < 1746 ? "stern" : "nervous" });
      gunFx(out, f, [g1x, 0.48, g1z + 1.26], [1, 0, 0]);
      break;
    case 22: {
      const [px, , pz] = PILE;
      guy(out, cam, t, 3, MAJOR, "maj", px + 2.6, 0, pz - 1.6, -0.4, -1, { mode: "stand", expr: f < 1849 ? "stern" : "shock" });
      guy(out, cam, t, 1, DIG[0], "d0", px - 2.7, 0, pz - 1.2, 0.4, -1, { mode: "stand", expr: "dazed" });
      break;
    }
    case 23: {
      const [tx, , tz] = TEN;
      emu(out, cam, t, 140, tx - 0.4, 0, tz + 0.75, 0, -1, { mode: "stand", expr: f < 1904 - 2 ? "neutral" : "smug" });
      break;
    }
    case 24: {
      const [cx, , cz] = CREST;
      out.places.push({ key: "crest", x: cx, y: 0.95, z: cz, geo: "crest", size: [1000, 1000, 1], draw: crest, scale: 0.95 });
      const lightK = light2D(cam, false);
      out.places.push({ key: `roo|${q(lightK)}|${lidAt(t, 150)}`, x: cx + 1.35, y: 0.95, z: cz - 0.05, geo: "emu", size: [800, 1000, 1], draw: (p) => kangaroo(p, lightK, lidAt(t, 150)), scale: 0.92 });
      emu(out, cam, t, 151, cx - 1.35, 0.95, cz - 0.05, 1, 0, { mode: "stand", expr: f < 2023 ? "neutral" : "smug", look: 0 }, false, 0.95);
      if (f >= 2005) {
        const u = smooth((f - 2005) / 18), x = cx - 4.4 + 1.9 * u;
        guy(out, cam, t, 2, DIG[1], "d1", x, 0, cz - 2.2, 0, -1, { mode: f < 2023 ? "stroll" : "stand", phase: q((t * 1.6) % 1, 30), expr: f < 2027 - 2 ? "smile" : "nervous" });
      }
      break;
    }
  }
  return out;
};
/** where the 3D Lewis guns are in shot `id` (world.ts poses its gun meshes from this) */
export const gunsAt = (id: number, f: number): GunPose[] => {
  const rec = firing(f) ? 0.04 : 0;
  switch (id) {
    case 1: case 2: case 8: case 9: case 18: case 21: return [{ pos: GUN1, yaw: 0, recoil: rec }];
    case 7: return [{ pos: [-1.8, 0, -29.7], yaw: Math.PI / 2 }, { pos: [-3.0, 0, -29.5], yaw: Math.PI / 2 + 0.1 }];
    case 11: case 12: return [{ pos: GUN_DAM, yaw: 0, recoil: f >= JAM ? 0 : rec }];
    case 24: return f >= 2005 ? [{ pos: [CREST[0] - 4.4 + 1.9 * smooth((f - 2005) / 18) - 0.05, 1.05, CREST[2] - 2.35], yaw: 0.4, pitch: -0.2 }] : [];
    default: return [];
  }
};
export { fxStars };
