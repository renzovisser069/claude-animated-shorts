// Boston North End, 15 Jan 1919 (photo look + the 2026-12-13 visual upgrades): splat-blended ground (cobbles / mud /
// old snow), Blender brick warehouses, the Blender tank (12 panels that burst open), the Atlantic Avenue El (span over
// the street mouth folds into a V), the molasses as a LiquidSurface (curling crest), harbour water that turns brown,
// Poly Haven props (barrels, crates, buckets, lamps, the pier), 3D particles (syrup drops, rivets, splinters, dust).
import * as THREE from "three";
import { pbr, instance } from "../../engine/assets";
import { splatMaterial, splatGround, scatter } from "../../engine/terrain";
import { LiquidSurface, MOLASSES } from "../../engine/liquid";
import { Particles, Burst } from "../../engine/particles";
import { ctex } from "../../engine/paint";
import { TANK, TR, TH, EL_Z, STREET_W, HARBOR_Z, waveAt, flowDir, frontAt, panelOpen, elSag, stateOf, EL_SNAP_TAU, TOTAL, SHOTS } from "./story";
import type { V3 } from "../../engine/camera";

const sm = (a: number, b: number, x: number) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
const nz = (x: number, z: number) => 0.5 + 0.25 * Math.sin(x * 0.21 + z * 0.13) + 0.15 * Math.sin(x * 0.53 - z * 0.47) + 0.1 * Math.sin(x * 1.3 + z * 1.1);
const isStreet = (x: number, z: number) => (z >= -2 && Math.abs(x) < STREET_W) || (z > -14 && z < -2 && Math.abs(x) < 60);
const isWalk = (x: number, z: number) => (z >= -2 && Math.abs(x) < STREET_W + 2.5) || (z > -16.5 && z < 0.5 && Math.abs(x) < 60);

const S: { tank?: THREE.Group; elA?: THREE.Object3D; elB?: THREE.Object3D; elHolder?: THREE.Group; yard?: LiquidSurface; street?: LiquidSurface;
  P?: Particles; water?: THREE.MeshStandardMaterial; waterTex?: THREE.Texture; drips?: boolean } = {};

const waterTex = () => ctex("mlWater", 512, 512, (g) => {
  const im = g.createImageData(512, 512), d = im.data;
  for (let y = 0; y < 512; y++) for (let x = 0; x < 512; x++) {
    const u = (x / 512) * Math.PI * 2, v = (y / 512) * Math.PI * 2;
    const dx = 0.5 * Math.cos(3 * u + 2 * v) + 0.3 * Math.cos(7 * u - 3 * v + 1) + 0.15 * Math.cos(13 * u + 11 * v);
    const dy = 0.4 * Math.cos(2 * u + 5 * v + 2) + 0.3 * Math.cos(-4 * u + 9 * v) + 0.15 * Math.cos(11 * u - 14 * v);
    const i = (y * 512 + x) * 4; d[i] = 128 + 60 * dx; d[i + 1] = 128 + 60 * dy; d[i + 2] = 255; d[i + 3] = 255;
  }
  g.putImageData(im, 0, 0);
});

/** a rowing boat / harbour launch: a stretched half-sphere hull + thwarts (rounded, not a box) */
const boat = (len: number, col: string) => {
  const g = new THREE.Group(), wood = pbr("weathered_planks", { repeat: [2, 1], color: col });
  const hull = new THREE.Mesh(new THREE.SphereGeometry(1, 24, 10, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2), wood);
  (hull.material as THREE.Material).side = THREE.DoubleSide; hull.scale.set(len / 2, 0.7, len * 0.17); hull.castShadow = true; g.add(hull);
  for (let k = -1; k <= 1; k++) { const t = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.06, len * 0.3), wood); t.position.set(k * len * 0.22, -0.05, 0); g.add(t); }
  return g;
};

