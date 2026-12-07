// The "realistic" world look (measured on the reference: flat toon characters in a near-photoreal countryside):
// dense 3D grass that sways, full oak trees made of hundreds of leaf-cluster cards (inner / lower leaves darker, real
// shadows), cumulus clouds with grey-blue bellies, asphalt roads with markings, crop fields, fence lines, distant tree
// lines. No ink lines on the world (the characters keep their own drawn outlines). Everything here is procedural.
import * as THREE from "three";
import { ctex } from "./paint";
import { twoTone } from "./shade";
import { NOINK } from "./ink";
import type { V3 } from "./camera";

const TAU = Math.PI * 2;
const U = (r: () => number, a: number, b: number) => a + (b - a) * r();
export const rnd = (i: number, s = 0) => { const v = Math.sin(i * 127.1 + s * 311.7) * 43758.5453; return v - Math.floor(v); };
const V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);

// ---------------- wind (one uniform shared by grass + leaves) ----------------
export const WIND = { uTime: { value: 0 }, uWind: { value: 1 } };
/** add a wind sway to a material: vertices bend with their height above the instance origin */
const windy = <T extends THREE.Material>(m: T, amp: number, key: string): T => {
  const prev = m.onBeforeCompile.bind(m);
  m.onBeforeCompile = (sh, r) => {
    prev(sh, r);
    Object.assign(sh.uniforms, WIND);
    sh.vertexShader = sh.vertexShader.replace("#include <common>", "#include <common>\nuniform float uTime; uniform float uWind;")
      .replace("#include <begin_vertex>", `#include <begin_vertex>
        #ifdef USE_INSTANCING
          vec3 ip = (instanceMatrix * vec4(0.0, 0.0, 0.0, 1.0)).xyz;
        #else
          vec3 ip = vec3(0.0);
        #endif
        float sw = sin(uTime * 1.9 + ip.x * 0.35 + ip.z * 0.21) + 0.45 * sin(uTime * 4.3 + ip.x * 1.3 - ip.z * 0.7);
        transformed.x += ${amp.toFixed(3)} * uWind * sw * max(0.0, position.y);
        transformed.z += ${(amp * 0.6).toFixed(3)} * uWind * cos(uTime * 1.6 + ip.z * 0.3) * max(0.0, position.y);`);
  };
  const pk = m.customProgramCacheKey.bind(m);
  m.customProgramCacheKey = () => pk() + "_wind_" + key;
  return m;
};

