// node scripts/bundle.mjs <outdir>  - bundle the engine once; every render worker reuses it (was: 4 x ~40 s + cache clashes)
import { bundle } from "@remotion/bundler";
import path from "node:path";
const out = path.resolve(process.argv[2]);
await bundle({ entryPoint: path.resolve("src/index.ts"), publicDir: path.resolve("public"), outDir: out });
console.log("bundled", out);
