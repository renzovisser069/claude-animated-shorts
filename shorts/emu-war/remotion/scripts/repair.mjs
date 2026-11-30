// re-render a list of frames as 2K PNG stills (fresh tab per frame avoids the tiled-canvas glitch)
import { bundle } from "@remotion/bundler";
import { renderStill, selectComposition } from "@remotion/renderer";
import fs from "node:fs";
import path from "node:path";
const [list, dir] = process.argv.slice(2);
fs.mkdirSync(dir, { recursive: true });
const browserExecutable = "/opt/pw-browsers/chromium-1243/chrome-linux64/chrome";
const chromiumOptions = { gl: "angle", enableMultiProcessOnLinux: true };
const serveUrl = await bundle({ entryPoint: path.resolve("src/index.ts"), publicDir: path.resolve("public") });
const composition = await selectComposition({ serveUrl, id: "EmuShort", browserExecutable, chromiumOptions });
for (const f of fs.readFileSync(list, "utf8").trim().split(",").filter(Boolean).map(Number)) {
  const out = `${dir}/f${String(f).padStart(4, "0")}.png`;
  if (fs.existsSync(out)) continue;
  await renderStill({ composition, serveUrl, frame: f, output: out + ".tmp.png", imageFormat: "png", scale: 4 / 3, browserExecutable, chromiumOptions, timeoutInMilliseconds: 300000 });
  fs.renameSync(out + ".tmp.png", out);
  console.log("fixed", f);
}
console.log("REPAIRDONE");