// ---------------- textures ----------------
/** soil / short lawn under the grass (1024 px = 4 m) */
export const lawnTex = () => ctex("realLawn", 1024, 1024, (g, r) => {
  g.fillStyle = "#3f6a22"; g.fillRect(0, 0, 1024, 1024);
  for (let i = 0; i < 26; i++) { const x = U(r, 0, 1024), y = U(r, 0, 1024), rad = U(r, 80, 260), gr = g.createRadialGradient(x, y, 0, x, y, rad);
    gr.addColorStop(0, r() > 0.5 ? "rgba(120,160,60,0.45)" : "rgba(40,70,20,0.45)"); gr.addColorStop(1, "rgba(0,0,0,0)"); g.fillStyle = gr; g.fillRect(x - rad, y - rad, 2 * rad, 2 * rad); }
  g.lineWidth = 2;
  for (let i = 0; i < 9000; i++) { const x = U(r, 0, 1024), y = U(r, 0, 1024), h = U(r, 5, 14); g.strokeStyle = r() > 0.5 ? "rgba(140,190,70,0.5)" : "rgba(30,60,15,0.5)";
    g.beginPath(); g.moveTo(x, y); g.lineTo(x + U(r, -3, 3), y - h); g.stroke(); }
});
/** asphalt road strip texture: u across the road (0..1 = full width), v along (1 tile = 12 m): white edge lines, yellow dashed centre */
export const roadTex = () => ctex("realRoad", 512, 1024, (g, r) => {
  g.fillStyle = "#4a4c50"; g.fillRect(0, 0, 512, 1024);
  for (let i = 0; i < 9000; i++) { const x = U(r, 0, 512), y = U(r, 0, 1024); g.fillStyle = r() > 0.5 ? "rgba(255,255,255,0.07)" : "rgba(0,0,0,0.12)"; g.fillRect(x, y, 2, 2); }
  for (let i = 0; i < 6; i++) { const x = U(r, 0, 512), y = U(r, 0, 1024), rad = U(r, 40, 120), gr = g.createRadialGradient(x, y, 0, x, y, rad);
    gr.addColorStop(0, "rgba(30,30,34,0.35)"); gr.addColorStop(1, "rgba(0,0,0,0)"); g.fillStyle = gr; g.fillRect(x - rad, y - rad, 2 * rad, 2 * rad); }
  g.fillStyle = "#3c3e42"; g.fillRect(150, 0, 60, 1024); g.fillRect(302, 0, 60, 1024); // wheel tracks, slightly darker
  g.fillStyle = "#e9e6dc"; g.fillRect(22, 0, 12, 1024); g.fillRect(478, 0, 12, 1024);    // edge lines
  g.fillStyle = "#e8c33a"; g.fillRect(250, 0, 12, 512);                                  // centre dash (half the tile)
});
/** crop field rows (1024 px = 16 m): stripes of green / golden crops with soil gaps */
export const fieldTex = (key: string, a: string, b: string, soil = "#7a5b3a") => ctex("realField" + key, 1024, 1024, (g, r) => {
  g.fillStyle = soil; g.fillRect(0, 0, 1024, 1024);
  for (let x = 0; x < 1024; x += 32) { g.fillStyle = r() > 0.5 ? a : b; g.fillRect(x + 4, 0, 24, 1024);
    for (let k = 0; k < 120; k++) { g.fillStyle = r() > 0.5 ? "rgba(255,255,220,0.18)" : "rgba(0,0,0,0.15)"; g.fillRect(x + 4 + U(r, 0, 22), U(r, 0, 1024), 3, U(r, 6, 16)); } }
});
/** leaf cluster on alpha (256 x 256): ~70 small leaves, mixed greens, darker veins */
export const leafTex = (key = "a", tint = 0) => ctex("realLeaf" + key, 256, 256, (g, r) => {
  const cols = tint ? ["#5f8f2a", "#77a83a", "#4a7a22", "#8cbd48", "#3e6a1d"] : ["#4f8a2a", "#6aa236", "#3c6e1e", "#86b944", "#2f5a17"];
  for (let i = 0; i < 70; i++) {
    const a = U(r, 0, TAU), d = Math.sqrt(r()) * 108, x = 128 + Math.cos(a) * d, y = 128 + Math.sin(a) * d, s = U(r, 9, 17), rot = U(r, 0, TAU);
    g.save(); g.translate(x, y); g.rotate(rot);
    g.fillStyle = cols[Math.floor(r() * cols.length)]; g.beginPath(); g.ellipse(0, 0, s, s * 0.52, 0, 0, TAU); g.fill();
    g.strokeStyle = "rgba(20,40,10,0.45)"; g.lineWidth = 1.2; g.beginPath(); g.moveTo(-s, 0); g.lineTo(s, 0); g.stroke();
    g.restore();
  }
});
/** bark: grey-brown with vertical fissures */
export const barkTex = () => ctex("realBark", 256, 512, (g, r) => {
  g.fillStyle = "#6a5a4a"; g.fillRect(0, 0, 256, 512);
  for (let i = 0; i < 70; i++) { const x = U(r, 0, 256); g.strokeStyle = r() > 0.4 ? "rgba(40,30,25,0.6)" : "rgba(150,135,115,0.4)"; g.lineWidth = U(r, 2, 6);
    g.beginPath(); g.moveTo(x, 0); for (let y = 0; y <= 512; y += 32) g.lineTo(x + U(r, -6, 6), y); g.stroke(); }
  for (let i = 0; i < 40; i++) { g.fillStyle = "rgba(110,130,90,0.25)"; g.beginPath(); g.ellipse(U(r, 0, 256), U(r, 0, 512), U(r, 8, 22), U(r, 6, 14), 0, 0, TAU); g.fill(); }
});
/** cumulus cloud (1024 x 512): a cauliflower of soft puffs, bright crown, grey-blue belly, soft edges */
export const cloudTex = (seed: number, golden = false) => ctex(`realCloud${seed}${golden ? "g" : ""}`, 1024, 512, (g, r0) => {
  let s = seed * 9301 + 49297; const r = () => { s = (s * 16807) % 2147483647; return (s % 100000) / 100000; }; void r0;
  const puffs: [number, number, number][] = [];
  const n = 26 + Math.floor(r() * 10);
  for (let i = 0; i < n; i++) { const u = r(), x = 140 + u * 744, top = 300 - 190 * Math.sin(Math.PI * u) * (0.7 + 0.3 * r()); puffs.push([x + (r() - 0.5) * 40, top + (r() - 0.2) * 70, 50 + r() * 70 * Math.sin(Math.PI * u + 0.3)]); }
  const lit = golden ? "255,226,190" : "255,255,255", mid = golden ? "238,190,170" : "226,232,242", belly = golden ? "160,130,160" : "150,165,190";
  for (const [x, y, rad] of puffs) {
    const gr = g.createRadialGradient(x - rad * 0.25, y - rad * 0.35, rad * 0.1, x, y, rad);
    gr.addColorStop(0, `rgba(${lit},1)`); gr.addColorStop(0.6, `rgba(${mid},0.95)`); gr.addColorStop(1, `rgba(${mid},0)`);
    g.fillStyle = gr; g.beginPath(); g.arc(x, y, rad, 0, TAU); g.fill();
  }
  // flat grey-blue belly
  const bg = g.createLinearGradient(0, 260, 0, 380); bg.addColorStop(0, `rgba(${belly},0)`); bg.addColorStop(1, `rgba(${belly},0.85)`);
  g.globalCompositeOperation = "source-atop"; g.fillStyle = bg; g.fillRect(0, 230, 1024, 200); g.globalCompositeOperation = "source-over";
  const im = g.getImageData(0, 0, 1024, 512); // cut the bottom flat
  for (let y = 360; y < 512; y++) for (let x = 0; x < 1024; x++) { const i = (y * 1024 + x) * 4 + 3; im.data[i] = Math.round(im.data[i] * Math.max(0, 1 - (y - 360) / 30)); }
  g.putImageData(im, 0, 0);
});
/** distant tree line silhouette (2048 x 256): bumpy crowns in hazy green */
export const treelineTex = () => ctex("realTreeline", 2048, 256, (g, r) => {
  for (let x = -40; x < 2100; x += U(r, 30, 70)) { const h = U(r, 90, 210), w = U(r, 50, 110);
    g.fillStyle = r() > 0.5 ? "#4d6f3c" : "#5c7d47"; g.beginPath(); g.ellipse(x, 256 - h * 0.55, w, h * 0.55, 0, 0, TAU); g.fill(); g.fillRect(x - w, 256 - h * 0.55, 2 * w, h * 0.55); }
});

