// 3D particles for impact moments (visual upgrade 2026-12-13): deterministic per frame (any frame can be rendered
// alone: chunked render, stills), physically thrown with linear drag + gravity, depth-tested in the world, fogged.
//   kind "drop": opaque glossy spheres on camera-facing quads (liquid splashes: molasses, water, mud) - fake sphere
//                normal + sun diffuse + specular highlight, so they read as wet blobs, not dots
//   kind "dust": soft round puffs that grow, rise a little and fade (dust, steam, smoke), alpha blended
//   kind "chip": tumbling little boxes (wood splinters, bricks, rivets) - real meshes, lit + shadowed
// Usage: const P = new Particles(root); in props(): P.update(f, bursts) with Burst[] (origin may follow a function).
import * as THREE from "three";
import type { V3 } from "./camera";

export type Burst = {
  at: number;                          // first frame of emission
  dur?: number;                        // frames of emission (0 = all at once)
  o: V3 | ((f: number) => V3);         // emitter position (a function: moving emitter, e.g. a wave front)
  n: number;                           // particle count
  dir?: V3; cone?: number;             // main direction (normalised inside) + cone half-angle (rad)
  speed: [number, number];             // m/s
  spread?: number;                     // random start offset (m)
  life: number;                        // seconds
  grav?: number; drag?: number;        // m/s^2 (default 9.8), 1/s (default 0.4)
  size: [number, number];              // metres (start size; dust grows x3)
  kind: "drop" | "dust" | "chip";
  color: THREE.ColorRepresentation;
  seed?: number; ground?: number;      // ground height (drops stop there and flatten)
};
const FPS = 30;
const h = (i: number, s: number) => { const v = Math.sin(i * 127.1 + s * 311.7) * 43758.5453; return v - Math.floor(v); };

const VERT = /* glsl */`
attribute vec3 aC; attribute float aS; attribute vec4 aCol; varying vec2 vUv; varying vec4 vCol;
#include <fog_pars_vertex>
void main(){ vUv = uv; vCol = aCol;
  vec4 mvPosition = modelViewMatrix * vec4(aC, 1.0); mvPosition.xy += position.xy * aS;
  gl_Position = projectionMatrix * mvPosition;
  #include <fog_vertex>
}`;
const FRAG_DROP = /* glsl */`
uniform vec3 uSun; varying vec2 vUv; varying vec4 vCol;
#include <fog_pars_fragment>
void main(){ vec2 p = vUv * 2.0 - 1.0; float r2 = dot(p, p); if (r2 > 1.0 || vCol.a < 0.01) discard;
  vec3 n = vec3(p, sqrt(1.0 - r2)); float d = max(dot(n, uSun), 0.0);
  vec3 hv = normalize(uSun + vec3(0, 0, 1)); float sp = pow(max(dot(n, hv), 0.0), 40.0);
  vec3 c = vCol.rgb * (0.35 + 0.85 * d) + vec3(1.0, 0.95, 0.85) * sp * 1.4 + vCol.rgb * 0.4 * pow(1.0 - n.z, 3.0);
  gl_FragColor = vec4(c, 1.0);
  #include <fog_fragment>
}`;
const FRAG_DUST = /* glsl */`
varying vec2 vUv; varying vec4 vCol;
#include <fog_pars_fragment>
void main(){ vec2 p = vUv * 2.0 - 1.0; float r2 = dot(p, p); float a = exp(-3.2 * r2) * vCol.a; if (a < 0.004) discard;
  gl_FragColor = vec4(vCol.rgb, a);
  #include <fog_fragment>
}`;

class QuadSet {
  geo = new THREE.InstancedBufferGeometry(); mesh: THREE.Mesh; n = 0;
  c: THREE.InstancedBufferAttribute; s: THREE.InstancedBufferAttribute; col: THREE.InstancedBufferAttribute;
  constructor(root: THREE.Object3D, private cap: number, frag: string, transparent: boolean) {
    const base = new THREE.PlaneGeometry(1, 1); this.geo.index = base.index; this.geo.setAttribute("position", base.attributes.position); this.geo.setAttribute("uv", base.attributes.uv);
    this.c = new THREE.InstancedBufferAttribute(new Float32Array(cap * 3), 3); this.s = new THREE.InstancedBufferAttribute(new Float32Array(cap), 1);
    this.col = new THREE.InstancedBufferAttribute(new Float32Array(cap * 4), 4);
    this.geo.setAttribute("aC", this.c); this.geo.setAttribute("aS", this.s); this.geo.setAttribute("aCol", this.col);
    const mat = new THREE.ShaderMaterial({ vertexShader: VERT, fragmentShader: frag, transparent, depthWrite: !transparent, fog: true,
      uniforms: THREE.UniformsUtils.merge([THREE.UniformsLib.fog, { uSun: { value: new THREE.Vector3(0.3, 0.8, 0.5) } }]) });
    this.mesh = new THREE.Mesh(this.geo, mat); this.mesh.frustumCulled = false; this.mesh.renderOrder = transparent ? 5 : 0; root.add(this.mesh);
    this.mesh.onBeforeRender = (_r, _s, cam) => { (mat.uniforms.uSun.value as THREE.Vector3).copy(SUN).transformDirection(cam.matrixWorldInverse); };
  }
  begin() { this.n = 0; }
  push(x: number, y: number, z: number, size: number, c: THREE.Color, a: number) {
    if (this.n >= this.cap) return; const i = this.n++;
    this.c.setXYZ(i, x, y, z); this.s.setX(i, size); this.col.setXYZW(i, c.r, c.g, c.b, a);
  }
  end() { this.geo.instanceCount = this.n; this.c.needsUpdate = this.s.needsUpdate = this.col.needsUpdate = true; this.mesh.visible = this.n > 0; }
}
const SUN = new THREE.Vector3(0.4, 0.8, 0.45).normalize();

