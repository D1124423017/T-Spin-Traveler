// Git archive of the pre-redesign sources only. No Git installation or
// history is required to run either edition from a downloaded project.
import { execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import { CLASSIC_PREFIX, PROFILE_KEYS } from "../src/core/edition.js";

const folder = new URL("../tmp/classic/", import.meta.url);
const archive = new URL("../classic/source-9fceda2.tar.gz", import.meta.url);
const expected = "9c00c1af8d7d0e38b56a70e21af7b651775065f94b1e68663f315d952f9ed511";

async function adapt(file, edits) {
  const url = new URL(file, folder);
  let code = await readFile(url, "utf8");
  for (const [from, to] of edits) {
    if (!code.includes(from)) throw new Error("Classic integration point missing in " + file);
    code = code.replaceAll(from, to);
  }
  await writeFile(url, code);
}

export async function prepareClassic() {
  const sum = createHash("sha256").update(await readFile(archive)).digest("hex");
  if (sum !== expected) throw new Error("Classic archive checksum mismatch");
  await mkdir(folder, { recursive: true });
  execFileSync("tar", ["-xzf", fileURLToPath(archive), "-C", fileURLToPath(folder)]);
  const scoped = key => [JSON.stringify(key), JSON.stringify(CLASSIC_PREFIX + key)];
  await adapt("game.js", [scoped(PROFILE_KEYS[0])]);
  await adapt("src/debug/spriteSheetTest.js", [scoped(PROFILE_KEYS[0])]);
  await adapt("src/core/metaProgress.js", [
    ...PROFILE_KEYS.slice(1).map(scoped),
    ["export const META_PROGRESS_SCHEMA_VERSION", 'import { getBrowserStorage } from "../../../../src/core/browserStorage.js";\nexport const META_PROGRESS_SCHEMA_VERSION'],
    ["globalThis?.localStorage", "getBrowserStorage()"],
  ]);
  await adapt("src/debug/debugHud.js", [scoped("tspin-traveler-debug-art-tuning-v1")]);
  await adapt("styles.css", [['url("assets/fonts/', 'url("../../assets/fonts/']]);
  await adapt("src/main.js", [['import "../data/balance.js";', 'import "../styles.css";\nimport "../data/balance.js";']]);
  // Capture one clean frame via the game's own Canvas menu renderer so
  // its live labels and button textures can break apart independently of NOA.
  await adapt("src/ui/menuScreen.js", [
    ["    drawMenuHeroShowcase();", '    const plate = ctx.canvas.onCaptureMenuPlate;\n    if (!plate) drawMenuHeroShowcase();'],
    ["if (!reactMainMenuActive) {", "if (plate || !reactMainMenuActive) {"],
    ["    drawMenuHeroDialogueBubble();", "    if (plate) plate(ctx.canvas);\n    else drawMenuHeroDialogueBubble();"],
  ]);
  await adapt("src/react/components/MainMenuOverlay.js", [
    ["const h = React.createElement;", 'import EditionSwitch from "../../../../../src/react/components/EditionSwitch.js";\nconst h = React.createElement;'],
    ["h(MainMenuAmbientOverlay),", 'h(MainMenuAmbientOverlay),\n    h(EditionSwitch, { classic: true, language: snapshot.language, readSnapshot }),'],
  ]);
}