// ---------------- grass ----------------
/** one clump: 7 tapered, slightly bent blades with a dark base -> light tip vertex gradient */
const clumpGeo = (() => {
  const pos: number[] = [], col: number[] = [], nrm: number[] = [];
  for (let b = 0; b < 7; b++) {
    const a = (b / 7) * TAU + rnd(b, 1), r0 = 0.04 * rnd(b, 2), h = 0.65 + 0.5 * rnd(b, 3), w = 0.022, lean = 0.25 + 0.25 * rnd(b, 4);
    const bx = Math.cos(a) * r0, bz = Math.sin(a) * r0, dx = Math.cos(a + 1.3) * w, dz = Math.sin(a + 1.3) * w, ox = Math.cos(a) * lean * h, oz = Math.sin(a) * lean * h;
    const mid = [bx + ox * 0.35, h * 0.55, bz + oz * 0.35], tip = [bx + ox, h, bz + oz];
    const L = [bx - dx, 0, bz - dz], R = [bx + dx, 0, bz + dz], ML = [mid[0] - dx * 0.6, mid[1], mid[2] - dz * 0.6], MR = [mid[0] + dx * 0.6, mid[1], mid[2] + dz * 0.6];
    const tri = (p: number[][], c: number[]) => { for (let i = 0; i < 3; i++) { pos.push(...p[i]); col.push(c[i], c[i], c[i]); nrm.push(0, 1, 0); } };
    tri([L, R, MR], [0.12, 0.12, 0.6]); tri([L, MR, ML], [0.12, 0.6, 0.6]); tri([ML, MR, tip], [0.6, 0.6, 1.0]);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute("normal", new THREE.Float32BufferAttribute(nrm, 3));
  g.setAttribute("color", new THREE.Float32BufferAttribute(col, 3));
  return g;
})();
export type GrassOpts = { x0: number; x1: number; z0: number; z1: number; count: number; height?: number; density?: (x: number, z: number) => number;
  avoid?: (x: number, z: number) => boolean; seed?: number; dry?: number };
/** a field of grass clumps (instanced, wind-blown, lit like the ground, no ink). height = metres of a full blade */
export const grass = (o: GrassOpts) => {
  const mat = windy(twoTone(new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide })), 0.13, "grass");
  const pts: number[] = [], seed = o.seed ?? 1;
  for (let i = 0; pts.length < o.count * 4 && i < o.count * 6; i++) {
    const x = o.x0 + rnd(i, 11 + seed) * (o.x1 - o.x0), z = o.z0 + rnd(i, 12 + seed) * (o.z1 - o.z0);
    if (o.avoid?.(x, z)) continue;
    if (o.density && rnd(i, 13 + seed) > o.density(x, z)) continue;
    pts.push(x, z, rnd(i, 14 + seed), rnd(i, 15 + seed));
  }
  const n = pts.length / 4, im = new THREE.InstancedMesh(clumpGeo, mat, n), q = new THREE.Quaternion(), m4 = new THREE.Matrix4(), c = new THREE.Color();
  const H = o.height ?? 0.45, dry = o.dry ?? 0.15;
  for (let i = 0; i < n; i++) {
    const s = H * (0.6 + 0.8 * pts[i * 4 + 3]);
    q.setFromAxisAngle(V(0, 1, 0), pts[i * 4 + 2] * TAU);
    im.setMatrixAt(i, m4.compose(V(pts[i * 4], 0, pts[i * 4 + 1]), q, V(0.9 + 0.4 * pts[i * 4 + 2], s, 0.9 + 0.4 * pts[i * 4 + 2])));
    const k = pts[i * 4 + 3];
    const v = rnd(i, 22); c.setRGB(0.16 + 0.16 * k + dry * 0.4 * rnd(i, 21), 0.36 + 0.2 * k, 0.07 + 0.05 * k).multiplyScalar(0.75 + 0.45 * v);
    im.setColorAt(i, c);
  }
  im.receiveShadow = true; im.layers.set(NOINK); im.frustumCulled = false;
  return im;
};

