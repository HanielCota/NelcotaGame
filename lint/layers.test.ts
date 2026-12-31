import { afterAll, beforeAll, describe, expect, test } from "bun:test";
import { mkdir, mkdtemp, realpath, rm, symlink } from "node:fs/promises";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";

import { listProject } from "./folders";

/* Proves the layers of .claude/rules/architecture.md. The import rule only sees files that exist,
   so a small project is written to a temporary folder and checked with the real bunfig.toml. */

const PROJECT_ROOT = join(import.meta.dir, "..");

// Folders with these parents are the parts of the architecture. Any other would escape its rules.
const PART = /^(?:src|(?:apps|packages)\/[^/]+|apps\/web\/src\/[^/]+)\/$/;

const KNOWN_PARTS = new Set([
  "apps/web/",
  "apps/server/",
  "packages/game/",
  "packages/protocol/",
  "apps/web/src/app/",
  "apps/web/src/scene/",
  "apps/web/src/hud/",
  "apps/web/src/input/",
  "apps/web/src/audio/",
  "apps/web/src/network/",
]);

const STYLE_PLUGIN = "node_modules/@stylistic/eslint-plugin"; // bunfig.toml loads it

const PART_CODE = "export const part = 1;\n";

const SUPPORT_FILES: Record<string, string> = {
  "package.json": `{ "private": true, "type": "module" }`,
  "packages/game/package.json": packageJson("@nelcota/game", "./src/game.ts"),
  "packages/game/src/game.ts": PART_CODE,
  "packages/game/src/combat/damage.ts": PART_CODE,
  "packages/game/node_modules/koota/package.json": packageJson("koota", "./index.js"),
  "packages/game/node_modules/koota/index.js": PART_CODE,
  "packages/game/node_modules/three/package.json": JSON.stringify({
    name: "three",
    type: "module",
    exports: { ".": "./index.js", "./addons/*": "./addons/*" },
  }),
  "packages/game/node_modules/three/index.js": PART_CODE,
  "packages/game/node_modules/three/addons/math/ImprovedNoise.js": PART_CODE,
  "packages/game/node_modules/three/addons/controls/OrbitControls.js": PART_CODE,
  "packages/protocol/package.json": packageJson("@nelcota/protocol", "./src/messages.ts"),
  "packages/protocol/src/messages.ts": PART_CODE,
  "apps/server/package.json": packageJson("@nelcota/server", "./src/main.ts"),
  "apps/server/src/main.ts": PART_CODE,
  "apps/web/package.json": packageJson("@nelcota/web", "./src/app/loop.ts"),
  "apps/web/node_modules/three/package.json": packageJson("three", "./index.js"),
  "apps/web/node_modules/three/index.js": PART_CODE,
  "apps/web/src/app/loop.ts": PART_CODE,
  "apps/web/src/scene/camera.ts": PART_CODE,
  "apps/web/src/hud/health.ts": PART_CODE,
  "apps/web/src/input/keyboard.ts": PART_CODE,
  "apps/web/src/audio/music.ts": PART_CODE,
  "apps/web/src/network/connection.ts": PART_CODE,
};

// Bun installs each package this way: a link inside the part that asked for it.
const LINKS = {
  "packages/protocol/node_modules/@nelcota/game": "packages/game",
  "apps/server/node_modules/@nelcota/game": "packages/game",
  "apps/server/node_modules/@nelcota/protocol": "packages/protocol",
  "apps/web/node_modules/@nelcota/game": "packages/game",
  "apps/web/node_modules/@nelcota/protocol": "packages/protocol",
};

const BLOCKED: Record<string, string> = {
  "packages/game/src/draws.ts": importOf("three"),
  "packages/game/src/orbits.ts": importOf("three/addons/controls/OrbitControls.js"),
  "packages/game/src/moves-camera.ts": importOf("../../../apps/web/src/scene/camera"),
  "packages/game/src/sends.ts": importOf("../../protocol/src/messages"),
  "packages/game/src/waits.ts": "export const wait = () => setTimeout(() => 1, 10);\n",
  "packages/game/src/reads-clock.ts": "export const now = () => Date.now();\n",
  "packages/game/src/reads-page.ts": "export const title = () => globalThis.document.title;\n",
  "packages/game/src/rolls-dice.ts": "export const roll = () => Math.random();\n",
  "packages/protocol/src/reads-room.ts": importOf("../../../apps/server/src/main"),
  "apps/server/src/draws.ts": importOf("three"),
  "apps/server/src/reads-entities.ts": importOf("koota"),
  "apps/server/src/reads-inside-game.ts": importOf("../../../packages/game/src/combat/damage"),
  "apps/server/src/moves-camera.ts": importOf("../../web/src/scene/camera"),
  "apps/web/src/app/reads-server.ts": importOf("../../../server/src/main"),
  "apps/web/src/app/reads-inside-game.ts": importOf("@nelcota/game/src/combat/damage"),
  "apps/web/src/scene/reads-entities.ts": importOf("koota"),
  "apps/web/src/hud/keeps-choice.ts":
    'export const keep = (): void => localStorage.setItem("hero", "archer");\n',
  "apps/web/src/app/keeps-visit.ts":
    'export const keep = (): void => globalThis.sessionStorage.setItem("place", "ranch");\n',
  "apps/web/src/network/keeps-game.ts":
    'export const keep = (): IDBOpenDBRequest => indexedDB.open("game");\n',
  "apps/web/src/network/reads-cookie.ts": "export const read = (): string => document.cookie;\n",
  "apps/web/src/scene/opens-menu.ts": importOf("../hud/health"),
  "apps/web/src/scene/reads-message.ts": importOf("@nelcota/protocol"),
  "apps/web/src/hud/moves-camera.ts": importOf("../scene/camera"),
  "apps/web/src/input/starts-loop.ts": importOf("../app/loop"),
  "apps/web/src/audio/reads-keys.ts": importOf("../input/keyboard"),
  "apps/web/src/network/shows-health.ts": importOf("../hud/health"),
};

