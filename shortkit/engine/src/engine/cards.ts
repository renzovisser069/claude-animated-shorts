// Cards: every character / animal / effect is a lit flat card in the 3D world (canvas drawing -> texture, shared by a
// pool so identical drawings share one canvas). This module is the reusable part of a short's cast: placing people
// (front / side / back views, squash & stretch, spins), dancers, crowds, contact shadows, reaction pops ("!", "?",
// anger), sweat, music notes. A short's own cast.ts writes scenes with these and returns a Stage for each frame.
import * as THREE from "three";
import { Pen, bodyFront, bodySide, fxContact, fxShadow, fxNote, Outfit, Expr, FrontOpts, SideOpts, Prop } from "./toon";
import { fxSweat, fxAnger, fxExclaim, fxQuestion } from "./fxplus";
import { FPS, clamp01 } from "./cues";
import type { V3 } from "./camera";
import { NOINK } from "./ink";
import { cardShade, blobMaterial, CARD_K } from "./cardshade";

// ---------------- canvas pool + meshes (as in the emu short) ----------------
type Entry = { cv: HTMLCanvasElement; tex: THREE.CanvasTexture; w: number; h: number };
export type Req = { key: string; w: number; h: number; k: number; draw: (p: Pen) => void; tex?: THREE.CanvasTexture };
const makeEntry = (w: number, h: number): Entry => {
  const cv = document.createElement("canvas"); cv.width = w; cv.height = h;
  const tex = new THREE.CanvasTexture(cv); tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 8;
  return { cv, tex, w, h };
};
export class Pool {
  private live = new Map<string, Entry>(); private free: Entry[] = []; private reqs: Req[] = [];
  req(key: string, w: number, h: number, k: number, draw: (p: Pen) => void) { const r: Req = { key: `${w}x${h}|${key}`, w, h, k, draw }; this.reqs.push(r); return r; }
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
        r.draw(new Pen(g)); e.tex.needsUpdate = true; this.live.set(key, e);
      }
      for (const r of rs) r.tex = e.tex;
    }
    this.reqs = [];
    if (this.free.length > 300) this.free.splice(0, this.free.length - 300);
  }
}
const blank = (() => { const c = document.createElement("canvas"); c.width = c.height = 2; return new THREE.CanvasTexture(c); })();
export const SU = 0.00216;
const cardGeo = (w: number, h: number, sole = 975) => { const g = new THREE.PlaneGeometry(w * SU, h * SU); g.translate(0, (sole - h / 2) * SU, 0); return g; };
/** card shapes: people 600 x 1000 design units, animals 800 x 1000, wide props 1000 x 1000 (soles at y = 975) */
export const GEO = { body: cardGeo(600, 1000), animal: cardGeo(800, 1000), wide: cardGeo(1000, 1000) };
export type GeoName = keyof typeof GEO;
const CARD = new THREE.PlaneGeometry(1, 1);
export class Actor {
  mesh: THREE.Mesh; mat: THREE.MeshLambertMaterial; dmat: THREE.MeshDepthMaterial; r: Req | null = null;
  constructor(parent: THREE.Object3D, geo: THREE.BufferGeometry = GEO.body) {
    this.mat = cardShade(new THREE.MeshLambertMaterial({ map: blank, alphaTest: 0.5, side: THREE.DoubleSide })); this.mat.alphaToCoverage = false;
    this.dmat = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking, map: blank, alphaTest: 0.5, side: THREE.DoubleSide });
    this.mesh = new THREE.Mesh(geo, this.mat); this.mesh.customDepthMaterial = this.dmat;
    this.mesh.onBeforeRender = (r) => { const rt = r.getRenderTarget(); CARD_K.uPx.value = (rt ? rt.height : r.domElement.height) / 1920; };
    this.mesh.castShadow = false; this.mesh.receiveShadow = true; this.mesh.visible = false;
    this.mesh.rotation.order = "YXZ"; this.mesh.renderOrder = 1; this.mesh.layers.set(NOINK); parent.add(this.mesh);
  }
  bind() { const t = this.r?.tex; if (t) { this.mat.map = t; this.dmat.map = t; } }
}
export class Fx {
  mesh: THREE.Mesh; mat: THREE.MeshBasicMaterial; soft: THREE.MeshBasicMaterial; blob: THREE.MeshBasicMaterial; r: Req | null = null;
  constructor(parent: THREE.Object3D) {
    this.mat = new THREE.MeshBasicMaterial({ map: blank, alphaTest: 0.5, side: THREE.DoubleSide }); this.mat.alphaToCoverage = false;
    this.soft = new THREE.MeshBasicMaterial({ map: blank, transparent: true, depthWrite: false, side: THREE.DoubleSide });
    this.blob = blobMaterial(blank);
    this.mesh = new THREE.Mesh(CARD, this.mat); this.mesh.visible = false; this.mesh.layers.set(NOINK); parent.add(this.mesh);
  }
  use(soft: boolean) { this.mesh.material = soft ? this.soft : this.mat; }
  bind() {
    const t = this.r?.tex; if (!t) return;
    if (this.r!.key.includes("|blob|")) {
      if (t.generateMipmaps) { t.generateMipmaps = false; t.minFilter = THREE.LinearFilter; t.needsUpdate = true; }
      this.blob.map = t; this.mesh.material = this.blob; this.mesh.renderOrder = 0.5;
    } else { this.mat.map = t; this.soft.map = t; this.mesh.renderOrder = 0; }
  }
}

