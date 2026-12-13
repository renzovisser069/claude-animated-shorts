// Photo-look terrain (visual upgrade, molasses short 2026-12-13): ONE ground material that blends 2-3 PBR texture
// sets by a splat mask, with anti-tiling, so the ground never reads as one repeated tile.
//   splatMaterial(layers)  MeshStandardMaterial patched in onBeforeCompile:
//     - world-space XZ uvs (any mesh, no uv seams), `scale` = metres per tile per layer
//     - anti-tiling: every layer is sampled twice (rotated + offset, 0.37x scale) and mixed by low-frequency noise
//     - weights = vertex attribute `splat` (vec3, from splatGround's mask fn) x a noise breakup on the edges, then
//       sharpened by height-blending (the layer with the higher "height" = diffuse luminance wins at the border)
//     - per-layer diffuse / normal / roughness; normals blended in tangent space on the world XZ frame
//   splatGround(w, d, seg, height, mask, layers)  displaced plane with the `splat` attribute filled per vertex.
//   scatter(...)  places Poly Haven GLB props (rocks, barrels, plants) with a rule + keep-out zones (not in close shots).
import * as THREE from "three";
import { staticFile } from "remotion";
import { instance, loadTex } from "./assets";

export type SplatLayer = { name: string; scale: number; color?: THREE.ColorRepresentation; rough?: number; normal?: number };
const ld = loadTex;

const NOISE = /* glsl */`
float sp_h(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float sp_n(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(sp_h(i), sp_h(i + vec2(1, 0)), f.x), mix(sp_h(i + vec2(0, 1)), sp_h(i + vec2(1, 1)), f.x), f.y); }
float sp_fbm(vec2 p){ return 0.55 * sp_n(p) + 0.3 * sp_n(p * 2.13 + 7.1) + 0.15 * sp_n(p * 4.7 - 3.3); }
mat2 sp_rot(float a){ float c = cos(a), s = sin(a); return mat2(c, -s, s, c); }
`;

/** a ground material blending up to 3 PBR layers (Poly Haven ph/tex/<name>/{diff,nor,rough}.jpg) by the `splat` attribute */
export const splatMaterial = (layers: SplatLayer[], o: { breakup?: number; edge?: number } = {}) => {
  const L = [...layers]; while (L.length < 3) L.push(L[L.length - 1]);
  const T = L.map((l) => { const b = staticFile(`ph/tex/${l.name}/`); return { d: ld(b + "diff.jpg", true), n: ld(b + "nor.jpg", false), r: ld(b + "rough.jpg", false) }; });
  const m = new THREE.MeshStandardMaterial({ color: "#ffffff", roughness: 1, metalness: 0 });
  const uni = {
    spD0: { value: T[0].d }, spD1: { value: T[1].d }, spD2: { value: T[2].d },
    spN0: { value: T[0].n }, spN1: { value: T[1].n }, spN2: { value: T[2].n },
    spR0: { value: T[0].r }, spR1: { value: T[1].r }, spR2: { value: T[2].r },
    spScale: { value: new THREE.Vector3(...L.map((l) => 1 / l.scale)) },
    spCol0: { value: new THREE.Color(L[0].color ?? "#fff") }, spCol1: { value: new THREE.Color(L[1].color ?? "#fff") }, spCol2: { value: new THREE.Color(L[2].color ?? "#fff") },
    spRough: { value: new THREE.Vector3(...L.map((l) => l.rough ?? 1)) }, spNorm: { value: new THREE.Vector3(...L.map((l) => l.normal ?? 1)) },
    spBreak: { value: o.breakup ?? 0.35 }, spEdge: { value: o.edge ?? 0.18 },
  };
  m.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, uni);
    sh.vertexShader = sh.vertexShader
      .replace("#include <common>", "#include <common>\nattribute vec3 splat; varying vec3 vSplat; varying vec3 vSpW; varying vec3 vSpN;")
      .replace("#include <worldpos_vertex>", "#include <worldpos_vertex>\nvSplat = splat; vSpW = (modelMatrix * vec4(transformed, 1.0)).xyz; vSpN = normalize(mat3(modelMatrix) * objectNormal);");
    sh.fragmentShader = sh.fragmentShader
      .replace("#include <common>", `#include <common>
uniform sampler2D spD0, spD1, spD2, spN0, spN1, spN2, spR0, spR1, spR2; uniform vec3 spScale, spRough, spNorm; uniform vec3 spCol0, spCol1, spCol2;
uniform float spBreak, spEdge; varying vec3 vSplat; varying vec3 vSpW; varying vec3 vSpN;
${NOISE}
// anti-tiling sample: two lookups (rotated, offset, other scale) mixed by low-frequency noise
vec4 sp_tex(sampler2D s, vec2 uv, float k){ vec4 a = texture2D(s, uv); vec4 b = texture2D(s, sp_rot(1.1) * uv * 0.37 + vec2(0.31, 0.77)); return mix(a, b, k); }
vec3 spW; vec2 spUV0, spUV1, spUV2; float spK;`)
      .replace("#include <map_fragment>", `
spK = smoothstep(0.3, 0.7, sp_fbm(vSpW.xz * 0.045));
spUV0 = vSpW.xz * spScale.x; spUV1 = vSpW.xz * spScale.y; spUV2 = vSpW.xz * spScale.z;
vec4 sd0 = sp_tex(spD0, spUV0, spK), sd1 = sp_tex(spD1, spUV1, spK), sd2 = sp_tex(spD2, spUV2, spK);
// weights: painted mask x noise breakup, then height-blend (brighter texel = higher, wins at the border)
float nb = sp_fbm(vSpW.xz * 0.6) - 0.5;
vec3 w = max(vSplat + spBreak * vec3(nb, -nb * 0.7, nb * 0.5), 0.0);
vec3 hgt = vec3(dot(sd0.rgb, vec3(0.33)), dot(sd1.rgb, vec3(0.33)), dot(sd2.rgb, vec3(0.33)));
w = w + 0.001; w = w / (w.x + w.y + w.z);
vec3 hw = w + hgt * spEdge; float mx = max(hw.x, max(hw.y, hw.z)); w = max(hw - (mx - spEdge), 0.0); w = w / (w.x + w.y + w.z + 1e-4);
spW = w;
diffuseColor.rgb *= sd0.rgb * spCol0 * w.x + sd1.rgb * spCol1 * w.y + sd2.rgb * spCol2 * w.z;`)
      .replace("#include <roughnessmap_fragment>", `float roughnessFactor = roughness * dot(spW, vec3(sp_tex(spR0, spUV0, spK).g * spRough.x, sp_tex(spR1, spUV1, spK).g * spRough.y, sp_tex(spR2, spUV2, spK).g * spRough.z));`)
      .replace("#include <normal_fragment_maps>", `{
  vec3 n0 = sp_tex(spN0, spUV0, spK).xyz * 2.0 - 1.0, n1 = sp_tex(spN1, spUV1, spK).xyz * 2.0 - 1.0, n2 = sp_tex(spN2, spUV2, spK).xyz * 2.0 - 1.0;
  n0.xy *= spNorm.x; n1.xy *= spNorm.y; n2.xy *= spNorm.z;
  vec3 tn = normalize(n0 * spW.x + n1 * spW.y + n2 * spW.z);
  vec3 N = normalize(vSpN), Tw = normalize(vec3(1.0, 0.0, 0.0) - N * N.x), Bw = cross(N, Tw);
  vec3 wn = normalize(Tw * tn.x - Bw * tn.y + N * tn.z);
  normal = normalize((viewMatrix * vec4(wn, 0.0)).xyz);
}`);
  };
  m.customProgramCacheKey = () => "splat3";
  return m;
};