// ---------------- trees ----------------
export type TreeOpts = { x: number; z: number; h: number; seed?: number; spread?: number; y?: number; lean?: number };
/** a full broadleaf tree: trunk + limbs (bark), crown of leaf-cluster cards in several lobes, shading baked per card */
export const tree = (o: TreeOpts) => {
  const grp = new THREE.Group(), seed = o.seed ?? 1, H = o.h, S = (o.spread ?? 1) * H * 0.42, y0 = o.y ?? 0;
  const barkM = twoTone(new THREE.MeshLambertMaterial({ map: barkTex() }));
  const limb = (a: THREE.Vector3, b: THREE.Vector3, r0: number, r1: number) => {
    const g = new THREE.CylinderGeometry(r1, r0, a.distanceTo(b), 9, 1);
    const m = new THREE.Mesh(g, barkM);
    m.position.copy(a.clone().add(b).multiplyScalar(0.5)); m.quaternion.setFromUnitVectors(V(0, 1, 0), b.clone().sub(a).normalize());
    m.castShadow = true; m.receiveShadow = true; grp.add(m);
  };
  const base = V(o.x, y0, o.z), fork = V(o.x + (o.lean ?? 0) * H * 0.1, y0 + H * 0.33, o.z);
  limb(base.clone().add(V(0, -0.3, 0)), fork, H * 0.05, H * 0.036);
  const lobes: THREE.Vector3[] = [V(o.x, y0 + H * 0.7, o.z)];
  for (let k = 0; k < 5; k++) {
    const a = (k / 5) * TAU + rnd(seed, k) * 0.8, up = H * (0.5 + 0.22 * rnd(seed, k + 10)), out = S * (0.6 + 0.35 * rnd(seed, k + 20));
    const end = V(o.x + Math.cos(a) * out, y0 + up, o.z + Math.sin(a) * out);
    limb(fork, end, H * 0.028, H * 0.012); lobes.push(end);
  }
  // foliage: leaf cluster cards scattered in each lobe (ellipsoids), darker inside / underneath (baked AO)
  const leafMats = [0, 1].map((k) => { const m = windy(twoTone(new THREE.MeshLambertMaterial({ map: leafTex(k ? "b" : "a", k), alphaTest: 0.5, side: THREE.DoubleSide, vertexColors: false })), 0.02, "leaf"); return m; });
  const card = new THREE.PlaneGeometry(1, 1); card.setAttribute("normal", new THREE.Float32BufferAttribute([0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1, 0], 3));
  const per = Math.round(95 * (H / 10) ** 1.2);
  for (const [li, mat] of leafMats.entries()) {
    const n = lobes.length * per, im = new THREE.InstancedMesh(card, mat, n), q = new THREE.Quaternion(), e = new THREE.Euler(), m4 = new THREE.Matrix4(), c = new THREE.Color();
    const centre = V(o.x, y0 + H * 0.72, o.z);
    let i = 0;
    lobes.forEach((L, k) => {
      const rx = S * (k ? 0.62 : 0.85), ry = H * (k ? 0.24 : 0.3);
      for (let j = 0; j < per; j++, i++) {
        const id = k * 1000 + j + li * 50000, u = rnd(id, 1) * TAU, v = Math.acos(2 * rnd(id, 2) - 1), rr = Math.cbrt(rnd(id, 3));
        const p = V(L.x + rx * rr * Math.sin(v) * Math.cos(u), L.y + ry * rr * Math.cos(v), L.z + rx * rr * Math.sin(v) * Math.sin(u));
        e.set(rnd(id, 4) * 3, rnd(id, 5) * 6, rnd(id, 6) * 3); q.setFromEuler(e);
        const sz = H * (0.1 + 0.05 * rnd(id, 7));
        im.setMatrixAt(i, m4.compose(p, q, V(sz, sz, sz)));
        const outer = Math.min(1, p.distanceTo(centre) / (S * 1.1)), top = (p.y - (y0 + H * 0.5)) / (H * 0.5);
        const k2 = 0.45 + 0.4 * outer + 0.25 * top;
        c.setRGB(k2, k2 * 1.02, k2 * 0.9); im.setColorAt(i, c);
      }
    });
    const dm = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking, map: mat.map, alphaTest: 0.5, side: THREE.DoubleSide });
    im.customDepthMaterial = dm; im.castShadow = true; im.receiveShadow = true; im.layers.set(NOINK); im.frustumCulled = false;
    grp.add(im);
  }
  return grp;
};