export const build = (R: THREE.Group) => {
  // ---- ground: one splat material, cobbles in the streets, mud on walks + yard, old snow in the corners ----
  const ground = splatMaterial([
    { name: "cobblestone_floor_04", scale: 1.7, color: "#d8d0c8", normal: 1.2 },
    { name: "brown_mud", scale: 4.5, color: "#b8a894" },
    { name: "snow_02", scale: 5, color: "#f2f4f8", rough: 0.8 },
  ], { breakup: 0.4, edge: 0.22 });
  R.add(splatGround(260, 220, 260, (x, z) => (z < HARBOR_Z ? -3 : 0) + (isStreet(x, z) ? -0.04 : 0),
    (x, z) => {
      if (isStreet(x, z)) { const rut = 0.25 * sm(0.62, 0.8, nz(x * 2, z * 0.4)); return [1 - rut, rut, 0]; }
      const snow = sm(0.52, 0.7, nz(x, z)) * (isWalk(x, z) ? 0.4 : 1) * (Math.hypot(x - TANK[0], z - TANK[2]) < TR + 4 ? 0.2 : 1);
      return [0.15, 1 - snow, snow];
    }, ground, 0, 20));
  // ---- the tank (12 panels burst) ----
  S.tank = instance("tank", { x: TANK[0], z: TANK[2] }); R.add(S.tank);
  // ---- brick warehouses along the side street (facades to the street), + rows along Commercial Street ----
  const BL: [string, number, number][] = [["bld_a", 11, 14], ["bld_b", 9, 12], ["bld_c", 13, 14]];
  for (const side of [-1, 1]) {
    let z = 0.8 + (side > 0 ? 1.5 : 0), k = side > 0 ? 1 : 0;
    while (z < 110) { const [n, w, d] = BL[k % 3]; const tint = ["#ffffff", "#f0d8cc", "#e8e0d8"][(k + (side > 0 ? 1 : 0)) % 3];
      R.add(instance(n, { x: side * (STREET_W + 2.5 + d / 2), z: z + w / 2, ry: side < 0 ? Math.PI / 2 : -Math.PI / 2, tint })); z += w + 0.15; k++; }
    let x = STREET_W + 2.5 + 0.5; k = side > 0 ? 2 : 1;
    while (x < 120) { const [n, w, d] = BL[k % 3]; if (x > 24) R.add(instance(n, { x: side * (x + w / 2), z: 0.5 + d / 2, ry: Math.PI })); x += w + 0.15; k++; }
  }
  // ---- the elevated railway along Commercial Street; the span over the street mouth is the one that snaps ----
  for (let k = -4; k <= 4; k++) {
    const x0 = 7 + 14 * k, el = instance("el_span", { x: x0, z: EL_Z, ry: Math.PI / 2 });
    if (k === 0) S.elHolder = el; R.add(el);
  }
  // ---- harbour: wharf wall, the pier, boats, water that turns brown ----
  S.waterTex = waterTex(); S.waterTex.wrapS = S.waterTex.wrapT = THREE.RepeatWrapping; S.waterTex.repeat.set(120, 120);
  S.water = new THREE.MeshStandardMaterial({ color: "#3d5866", roughness: 0.12, metalness: 0, normalMap: S.waterTex }); S.water.normalScale.set(0.5, 0.5);
  const wat = new THREE.Mesh(new THREE.PlaneGeometry(1600, 900), S.water); wat.rotation.x = -Math.PI / 2; wat.position.set(0, -1.3, HARBOR_Z - 450); wat.receiveShadow = true; R.add(wat);
  const wall = new THREE.Mesh(new THREE.BoxGeometry(260, 3.2, 1.2), pbr("weathered_planks", { repeat: [90, 1.2], color: "#8a7a6a" })); wall.position.set(0, -1.5, HARBOR_Z + 0.4); wall.castShadow = wall.receiveShadow = true; R.add(wall);
  for (let k = 0; k < 60; k++) { const p = new THREE.Mesh(new THREE.CylinderGeometry(0.17, 0.2, 3.6, 10), pbr("bark_willow", { color: "#6a5a4a" })); p.position.set(-120 + k * 4 + (k % 3) * 0.3, -1.3, HARBOR_Z - 0.4); p.castShadow = true; R.add(p); }
  R.add(instance("modular_wooden_pier", { x: 14, z: HARBOR_Z - 6, y: -0.2, s: 2.2, ry: Math.PI / 2 }));
  R.add(instance("modular_wooden_pier", { x: -18, z: HARBOR_Z - 6, y: -0.2, s: 2.2, ry: Math.PI / 2 }));
  [[6, -70, 7, "#5a6a7a", 0.4], [-12, -82, 9, "#7a4a3a", -0.3], [26, -88, 6, "#4a5a4a", 1.2], [-30, -66, 6, "#6a5a4a", 2.2]].forEach(([x, z, l, c, r]) => {
    const b = boat(l as number, c as string); b.position.set(x as number, -1.15, z as number); b.rotation.y = r as number; R.add(b); });
  // ---- props: barrels + crates on the walks and the yard, street lamps, buckets at the tank, rocks at the wharf ----
  for (let k = 0; k < 8; k++) R.add(instance("street_lamp_01", { x: (k % 2 ? 1 : -1) * (STREET_W + 1.2), z: 6 + k * 12, s: 1.0, ry: k % 2 ? Math.PI / 2 : -Math.PI / 2 }));
  scatter(R, "wooden_barrels_01", 7, [-40, 40, -24, -15], (x, z) => Math.hypot(x - TANK[0], z - TANK[2]) > TR + 3 && Math.abs(x) > 9, { s: [0.9, 1.1], seed: 3 });
  scatter(R, "wooden_crate_01", 10, [-45, 45, -26, -15], (x, z) => Math.hypot(x - TANK[0], z - TANK[2]) > TR + 3 && Math.abs(x) > 8, { s: [0.9, 1.2], seed: 5 });
  scatter(R, "sand_rocks_small_01", 14, [-60, 60, HARBOR_Z + 1, HARBOR_Z + 6], () => true, { s: [0.5, 0.9], seed: 9 });
  for (const [x, z] of [[-7.4, 14], [7.6, 22], [-7.6, 38], [7.4, 51]]) R.add(instance("wooden_barrels_01", { x, z, s: 1, ry: x }));
  for (const [x, z] of [[3.6, -18.4], [5.4, -18.0], [7.0, -17.2]]) R.add(instance("wooden_bucket_01", { x, z, s: 1.4, ry: x * 3 }));
  // painter's ladder against the tank (two rails + rungs)
  const wood = pbr("weathered_planks", { color: "#9a8a72" }), lad = new THREE.Group();
  for (const sx of [-0.28, 0.28]) { const r = new THREE.Mesh(new THREE.BoxGeometry(0.07, 6.2, 0.07), wood); r.position.set(sx, 3.1, 0); r.castShadow = true; lad.add(r); }
  for (let k = 0; k < 18; k++) { const r = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 0.56, 6), wood); r.rotation.z = Math.PI / 2; r.position.set(0, 0.3 + k * 0.33, 0); lad.add(r); }
  lad.position.set(-1.4, 0, -18.9); lad.rotation.x = -0.22; lad.name = "ladder"; R.add(lad);
  // ---- the molasses ----
  S.yard = new LiquidSurface(R, [-62, 62, HARBOR_Z + 1, -1.6], 0.5, flowDir, MOLASSES);
  S.street = new LiquidSurface(R, [-(STREET_W + 2.5), STREET_W + 2.5, -2.2, 112], 0.33, flowDir, MOLASSES);
  S.P = new Particles(R);
  S.drips = true;
};