const ACCEPTED: Record<string, string> = {
  "packages/game/src/stores-entities.ts": importOf("koota"),
  "packages/game/src/terrain.ts": importOf("three/addons/math/ImprovedNoise.js"),
  "packages/game/src/uses-combat.ts": importOf("./combat/damage"),
  "packages/protocol/src/uses-game.ts": importOf("@nelcota/game"),
  "apps/server/src/uses-game.ts": importOf("@nelcota/game"),
  "apps/server/src/uses-messages.ts": importOf("@nelcota/protocol"),
  "apps/web/src/scene/uses-game.ts": importOf("@nelcota/game"),
  "apps/web/src/scene/draws.ts": importOf("three"),
  "apps/web/src/hud/uses-game.ts": importOf("@nelcota/game"),
  "apps/web/src/network/uses-messages.ts": importOf("@nelcota/protocol"),
  "apps/web/src/app/connects-scene.ts": importOf("../scene/camera"),
  "apps/web/src/app/connects-network.ts": importOf("../network/connection"),
};

const LAYER_RULES = /no-restricted-(?:paths|globals|properties|imports)|no-unresolved/;

let project = "";
let problems: string[] = [];

function packageJson(name: string, entry: string): string {
  return JSON.stringify({ name, type: "module", exports: entry });
}

function importOf(path: string): string {
  return `import { part } from "${path}";\n\nexport const used = part;\n`;
}

function unknownPartsIn(paths: string[]): string[] {
  return paths.filter((path) => PART.test(path) && !KNOWN_PARTS.has(path));
}

function problemsOf(file: string): string[] {
  return problems.filter((line) => line.replaceAll("\\", "/").includes(file));
}

async function linkFolder(folder: string, link: string): Promise<void> {
  await mkdir(dirname(join(project, link)), { recursive: true });
  await symlink(folder, join(project, link), "junction");
}

async function lintProject(): Promise<string> {
  const linter = Bun.spawn([process.execPath, "lint", "--format=unix"], {
    cwd: project,
    stdout: "pipe",
    stderr: "pipe",
  });
  const [report, failure] = await Promise.all([
    new Response(linter.stdout).text(),
    new Response(linter.stderr).text(),
  ]);

  await linter.exited;

  if (report === "") {
    throw new Error(`The linter did not run: ${failure}`);
  }

  return report;
}

beforeAll(async () => {
  project = await mkdtemp(join(tmpdir(), "layers-"));

  const files = Object.entries({ ...SUPPORT_FILES, ...BLOCKED, ...ACCEPTED });

  await Promise.all(files.map(([file, text]) => Bun.write(join(project, file), text)));
  await Bun.write(join(project, "bunfig.toml"), Bun.file(join(PROJECT_ROOT, "bunfig.toml")));
  await linkFolder(await realpath(join(PROJECT_ROOT, STYLE_PLUGIN)), STYLE_PLUGIN);
  await Promise.all(
    Object.entries(LINKS).map(([link, folder]) => linkFolder(join(project, folder), link)),
  );

  problems = (await lintProject()).split("\n").filter((line) => LAYER_RULES.test(line));
});

afterAll(() => rm(project, { recursive: true, force: true }));

describe("layers", () => {
  test("every part of the project is a known one", async () => {
    expect(unknownPartsIn(await listProject(PROJECT_ROOT))).toEqual([]);
  });

  test("notices a part that has no rules", () => {
    const paths = ["src/", "apps/", "apps/web/", "apps/web/src/shop/", "packages/shop/"];

    expect(unknownPartsIn(paths)).toEqual(["src/", "apps/web/src/shop/", "packages/shop/"]);
  });

  test.each(Object.keys(BLOCKED))("blocks: %s", (file) => {
    expect(problemsOf(file)).toHaveLength(1);
  });

  test.each(Object.keys(ACCEPTED))("accepts: %s", (file) => {
    expect(problemsOf(file)).toEqual([]);
  });
});