// ---------------- placements ----------------
export type Place = { key: string; draw: (p: Pen) => void; x: number; y: number; z: number; scale?: number; mirror?: boolean; yaw?: number; geo?: GeoName; roll?: number;
  size?: [number, number, number]; sx?: number; sy?: number };
export type FxPlace = { key: string; cw: number; ch: number; draw: (p: Pen) => void; x: number; y: number; z: number; w: number; h: number; flat?: boolean; rot?: number; soft?: boolean };
export type CamInfo = { pos: THREE.Vector3; right: THREE.Vector3; sun: THREE.Vector3 };
export type Stage = { places: Place[]; fx: FxPlace[] };

export const hh = (i: number, s = 0) => { const v = Math.sin(i * 127.1 + s * 311.7) * 43758.5453; return v - Math.floor(v); };
export const q = (v: number, n = 120) => Math.round(v * n) / n;
const tmp = new THREE.Vector3();
const SUN = new THREE.Vector3(0.5, 0.75, -0.4).normalize();
let LNAME: "day" | "golden" = "day";
/** call once per frame before placing anything: the scene light and the shot's sun direction */
export const beginStage = (light: "day" | "golden", sun: THREE.Vector3) => { LNAME = light; SUN.copy(sun).normalize(); };
export const tier = (d: number): [number, number, number] =>
  d < 3.0 ? [1800, 3000, 3.0] : d < 6.5 ? [1080, 1800, 1.8] : d < 16 ? [480, 800, 0.8] : d < 40 ? [240, 400, 0.4] : [120, 200, 0.2];
export const light2D = (cam: CamInfo, mirror: boolean) => {
  const sx = SUN.dot(cam.right) * (mirror ? -1 : 1), sy = -SUN.y;
  return Math.round(Math.atan2(sy, sx) / (Math.PI / 4)) * (Math.PI / 4);
};
type View = { kind: "front" | "back" | "side"; mirror: boolean };
export const viewOf = (cam: CamInfo, x: number, z: number, dx: number, dz: number): View => {
  const tx = cam.pos.x - x, tz = cam.pos.z - z, tl = Math.hypot(tx, tz) || 1, dl = Math.hypot(dx, dz) || 1;
  const c = (tx * dx + tz * dz) / (tl * dl);
  return { kind: c > 0.55 ? "front" : c < -0.55 ? "back" : "side", mirror: (dx * cam.right.x + dz * cam.right.z) < 0 };
};
const LID = [0.5, 1, 1, 0.5];
export const lidAt = (t: number, i: number) => {
  const f = Math.round(t * FPS);
  let s = Math.round(-60 * hh(i, 9));
  for (let n = 0; s <= f && n < 400; n++) { const k = f - s; if (k >= 0 && k < 4) return LID[k]; s += Math.round(15 + 54 * hh(i * 31 + n, 13)); }
  return 0;
};
export const fkey = (o: object) => JSON.stringify(o, (_k, v) => (typeof v === "number" ? q(v) : v));