/** particles for this frame: crest spray along the wave front, rivets + dust when the tank bursts, chips + dust when the
 *  El snaps, slow drips from the seams in the "before" shots */
const bursts = (st: number | "before" | "after", f: number): Burst[] => {
  const B: Burst[] = [];
  if (st === "before") {
    for (let k = 0; k < 7; k++) { const a = -Math.PI / 2 + (k - 3) * 0.09, y = 2.2 * (1 + (k % 5)), r = TR + 0.1;
      B.push({ at: -200, dur: TOTAL + 400, o: [TANK[0] + r * Math.cos(a), y, TANK[2] - r * Math.sin(a)], n: Math.round((TOTAL + 600) / 18), dir: [0, -1, 0], cone: 0.05, speed: [0, 0.2], life: 1.4, size: [0.035, 0.05], kind: "drop", color: "#2a1206", seed: k, ground: 0.02 }); }
    return B;
  }
  if (st === "after") return B;
  const tau = st, fTau0 = f - tau * 30;   // frame at which tau = 0 in this shot's clock
  // tank burst: rivets fly (chips), dust, syrup gush
  if (tau < 2) {
    B.push({ at: fTau0, o: [TANK[0], 3, TANK[2] + TR], n: 260, dir: [0, 0.35, 1], cone: 0.9, speed: [6, 18], life: 1.6, size: [0.05, 0.09], kind: "chip", color: "#3a2418", seed: 1 });
    B.push({ at: fTau0, dur: 12, o: [TANK[0], 4, TANK[2] + TR + 1], n: 90, dir: [0, 0.3, 1], cone: 1.1, speed: [2, 6], spread: 8, life: 2.2, size: [1.2, 2.2], kind: "dust", color: "#cbb9a4", seed: 2 });
    B.push({ at: fTau0, dur: 20, o: [TANK[0], 6, TANK[2] + TR], n: 500, dir: [0, 0.5, 1], cone: 0.7, speed: [5, 12], spread: 6, life: 1.4, size: [0.12, 0.3], kind: "drop", color: "#2a1206", seed: 3 });
  }
  // crest spray along the front in the side street (a moving emitter riding the front)
  const zFront = (ff: number) => -2 + frontAt((ff - fTau0) / 30) - (Math.hypot(0, 32) - TR);
  const crest = (ff: number) => 7.6 * (0.5 + 0.5 * Math.exp(-frontAt((ff - fTau0) / 30) / 28));
  B.push({ at: fTau0 + 18, dur: 200, o: (ff) => [Math.sin(ff * 1.7) * 5, crest(ff) * 0.85, zFront(ff) + 0.3], n: 700, dir: [0, 0.5, 1], cone: 0.5, speed: [2.5, 6], spread: 2, life: 0.9, size: [0.05, 0.14], kind: "drop", color: "#3a1a08", seed: 4 });
  // the El snaps: steel chips + dust + sparks of syrup up the columns
  const fe = fTau0 + EL_SNAP_TAU * 30;
  B.push({ at: fe, o: [0, 7.2, EL_Z], n: 160, dir: [0, 0.6, 0.4], cone: 1.0, speed: [3, 10], life: 1.6, size: [0.08, 0.16], kind: "chip", color: "#2f3a30", seed: 6 });
  B.push({ at: fe, dur: 10, o: [0, 6.5, EL_Z], n: 60, dir: [0, 0.4, 1], cone: 1.2, speed: [1, 3], spread: 5, life: 2.0, size: [1.0, 1.8], kind: "dust", color: "#bfb2a2", seed: 7 });
  B.push({ at: fe - 6, dur: 14, o: [0, 1.5, EL_Z], n: 400, dir: [0, 1, 0.2], cone: 0.5, speed: [6, 11], spread: 9, life: 1.3, size: [0.1, 0.25], kind: "drop", color: "#2a1206", seed: 8 });
  return B;
};