// ---------------- sky furniture ----------------
/** cumulus clouds on a ring around the origin (billboards: call faceClouds each frame) */
export const clouds = (n = 10, golden = false, seed = 1) => {
  const grp = new THREE.Group();
  for (let i = 0; i < n; i++) {
    const a = (i / n) * TAU + rnd(i, seed) * 0.5, d = 520 + rnd(i, seed + 1) * 260, w = 160 + rnd(i, seed + 2) * 140;
    const m = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ map: cloudTex(i % 6, golden), transparent: true, depthWrite: false, fog: false }));
    m.position.set(Math.cos(a) * d, 70 + rnd(i, seed + 3) * 90, Math.sin(a) * d); m.scale.set(w, w / 2, 1); m.layers.set(NOINK); m.renderOrder = -0.8;
    grp.add(m);
  }
  return grp;
};
export const faceClouds = (grp: THREE.Group, cam: THREE.Camera) => grp.children.forEach((m) => m.lookAt(cam.position.x, m.position.y, cam.position.z));
/** a ring of distant tree-line billboards at radius d */
export const treeline = (d = 420, n = 16) => {
  const grp = new THREE.Group(), mat = new THREE.MeshBasicMaterial({ map: treelineTex(), transparent: true, alphaTest: 0.4, fog: true, side: THREE.DoubleSide });
  for (let i = 0; i < n; i++) { const a = (i / n) * TAU, w = (TAU * d) / n * 1.05;
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w, w / 8), mat); m.position.set(Math.cos(a) * d, w / 16 - 1, Math.sin(a) * d); m.lookAt(0, w / 16, 0); m.layers.set(NOINK); grp.add(m); }
  return grp;
};

