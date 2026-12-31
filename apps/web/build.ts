import { mkdir, mkdtemp, readdir, rename, rm, unlink } from "node:fs/promises";
import { join } from "node:path";
import { parseArgs } from "node:util";

const { values } = parseArgs({
  options: { outdir: { type: "string", default: "dist/page" } },
});
const app = "./apps/web/src/app";
const art = "./apps/web/assets/preview";

const folder = values.outdir;
const manifest = join(folder, ".assets");
const last = Bun.file(manifest);
const previous = (await last.exists()) ? (await last.text()).split("\n") : [];

await mkdir(folder, { recursive: true });

const stage = await mkdtemp(join(folder, ".build-"));

try {
  await Bun.$`bun build ${app}/index.html ${app}/install/worker.ts ${art}/card.jpg --production --root=${app} --entry-naming='[name].[ext]' --outdir=${stage}`;

  // The browser reads these names directly from the manifest, outside the bundler.
  await Promise.all(
    ["icon-192.png", "icon-512.png"].map((name) =>
      Bun.write(`${stage}/${name}`, Bun.file(`${art}/${name}`)),
    ),
  );

  const files = await readdir(stage);
  const list = join(stage, ".assets");

  await Bun.write(list, files.join("\n"));
  await Promise.all(files.map((name) => rename(join(stage, name), join(folder, name))));
  await rename(list, manifest);

  // Only retire hashed artifacts recorded by our previous build. The destination may be shared.
  const obsolete = previous.filter(
    (name) => /^[\w.-]+-[a-z0-9]{8}\.\w+$/u.test(name) && !files.includes(name),
  );

  await Promise.all(
    obsolete.map((name) =>
      unlink(join(folder, name)).catch((error: unknown) => {
        if (!(error instanceof Error && "code" in error && error.code === "ENOENT")) {
          throw error;
        }
      }),
    ),
  );
} finally {
  await rm(stage, { recursive: true, force: true });
}