export const props = (id: number, f: number) => {
  const st = stateOf(id, f), t = f / 30;
  // tank panels: swing outward around their feet (pivot = panel origin at the foot, axis = the tangent)
  if (S.tank) S.tank.traverse((o) => {
    const m = /^panel_(\d+)$/.exec(o.name);
    if (m) { const s = +m[1], am = ((s + 0.5) / 12) * Math.PI * 2, k = panelOpen(st, s);
      if (!o.userData.r0) o.userData.r0 = o.quaternion.clone();
      const axis = new THREE.Vector3(-Math.sin(am), 0, -Math.cos(am));        // tangent in three.js (blender (x,y) -> (x,-z))
      o.quaternion.copy(o.userData.r0 as THREE.Quaternion).premultiply(new THREE.Quaternion().setFromAxisAngle(axis, k * 1.45)); }
    if (o.name === "roof") { if (!o.userData.p0) o.userData.p0 = o.position.clone();
      const k = st === "before" ? 0 : st === "after" ? 1 : sm(0.1, 1.2, st); o.position.copy(o.userData.p0 as THREE.Vector3); o.position.y -= 9.5 * k; o.rotation.x = -0.35 * k; o.rotation.z = 0.18 * k; }
  });
  // the El span folds into a V
  if (S.elHolder) { const a = S.elHolder.getObjectByName("el_a"), b = S.elHolder.getObjectByName("el_b"), k = elSag(st);
    if (a) { if (a.userData.r === undefined) a.userData.r = a.rotation.x; a.rotation.x = (a.userData.r as number) - k; }
    if (b) { if (b.userData.r === undefined) b.userData.r = b.rotation.x; b.rotation.x = (b.userData.r as number) + k; } }
  // the painter's ladder only in the flashback
  const lad = S.tank?.parent?.getObjectByName("ladder"); if (lad) lad.visible = st === "before";
  // molasses
  const fn = st === "before" ? null : (x: number, z: number) => waveAt(x, z, st);
  for (const L of [S.yard, S.street]) if (L) { const m = L.mesh.material as THREE.MeshPhysicalMaterial; m.envMapIntensity = st === "after" ? 0.12 : 0.45; m.clearcoat = st === "after" ? 0.15 : 0.35; m.roughness = st === "after" ? 0.45 : 0.32; if (st === "after") m.color.setRGB(1.7, 1.05, 0.62); else m.color.setRGB(1.1, 0.95, 0.85); }
  S.yard?.update(SHOTS[id - 1].scene === "harbor" ? null : fn, t); S.street?.update(fn, t);
  // harbour water: grey-blue before, brown after (and the waves move)
  if (S.water && S.waterTex) { S.water.color.set(st === "after" ? "#4a2a12" : "#3d5866"); S.waterTex.offset.set(t * 0.004, t * 0.006); }
  S.P?.update(f, bursts(st, f));
};
void (null as unknown as V3); void TH;