// ---------------- drawing one person ----------------
export type Pose = { mode: FrontOpts["mode"]; expr: Expr; prop?: Prop; phase?: number; look?: number; tilt?: number; headTilt?: number; wave?: number; lift?: number };
const CONTACT: Record<"day" | "golden", [number, number, number]> = { day: [0.2, 0.21, 0.33], golden: [0.24, 0.2, 0.33] };
const TAIL: [number, number, number] = [0.42, 0.44, 0.62];
const toSrgb = (v: number) => { const c = clamp01(v); return c <= 0.0031308 ? 12.92 * c : 1.055 * c ** (1 / 2.4) - 0.055; };
const hexOf = (c: [number, number, number], k: number) => "#" + c.map((v) => Math.round(255 * toSrgb(1 - (1 - v) * k)).toString(16).padStart(2, "0")).join("");
export const blob = (out: Stage, x: number, y: number, z: number, sc = 1, k = 1) => {
  const hl = Math.hypot(SUN.x, SUN.z) || 1, ox = -SUN.x / hl, oz = -SUN.z / hl, rot = Math.atan2(-ox, -oz);
  if (LNAME === "day") {
    const el = Math.asin(Math.min(0.99, Math.max(0.1, SUN.y)));
    const len = Math.min(2.4, Math.max(0.5, 1.6 / Math.tan(el))) * sc, h = len + 0.55 * sc, c = 0.3 * h, tc = hexOf(TAIL, k);
    out.fx.push({ key: `blob|shadow|${tc}`, cw: 128, ch: 256, draw: (p) => fxShadow(p, tc), x: x + ox * c, y: y + 0.018, z: z + oz * c, w: 0.72 * sc, h, flat: true, rot });
  }
  const cc = hexOf(CONTACT[LNAME], k);
  out.fx.push({ key: `blob|contact|${cc}`, cw: 128, ch: 128, draw: (p) => fxContact(p, cc), x, y: y + 0.022, z, w: 0.52 * sc, h: 0.4 * sc, flat: true, rot });
};
/** a person at (x, y, z) facing (dx, dz). hop lifts the card (squash on landing), spin flips it like a turn. */
export const guy = (out: Stage, cam: CamInfo, t: number, i: number, o: Outfit, okey: string, x: number, y: number, z: number, dx: number, dz: number, pose: Pose,
  extra: { hop?: number; squash?: number; spin?: boolean; shadow?: boolean; scale?: number; lean?: number } = {}) => {
  const view = viewOf(cam, x, z, dx, dz), sc = extra.scale ?? 1;
  const d = cam.pos.distanceTo(tmp.set(x, y + 1.2, z)) / sc;
  const [w, h, k] = tier(d);
  // spinning: the card turns side-on (squeezed) and flips its mirror every half turn
  const side = view.kind === "side" && pose.mode !== "dance" && pose.mode !== "sit" && pose.mode !== "fall";
  let mirror = side && view.mirror;
  const blink = lidAt(t, i), light = light2D(cam, mirror), seed = (i % 7) + 1;
  const fo: FrontOpts = { mode: pose.mode, expr: pose.expr, prop: pose.prop ?? null, phase: pose.phase ?? 0, look: pose.look ?? 0, tilt: pose.tilt ?? 0,
    headTilt: pose.headTilt ?? 0, wave: pose.wave, lift: pose.lift ?? 60, blink, light, seed, back: view.kind === "back" };
  const so: SideOpts = { mode: pose.mode === "stroll" ? "march" : "stand", phase: pose.phase ?? 0, expr: pose.expr, blink, light, seed, stride: 0.8, stomp: 0.6 };
  const key = side ? `S|${okey}|${fkey(so)}` : `F|${okey}|${fkey(fo)}`;
  let sx = 1, sy = 1;
  if (extra.squash) { sy = 1 - 0.12 * extra.squash; sx = 1 + 0.1 * extra.squash; }
  if (extra.hop) { sy *= 1 + 0.06 * extra.hop; sx *= 1 - 0.04 * extra.hop; }
  if (extra.spin) { const turn = (t * 2.2 + hh(i, 40)) % 1; sx *= Math.max(0.25, Math.abs(Math.cos(turn * Math.PI * 2))); mirror = turn % 1 > 0.25 && turn < 0.75; }
  out.places.push({ key, x, y: y + (extra.hop ?? 0) * 0.32, z, scale: sc, mirror, size: [w, h, k], geo: "body", sx, sy, roll: extra.lean ?? 0,
    draw: (p) => (side ? bodySide(p, o, so) : bodyFront(p, o, fo)) });
  if (extra.shadow !== false) blob(out, x, y, z, (pose.mode === "sit" ? 1.2 : 1) * sc * (1 - 0.3 * (extra.hop ?? 0)), 1 - 0.4 * (extra.hop ?? 0));
};
/** dancer motion: own tempo, hop + squash, optional spin; energy 0..1 (exhausted dancers barely lift) */
export const dance = (t: number, i: number, energy = 1) => {
  const hz = 1.4 + 0.9 * hh(i, 30), ph = (t * hz + hh(i, 31)) % 1, s = Math.sin(ph * Math.PI * 2);
  const hop = energy * Math.max(0, Math.sin(ph * Math.PI * 4)) * (0.6 + 0.4 * hh(i, 32));
  const land = energy * Math.max(0, -Math.sin(ph * Math.PI * 4)) ** 3;
  return { phase: q(ph, 24), hop, squash: land, tilt: 6 * energy * s, spin: hh(i, 33) > 0.82 && energy > 0.6 };
};
export const fxAt = (out: Stage, key: string, cw: number, ch: number, draw: (p: Pen) => void, p: V3, w: number, h: number, rot = 0, soft = false) =>
  out.fx.push({ key, cw, ch, draw, x: p[0], y: p[1], z: p[2], w, h, rot, soft });