/** displaced plane (XZ, centred at cx/cz) with a per-vertex `splat` weight attribute; mask returns [w0, w1, w2] */
export const splatGround = (w: number, d: number, seg: number, height: (x: number, z: number) => number,
  mask: (x: number, z: number, slope: number, y: number) => [number, number, number], mat: THREE.Material, cx = 0, cz = 0) => {
  const g = new THREE.PlaneGeometry(w, d, seg, Math.round((seg * d) / w)); g.rotateX(-Math.PI / 2); g.translate(cx, 0, cz);
  const p = g.attributes.position; for (let i = 0; i < p.count; i++) p.setY(i, height(p.getX(i), p.getZ(i)));
  g.computeVertexNormals();
  const n = g.attributes.normal, s = new Float32Array(p.count * 3);
  for (let i = 0; i < p.count; i++) { const v = mask(p.getX(i), p.getZ(i), 1 - n.getY(i), p.getY(i)); s.set(v, i * 3); }
  g.setAttribute("splat", new THREE.BufferAttribute(s, 3));
  const m = new THREE.Mesh(g, mat); m.receiveShadow = true; return m;
};

/** deterministic scatter of GLB props; ok(x, z) = rule (e.g. "not on the street, not near the camera paths") */
export const scatter = (R: THREE.Object3D, name: string, n: number, box: [number, number, number, number], ok: (x: number, z: number) => boolean,
  o: { s?: [number, number]; y?: (x: number, z: number) => number; seed?: number; tint?: THREE.ColorRepresentation } = {}) => {
  let seed = o.seed ?? 7; const rnd = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
  const [s0, s1] = o.s ?? [0.6, 1.2]; let placed = 0;
  for (let k = 0; k < n * 20 && placed < n; k++) {
    const x = box[0] + rnd() * (box[1] - box[0]), z = box[2] + rnd() * (box[3] - box[2]), s = s0 + rnd() * (s1 - s0), ry = rnd() * 6.28;
    if (!ok(x, z)) continue;
    R.add(instance(name, { x, z, y: o.y?.(x, z) ?? 0, s, ry, tint: o.tint })); placed++;
  }
  return placed;
};