export class Particles {
  private drops: QuadSet; private dust: QuadSet; private chips: THREE.InstancedMesh;
  private col = new THREE.Color(); private m4 = new THREE.Matrix4(); private q = new THREE.Quaternion(); private e = new THREE.Euler(); private v = new THREE.Vector3(); private sc = new THREE.Vector3();
  constructor(root: THREE.Object3D, cap = 6000) {
    this.drops = new QuadSet(root, cap, FRAG_DROP, false); this.dust = new QuadSet(root, cap / 2, FRAG_DUST, true);
    this.chips = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 0.35, 0.6), new THREE.MeshStandardMaterial({ color: "#ffffff", roughness: 0.8 }), 1500);
    this.chips.castShadow = true; this.chips.frustumCulled = false; root.add(this.chips);
  }
  /** the sun direction (world) used to shade the drops */
  static sun(d: THREE.Vector3) { SUN.copy(d).normalize(); }
  update(f: number, bursts: Burst[]) {
    this.drops.begin(); this.dust.begin(); let nc = 0;
    for (const [bi, b] of bursts.entries()) {
      const life = b.life * FPS, dur = b.dur ?? 0; if (f < b.at || f > b.at + dur + life) continue;
      const g = b.grav ?? 9.8, dr = b.drag ?? 0.4, seed = (b.seed ?? 0) + bi * 13.7, gy = b.ground ?? 0;
      const dir = b.dir ?? [0, 1, 0], dn = Math.hypot(...dir) || 1;
      this.col.set(b.color);
      for (let k = 0; k < b.n; k++) {
        const born = b.at + (dur * k) / b.n, age = (f - born) / FPS; if (age < 0 || age > b.life) continue;
        const o = typeof b.o === "function" ? b.o(born) : b.o;
        // direction: main dir tilted by a random angle inside the cone
        const a = (b.cone ?? 0.5) * Math.sqrt(h(k, seed + 1)), ph = 6.283 * h(k, seed + 2);
        const ux = dir[0] / dn, uy = dir[1] / dn, uz = dir[2] / dn;
        const px = Math.abs(uy) < 0.9 ? [uz, 0, -ux] : [1, 0, 0], pn = Math.hypot(px[0], px[1], px[2]) || 1;
        const p1 = [px[0] / pn, px[1] / pn, px[2] / pn], p2 = [uy * p1[2] - uz * p1[1], uz * p1[0] - ux * p1[2], ux * p1[1] - uy * p1[0]];
        const ca = Math.cos(a), sa = Math.sin(a), cp = Math.cos(ph), sp = Math.sin(ph);
        const d = [ux * ca + (p1[0] * cp + p2[0] * sp) * sa, uy * ca + (p1[1] * cp + p2[1] * sp) * sa, uz * ca + (p1[2] * cp + p2[2] * sp) * sa];
        const spd = b.speed[0] + (b.speed[1] - b.speed[0]) * h(k, seed + 3), sp0 = b.spread ?? 0;
        const e1 = (1 - Math.exp(-dr * age)) / dr, eg = (age - e1) / dr;
        let x = o[0] + (h(k, seed + 4) - 0.5) * sp0 + d[0] * spd * e1, y = o[1] + (h(k, seed + 5) - 0.5) * sp0 * 0.5 + d[1] * spd * e1, z = o[2] + (h(k, seed + 6) - 0.5) * sp0 + d[2] * spd * e1;
        const s0 = b.size[0] + (b.size[1] - b.size[0]) * h(k, seed + 7), u = age / b.life;
        if (b.kind === "dust") { y += 0.4 * age - 0.5 * 0.2 * g * 0 * age; this.dust.push(x, y, z, s0 * (1 + 2 * Math.sqrt(u)), this.col, 0.55 * Math.sin(Math.PI * Math.min(1, u * 1.15)) * (1 - u)); continue; }
        y -= g * eg; let flat = 1;
        if (y < gy) { y = gy + 0.01; flat = 0; }
        if (b.kind === "drop") this.drops.push(x, y, z, flat ? s0 * (1 - 0.3 * u) : s0 * 1.3, this.col, 1);
        else if (nc < 1500) {
          const r = 9 * age * (0.5 + h(k, seed + 8)); this.e.set(r + h(k, 9) * 6, r * 0.7 + h(k, 10) * 6, r * 0.4); this.q.setFromEuler(this.e);
          this.m4.compose(this.v.set(x, Math.max(y, gy + s0 * 0.2), z), this.q, this.sc.setScalar(s0)); this.chips.setMatrixAt(nc, this.m4); this.chips.setColorAt(nc, this.col); nc++;
        }
      }
    }
    this.drops.end(); this.dust.end(); this.chips.count = nc; this.chips.instanceMatrix.needsUpdate = true; if (this.chips.instanceColor) this.chips.instanceColor.needsUpdate = true;
    this.chips.visible = nc > 0;
  }
}
