import { readFile } from "node:fs/promises";
import { illustrationPath } from "../src/data/illustrations.js";
import { crossingArt } from "../src/data/crossingArt.js";

async function sources(relative) {
  const code = await readFile(new URL(relative, import.meta.url), "utf8");
  return [...code.matchAll(/"(assets\/[^"\n]+\.(?:png|wav))"/g)].map(match => match[1]);
}

// Retain both art directions and sound banks. Music and any shared art
// resolve to the same path, so only one copy is packaged.
export async function editionAssets() {
  return [...new Set([
    ...(await sources("../src/data/assets.js")).map(illustrationPath),
    ...await sources("../tmp/classic/src/data/assets.js"),
    ...Object.values(crossingArt),
  ])];
}