// ---------------- ground pieces ----------------
/** straight road from a to b (width w), slightly raised; uv: across = 0..1, along = metres / 12 */
export const road = (a: V3, b: V3, w = 7) => {
  const dx = b[0] - a[0], dz = b[2] - a[2], L = Math.hypot(dx, dz), nx = -dz / L, nz = dx / L, y = 0.02;
  const P = [[a[0] + nx * w / 2, y, a[2] + nz * w / 2], [a[0] - nx * w / 2, y, a[2] - nz * w / 2], [b[0] - nx * w / 2, y, b[2] - nz * w / 2], [b[0] + nx * w / 2, y, b[2] + nz * w / 2]];
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute([...P[0], ...P[1], ...P[2], ...P[0], ...P[2], ...P[3]], 3));
  g.setAttribute("normal", new THREE.Float32BufferAttribute(Array(6).fill([0, 1, 0]).flat(), 3));
  g.setAttribute("uv", new THREE.Float32BufferAttribute([0, 0, 1, 0, 1, L / 12, 0, 0, 1, L / 12, 0, L / 12], 2));
  const t = roadTex(); t.wrapS = THREE.ClampToEdgeWrapping; t.wrapT = THREE.RepeatWrapping; t.anisotropy = 16;
  const m = new THREE.Mesh(g, twoTone(new THREE.MeshLambertMaterial({ map: t }))); m.receiveShadow = true;
  return m;
};
/** flat quad of a tiled texture (x0..x1, z0..z1, tile metres) */
export const patch = (x0: number, x1: number, z0: number, z1: number, tex: THREE.Texture, tile: number, y = 0, rotate = false) => {
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute([x0, y, z1, x1, y, z1, x1, y, z0, x0, y, z1, x1, y, z0, x0, y, z0], 3));
  g.setAttribute("normal", new THREE.Float32BufferAttribute(Array(6).fill([0, 1, 0]).flat(), 3));
  const uv = rotate ? [z1, x0, z1, x1, z0, x1, z1, x0, z0, x1, z0, x0] : [x0, z1, x1, z1, x1, z0, x0, z1, x1, z0, x0, z0];
  g.setAttribute("uv", new THREE.Float32BufferAttribute(uv.map((v) => v / tile), 2));
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping; tex.anisotropy = 16;
  const m = new THREE.Mesh(g, twoTone(new THREE.MeshLambertMaterial({ map: tex }))); m.receiveShadow = true;
  return m;
};
/** fence along a line: posts every 3 m + three wires */
export const fence = (a: V3, b: V3, avoid?: (x: number, z: number) => boolean) => {
  const grp = new THREE.Group(), L = Math.hypot(b[0] - a[0], b[2] - a[2]), n = Math.ceil(L / 3);
  const postM = twoTone(new THREE.MeshLambertMaterial({ color: "#7a6350" })), wireM = twoTone(new THREE.MeshLambertMaterial({ color: "#5a5c60" }));
  const post = new THREE.CylinderGeometry(0.06, 0.07, 1.3, 7);
  for (let k = 0; k <= n; k++) { const u = k / n, x = a[0] + (b[0] - a[0]) * u, z = a[2] + (b[2] - a[2]) * u; if (avoid?.(x, z)) continue;
    const m = new THREE.Mesh(post, postM); m.position.set(x, 0.62, z); m.rotation.z = (rnd(k, 3) - 0.5) * 0.08; m.castShadow = true; grp.add(m); }
  for (const y of [0.55, 0.85, 1.15]) { const g = new THREE.CylinderGeometry(0.008, 0.008, L, 4), m = new THREE.Mesh(g, wireM);
    m.position.set((a[0] + b[0]) / 2, y, (a[2] + b[2]) / 2); m.quaternion.setFromUnitVectors(V(0, 1, 0), V(b[0] - a[0], 0, b[2] - a[2]).normalize()); grp.add(m); }
  return grp;
};