export const pop = (out: Stage, f: number, at: number, kind: "!" | "?" | "anger", p: V3, size = 0.5) => {
  const n = f - at; if (n < 0 || n > 30) return;
  const k = q(Math.min(1, n / 8), 30), fade = n > 24 ? 1 - (n - 24) / 6 : 1;
  p = [p[0], p[1] - 0.15, p[2]];
  if (fade <= 0) return;
  if (kind === "!") fxAt(out, `ex${k}`, 160, 300, (pn) => fxExclaim(pn, k), p, size * 0.55 * fade, size * fade);
  else if (kind === "?") fxAt(out, `qm${k}`, 200, 300, (pn) => fxQuestion(pn, k), p, size * 0.65 * fade, size * fade);
  else { const kk = q(0.5 + 0.5 * Math.sin(n * 0.9), 10); fxAt(out, `ang${kk}`, 240, 240, (pn) => fxAnger(pn, kk), p, size * 0.7, size * 0.7); }
};
export const sweat = (out: Stage, t: number, i: number, x: number, y: number, z: number, cam: CamInfo) => {
  const u = q(((t * 1.3 + hh(i, 50)) % 1), 15), side = hh(i, 51) > 0.5 ? 1 : -1;
  fxAt(out, `sw${u}`, 200, 260, (p) => fxSweat(p, u), [x + cam.right.x * 0.3 * side, y + 2.0 - 0.15 * u, z + cam.right.z * 0.3 * side], 0.14, 0.18);
};
export const notes = (out: Stage, t: number, i: number, x: number, y: number, z: number, cam: CamInfo, n = 3) => {
  for (let k = 0; k < n; k++) {
    const age = ((t * 0.8 + k / n + hh(i, 60)) % 1), pop2 = Math.min(1, age * 6) * (age > 0.8 ? (1 - age) / 0.2 : 1), kind = (k + i) % 2;
    if (pop2 < 0.05) continue;
    const sd = 0.3 + 0.6 * age;
    out.fx.push({ key: `note${kind}`, cw: 220, ch: 260, draw: (p) => fxNote(p, kind), x: x + cam.right.x * sd, y: y + 1.8 + 1.2 * age, z: z + cam.right.z * sd, w: 0.24 * pop2, h: 0.28 * pop2, rot: 0.3 * Math.sin(age * 6 + k) });
  }
};

// ---------------- crowds ----------------
/** who: outfit picker for crowd member i (default: the medieval townsfolk of outfits.ts) */
export type Who = (i: number) => [Outfit, string];
let WHO: Who = (i) => [{ jacket: "#3f6fb5", pants: "#3b3f52", boots: "#4a3426" }, "x"];
export const setCrowdOutfits = (w: Who) => { WHO = w; };
/** dancers packed into a disc. n dancers, centre (cx, cz), radius r; keep-out discs [x, z, r] */
export const crowd = (out: Stage, cam: CamInfo, t: number, n: number, cx: number, cz: number, r: number, energy: number, exprs: Expr[], keep: [number, number, number][] = [], first = 100) => {
  for (let j = 0; j < n; j++) {
    const i = first + j, a = hh(i, 1) * Math.PI * 2, rr = Math.sqrt(hh(i, 2)) * r, x = cx + Math.cos(a) * rr, z = cz + Math.sin(a) * rr;
    if (keep.some(([kx, kz, kr]) => Math.hypot(x - kx, z - kz) < kr)) continue;
    if (cam.pos.distanceTo(tmp.set(x, 1, z)) < 3.0) continue;
    const [o, k] = WHO(i), m = dance(t, i, energy * (0.7 + 0.3 * hh(i, 3)));
    guy(out, cam, t, i, o, k, x, 0, z, Math.cos(hh(i, 4) * 6.28), Math.sin(hh(i, 4) * 6.28), { mode: "dance", expr: exprs[i % exprs.length], phase: m.phase, tilt: m.tilt },
      { hop: m.hop, squash: m.squash, spin: m.spin });
    if (energy < 0.6 && i % 3 === 0 && cam.pos.distanceTo(tmp.set(x, 1, z)) < 14) sweat(out, t, i, x, 0, z, cam);
  }
};

